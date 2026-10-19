"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "@/components/icons";
import { AppDataContext, type AppDataValue } from "@/lib/app-data-context";
import {
  emptyBudgetSettings,
  findInvalidImportAmount,
  formatCurrency,
  MAX_TRANSACTION_AMOUNT,
  type BudgetSettings,
  type NewTransaction,
  type Transaction,
} from "@/lib/data";
import {
  buildImportTransactions,
  markImported,
  readLocalBackup,
  wasImported,
  type LocalBackup,
} from "@/lib/local-backup";
import { createClient } from "@/lib/supabase/client";
import {
  deleteTransactionById,
  fetchBudgetSettings,
  fetchTransactions,
  insertImportedTransactions,
  insertTransactions,
  upsertBudgetSettings,
} from "@/lib/supabase/queries";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function sortByDate(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );
}

export default function AppDataProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionsReady, setTransactionsReady] = useState(false);
  const [budgetSettings, setBudgetSettings] =
    useState<BudgetSettings>(emptyBudgetSettings);
  const [budgetReady, setBudgetReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [backup, setBackup] = useState<LocalBackup | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const userIdRef = useRef<string | null | undefined>(undefined);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const client = createClient();
    const requestId = ++requestIdRef.current;
    const uid = userIdRef.current;

    setError(null);
    setTransactionsReady(false);
    setBudgetReady(false);

    const [txResult, budgetResult] = await Promise.allSettled([
      uid ? fetchTransactions(client, uid) : Promise.resolve<Transaction[]>([]),
      uid
        ? fetchBudgetSettings(client, uid)
        : Promise.resolve(emptyBudgetSettings()),
    ]);

    if (requestId !== requestIdRef.current) return;

    let failure: string | null = null;

    if (txResult.status === "fulfilled") {
      setTransactions(sortByDate(txResult.value));
    } else {
      failure = messageOf(txResult.reason);
    }
    setTransactionsReady(true);

    if (budgetResult.status === "fulfilled") {
      setBudgetSettings(budgetResult.value);
    } else {
      failure = failure ?? messageOf(budgetResult.reason);
    }
    setBudgetReady(true);

    if (failure) setError(failure);

    const local = uid && !wasImported(uid) ? readLocalBackup() : null;
    setBackup(local);
    setDismissed(false);
    setImportError(null);
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setTransactions([]);
    setTransactionsReady(false);
    setBudgetSettings(emptyBudgetSettings());
    setBudgetReady(false);
    setError(null);
    setBackup(null);
    setDismissed(false);
    setImportError(null);
  }, []);

  useEffect(() => {
    const client = createClient();
    let active = true;

    void (async () => {
      try {
        const { data } = await client.auth.getUser();
        if (!active) return;
        const uid = data.user?.id ?? null;
        if (uid === userIdRef.current) return;
        userIdRef.current = uid;
        setUserId(uid);
        reset();
        if (uid) {
          await load();
        }
      } catch {
        if (!active) return;
        if (userIdRef.current !== null) {
          userIdRef.current = null;
          setUserId(null);
          reset();
        }
      }
    })();

    const { data: subscription } = client.auth.onAuthStateChange(
      (_event, session) => {
        const uid = session?.user?.id ?? null;
        if (uid === userIdRef.current) return;
        userIdRef.current = uid;
        setUserId(uid);
        reset();

        if (!uid) return;

        window.setTimeout(() => {
          if (active) void load();
        }, 0);
      },
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [load, reset]);

  const addTransaction = useCallback(async (input: NewTransaction) => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to add transactions.");
    const client = createClient();
    const [created] = await insertTransactions(client, uid, [input]);
    if (created) {
      setTransactions((prev) => sortByDate([created, ...prev]));
    }
  }, []);

  const deleteTransaction = useCallback(async (id: string) => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to delete transactions.");
    const client = createClient();
    await deleteTransactionById(client, uid, id);
    setTransactions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const saveBudgetSettings = useCallback(async (settings: BudgetSettings) => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to save budgets.");
    const client = createClient();
    await upsertBudgetSettings(client, uid, settings);
    setBudgetSettings(settings);
  }, []);

  const resetBudgetSettings = useCallback(async () => {
    await saveBudgetSettings(emptyBudgetSettings());
  }, [saveBudgetSettings]);

  const retry = useCallback(() => {
    if (userIdRef.current) void load();
  }, [load]);

  const importLocalBackup = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid || !backup) return;

    // Reject the whole backup before any write (budgets included) if an amount
    // is out of range, so an over-limit entry can never cause a partial import.
    const problem = findInvalidImportAmount(backup.transactions);
    if (problem) {
      const { amount } = problem.transaction;
      const shown = Number.isFinite(amount)
        ? formatCurrency(amount)
        : String(amount);
      const overLimit =
        Number.isFinite(amount) && amount > MAX_TRANSACTION_AMOUNT;
      setImportError(
        overLimit
          ? `This backup contains a transaction of ${shown}, which exceeds the ${formatCurrency(
              MAX_TRANSACTION_AMOUNT,
            )} per-transaction limit. The import was cancelled and nothing was added.`
          : `This backup contains an invalid transaction amount (${shown}). The import was cancelled and nothing was added.`,
      );
      return;
    }

    setImporting(true);
    setImportError(null);
    const client = createClient();

    try {
      // Import budgets first: if this fails, no transactions have been written.
      if (backup.settings) {
        await upsertBudgetSettings(client, uid, backup.settings);
      }
      // Deterministic ids + ON CONFLICT DO NOTHING keep retries idempotent.
      const imported = await buildImportTransactions(uid, backup.transactions);
      await insertImportedTransactions(client, uid, imported);
      markImported(uid);
      setBackup(null);
      await load();
    } catch (caught) {
      setImportError(messageOf(caught));
    } finally {
      setImporting(false);
    }
  }, [backup, load]);

  const dismissBackup = useCallback(() => setDismissed(true), []);

  const value = useMemo<AppDataValue>(
    () => ({
      transactions,
      transactionsReady,
      budgetSettings,
      budgetReady,
      error,
      addTransaction,
      deleteTransaction,
      saveBudgetSettings,
      resetBudgetSettings,
      retry,
      backup: backup
        ? { count: backup.transactions.length, hasSettings: backup.settings !== null }
        : null,
      importing,
      importError,
      importLocalBackup,
      dismissBackup,
    }),
    [
      transactions,
      transactionsReady,
      budgetSettings,
      budgetReady,
      error,
      addTransaction,
      deleteTransaction,
      saveBudgetSettings,
      resetBudgetSettings,
      retry,
      backup,
      importing,
      importError,
      importLocalBackup,
      dismissBackup,
    ],
  );

  const showBackup = Boolean(userId && backup && !dismissed);

  return (
    <AppDataContext.Provider value={value}>
      {children}

      {userId && error ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-950/80 px-4 py-3 text-sm text-rose-100 shadow-xl backdrop-blur">
            <Icon name="trendDown" size={17} />
            <span className="flex-1">Could not load your data. {error}</span>
            <button
              type="button"
              onClick={retry}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Retry
            </button>
          </div>
        </div>
      ) : null}

      {showBackup ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-md flex-col gap-3 rounded-2xl border border-white/10 bg-navy-900/90 px-4 py-3 text-sm text-slate-200 shadow-xl backdrop-blur">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
                <Icon name="sparkle" size={16} />
              </span>
              <p className="flex-1 leading-snug">
                Found {backup?.transactions.length ?? 0} saved transaction
                {(backup?.transactions.length ?? 0) === 1 ? "" : "s"}
                {backup?.settings ? " and budget settings" : ""} on this device.
                Import them into your account?
              </p>
            </div>

            {importError ? (
              <p className="rounded-xl bg-rose-400/10 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-400/20">
                {importError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={dismissBackup}
                disabled={importing}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white disabled:opacity-50"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={importLocalBackup}
                disabled={importing}
                className="rounded-xl bg-gradient-to-r from-brand-400 to-brand-500 px-3 py-2 text-xs font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:opacity-60"
              >
                {importing ? "Importing…" : "Import"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppDataContext.Provider>
  );
}
