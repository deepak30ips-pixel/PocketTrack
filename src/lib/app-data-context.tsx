"use client";

import { createContext, useContext } from "react";
import {
  emptyBudgetSettings,
  type BudgetSettings,
  type NewTransaction,
  type Transaction,
} from "@/lib/data";

export type BackupAvailability = {
  count: number;
  hasSettings: boolean;
};

export type AppDataValue = {
  transactions: Transaction[];
  transactionsReady: boolean;
  budgetSettings: BudgetSettings;
  budgetReady: boolean;
  error: string | null;
  addTransaction: (input: NewTransaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveBudgetSettings: (settings: BudgetSettings) => Promise<void>;
  resetBudgetSettings: () => Promise<void>;
  retry: () => void;
  backup: BackupAvailability | null;
  importing: boolean;
  importError: string | null;
  importLocalBackup: () => Promise<void>;
  dismissBackup: () => void;
};

const noop = async () => {};

const defaultValue: AppDataValue = {
  transactions: [],
  transactionsReady: false,
  budgetSettings: emptyBudgetSettings(),
  budgetReady: false,
  error: null,
  addTransaction: noop,
  deleteTransaction: noop,
  saveBudgetSettings: noop,
  resetBudgetSettings: noop,
  retry: () => {},
  backup: null,
  importing: false,
  importError: null,
  importLocalBackup: noop,
  dismissBackup: () => {},
};

export const AppDataContext = createContext<AppDataValue>(defaultValue);

export function useAppData(): AppDataValue {
  return useContext(AppDataContext);
}
