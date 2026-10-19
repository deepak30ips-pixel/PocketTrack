"use client";

import { useAppData } from "@/lib/app-data-context";

export function useBudgets() {
  const {
    budgetSettings,
    budgetReady,
    saveBudgetSettings,
    resetBudgetSettings,
  } = useAppData();

  return {
    settings: budgetSettings,
    ready: budgetReady,
    saveSettings: saveBudgetSettings,
    resetBudgets: resetBudgetSettings,
  };
}
