"use client";

import { useAppData } from "@/lib/app-data-context";
import { computeTotals } from "@/lib/data";

export type { NewTransaction } from "@/lib/data";

export function useTransactions() {
  const {
    transactions,
    transactionsReady,
    addTransaction,
    deleteTransaction,
  } = useAppData();

  return {
    transactions,
    ready: transactionsReady,
    totals: computeTotals(transactions),
    addTransaction,
    deleteTransaction,
  };
}
