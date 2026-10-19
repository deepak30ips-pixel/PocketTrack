import type { IconName } from "@/components/icons";

export type TransactionType = "income" | "expense";

export type Transaction = {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
};

export type NewTransaction = {
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
};

export type ImportedTransaction = NewTransaction & { id: string };

export type Totals = {
  income: number;
  expenses: number;
  balance: number;
  savings: number;
};

export type CategoryBudget = {
  category: string;
  limit: number;
};

export type BudgetSettings = {
  monthlyLimit: number;
  categories: CategoryBudget[];
};

export type BudgetProgress = CategoryBudget & {
  spent: number;
  remaining: number;
  percent: number;
  color: string;
};

export const EXPENSE_CATEGORIES = [
  "Food & Drink",
  "Transport",
  "Education",
  "Entertainment",
  "Groceries",
  "Bills",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Allowance",
  "Scholarship",
  "Freelance",
  "Other",
] as const;

export function categoriesFor(type: TransactionType): readonly string[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

const categoryIcons: Record<string, IconName> = {
  "Food & Drink": "coffee",
  Transport: "bus",
  Education: "book",
  Entertainment: "play",
  Groceries: "cart",
  Bills: "receipt",
  Salary: "wallet",
  Allowance: "wallet",
  Scholarship: "sparkle",
  Freelance: "wallet",
  Other: "wallet",
};

export function categoryIcon(category: string): IconName {
  return categoryIcons[category] ?? "wallet";
}

const categoryColors: Record<string, string> = {
  "Food & Drink": "#2dd4bf",
  Transport: "#60a5fa",
  Education: "#a78bfa",
  Entertainment: "#f472b6",
  Groceries: "#34d399",
  Bills: "#fbbf24",
  Other: "#94a3b8",
};

export function categoryColor(category: string): string {
  return categoryColors[category] ?? "#2dd4bf";
}

export function computeTotals(transactions: Transaction[]): Totals {
  let income = 0;
  let expenses = 0;

  for (const transaction of transactions) {
    if (transaction.type === "income") {
      income += transaction.amount;
    } else {
      expenses += transaction.amount;
    }
  }

  const net = income - expenses;
  return { income, expenses, balance: net, savings: net };
}

export function signedAmount(transaction: Transaction): number {
  return transaction.type === "income" ? transaction.amount : -transaction.amount;
}

export function monthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function isSameMonth(iso: string, key: string): boolean {
  return iso.slice(0, 7) === key;
}

export function formatMonthLabel(key: string): string {
  const date = new Date(`${key}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return key;
  }
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function computeCategorySpending(
  transactions: Transaction[],
  key: string,
): Record<string, number> {
  const spending: Record<string, number> = {};

  for (const transaction of transactions) {
    if (transaction.type !== "expense") continue;
    if (!isSameMonth(transaction.date, key)) continue;
    spending[transaction.category] =
      (spending[transaction.category] ?? 0) + transaction.amount;
  }

  return spending;
}

export function emptyBudgetSettings(): BudgetSettings {
  return { monthlyLimit: 0, categories: [] };
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

// ₹10,00,000 (10 lakh) ceiling for a single transaction.
export const MAX_TRANSACTION_AMOUNT = 1_000_000;

export type AmountCheck =
  | { ok: true; amount: number }
  | { ok: false; error: string };

// Shared client-side rule; the database enforces the same ceiling through the
// transactions_amount_limit check constraint (see supabase/migrations).
export function checkTransactionAmount(input: string | number): AmountCheck {
  const amount = typeof input === "number" ? input : Number(input);
  const isEmpty = typeof input === "string" && input.trim() === "";

  if (isEmpty || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Please enter an amount greater than 0." };
  }

  if (amount > MAX_TRANSACTION_AMOUNT) {
    return {
      ok: false,
      error: `Amount can't be more than ${formatCurrency(
        MAX_TRANSACTION_AMOUNT,
      )} per transaction.`,
    };
  }

  return { ok: true, amount };
}

// Returns the first transaction whose amount is outside the allowed range, or
// null when every amount is valid. Used to reject a legacy backup as a whole
// before anything is written, so an over-limit entry cannot cause a partial
// import.
export function findInvalidImportAmount(
  transactions: NewTransaction[],
): { transaction: NewTransaction; error: string } | null {
  for (const transaction of transactions) {
    const check = checkTransactionAmount(transaction.amount);
    if (!check.ok) {
      return { transaction, error: check.error };
    }
  }
  return null;
}

export function formatDateLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - date.getTime()) / 86_400_000);

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
