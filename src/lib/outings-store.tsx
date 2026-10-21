"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  sortOutingExpenses,
  sortOutings,
  type NewOuting,
  type NewOutingExpense,
  type Outing,
  type OutingExpense,
} from "@/lib/outing-report";
import { createClient } from "@/lib/supabase/client";
import {
  deleteOutingById,
  deleteOutingExpenseById,
  fetchOutingExpenses,
  fetchOutings,
  insertOuting,
  insertOutingExpense,
} from "@/lib/supabase/queries";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export type OutingsValue = {
  outings: Outing[];
  expenses: OutingExpense[];
  ready: boolean;
  error: string | null;
  retry: () => void;
  addOuting: (input: NewOuting) => Promise<Outing>;
  deleteOuting: (id: string) => Promise<void>;
  addExpense: (outingId: string, input: NewOutingExpense) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
};

const noop = async () => {};
const noopAddOuting = async (): Promise<Outing> => {
  throw new Error("OutingsProvider is not mounted.");
};

const defaultValue: OutingsValue = {
  outings: [],
  expenses: [],
  ready: false,
  error: null,
  retry: () => {},
  addOuting: noopAddOuting,
  deleteOuting: noop,
  addExpense: noop,
  deleteExpense: noop,
};

const OutingsContext = createContext<OutingsValue>(defaultValue);

export function useOutings(): OutingsValue {
  return useContext(OutingsContext);
}

// Page-scoped store for the Expense Sheet feature. It deliberately keeps its
// own loading lifecycle instead of extending AppDataProvider, so the outing
// ledger never mixes with the transactions/budgets data that powers the
// dashboard, analytics, and budgets.
export default function OutingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [outings, setOutings] = useState<Outing[]>([]);
  const [expenses, setExpenses] = useState<OutingExpense[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userIdRef = useRef<string | null | undefined>(undefined);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const client = createClient();
    const requestId = ++requestIdRef.current;
    const uid = userIdRef.current;

    setError(null);
    setReady(false);

    const [outingResult, expenseResult] = await Promise.allSettled([
      uid ? fetchOutings(client, uid) : Promise.resolve<Outing[]>([]),
      uid
        ? fetchOutingExpenses(client, uid)
        : Promise.resolve<OutingExpense[]>([]),
    ]);

    if (requestId !== requestIdRef.current) return;

    let failure: string | null = null;

    if (outingResult.status === "fulfilled") {
      setOutings(sortOutings(outingResult.value));
    } else {
      failure = messageOf(outingResult.reason);
    }

    if (expenseResult.status === "fulfilled") {
      setExpenses(sortOutingExpenses(expenseResult.value));
    } else {
      failure = failure ?? messageOf(expenseResult.reason);
    }

    setReady(true);
    if (failure) setError(failure);
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setOutings([]);
    setExpenses([]);
    setReady(false);
    setError(null);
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
        reset();
        if (uid) {
          await load();
        }
      } catch {
        if (!active) return;
        if (userIdRef.current !== null) {
          userIdRef.current = null;
          reset();
        }
      }
    })();

    const { data: subscription } = client.auth.onAuthStateChange(
      (_event, session) => {
        const uid = session?.user?.id ?? null;
        if (uid === userIdRef.current) return;
        userIdRef.current = uid;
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

  const addOuting = useCallback(async (input: NewOuting): Promise<Outing> => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to add outings.");
    const client = createClient();
    const created = await insertOuting(client, uid, input);
    setOutings((prev) => sortOutings([created, ...prev]));
    return created;
  }, []);

  const deleteOuting = useCallback(async (id: string) => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to delete outings.");
    const client = createClient();
    await deleteOutingById(client, uid, id);
    setOutings((prev) => prev.filter((item) => item.id !== id));
    setExpenses((prev) => prev.filter((item) => item.outingId !== id));
  }, []);

  const addExpense = useCallback(
    async (outingId: string, input: NewOutingExpense) => {
      const uid = userIdRef.current;
      if (!uid) throw new Error("You must be signed in to add expenses.");
      const client = createClient();
      const created = await insertOutingExpense(client, uid, outingId, input);
      setExpenses((prev) => sortOutingExpenses([...prev, created]));
    },
    [],
  );

  const deleteExpense = useCallback(async (id: string) => {
    const uid = userIdRef.current;
    if (!uid) throw new Error("You must be signed in to delete expenses.");
    const client = createClient();
    await deleteOutingExpenseById(client, uid, id);
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const retry = useCallback(() => {
    if (userIdRef.current) void load();
  }, [load]);

  const value = useMemo<OutingsValue>(
    () => ({
      outings,
      expenses,
      ready,
      error,
      retry,
      addOuting,
      deleteOuting,
      addExpense,
      deleteExpense,
    }),
    [
      outings,
      expenses,
      ready,
      error,
      retry,
      addOuting,
      deleteOuting,
      addExpense,
      deleteExpense,
    ],
  );

  return (
    <OutingsContext.Provider value={value}>
      {children}
    </OutingsContext.Provider>
  );
}
