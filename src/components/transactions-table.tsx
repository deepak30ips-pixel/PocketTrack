"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import {
  categoryIcon,
  formatCurrency,
  formatDateLabel,
  type Transaction,
} from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";

type TransactionsTableProps = {
  transactions: Transaction[];
  loading?: boolean;
};

function SkeletonRows() {
  return (
    <ul className="flex flex-col gap-2">
      {[0, 1, 2, 3].map((row) => (
        <li
          key={row}
          className="flex animate-pulse items-center gap-4 rounded-2xl px-3 py-4"
        >
          <span className="h-11 w-11 shrink-0 rounded-2xl bg-white/5" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded-full bg-white/5" />
            <div className="h-3 w-1/4 rounded-full bg-white/5" />
          </div>
          <div className="h-3 w-16 rounded-full bg-white/5" />
        </li>
      ))}
    </ul>
  );
}

export default function TransactionsTable({
  transactions,
  loading = false,
}: TransactionsTableProps) {
  const { deleteTransaction } = useTransactions();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (loading) {
    return <SkeletonRows />;
  }

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
          <Icon name="wallet" size={22} />
        </span>
        <p className="text-sm font-medium text-white">No transactions yet</p>
        <p className="max-w-xs text-xs text-slate-400">
          Add your first income or expense using the form to see it listed here.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {error ? (
        <li className="mb-1 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </li>
      ) : null}
      {transactions.map((transaction) => {
        const isIncome = transaction.type === "income";
        const confirming = pendingId === transaction.id;

        return (
          <li
            key={transaction.id}
            className="flex items-center gap-4 rounded-2xl px-3 py-3 transition hover:bg-white/5"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-brand-300 ring-1 ring-white/10">
              <Icon name={categoryIcon(transaction.category)} size={19} />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-white">
                  {transaction.title}
                </p>
                <span
                  className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:inline ${
                    isIncome
                      ? "bg-brand-400/15 text-brand-300"
                      : "bg-rose-400/15 text-rose-300"
                  }`}
                >
                  {isIncome ? "Income" : "Expense"}
                </span>
              </div>
              <p className="truncate text-xs text-slate-400">
                {transaction.category} · {formatDateLabel(transaction.date)}
              </p>
            </div>

            <span
              className={`shrink-0 text-sm font-semibold ${
                isIncome ? "text-brand-300" : "text-slate-100"
              }`}
            >
              {isIncome ? "+" : "-"}
              {formatCurrency(transaction.amount)}
            </span>

            {confirming ? (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    setError("");
                    try {
                      await deleteTransaction(transaction.id);
                      setPendingId(null);
                    } catch (caught) {
                      setError(
                        caught instanceof Error
                          ? caught.message
                          : "Could not delete the transaction. Please try again.",
                      );
                    } finally {
                      setDeleting(false);
                    }
                  }}
                  className="rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-60"
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    setPendingId(null);
                    setError("");
                  }}
                  className="rounded-lg px-2 py-1.5 text-xs text-slate-400 transition hover:text-white disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPendingId(transaction.id)}
                aria-label={`Delete ${transaction.title}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Icon name="trash" size={17} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
