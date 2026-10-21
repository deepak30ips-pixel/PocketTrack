import {
  categoryColor,
  checkTransactionAmount,
  toIsoDate,
  type AmountCheck,
} from "@/lib/data";

// Outings are deliberately separate from the transactions ledger: an outing's
// expenses never feed the dashboard, budgets, or analytics. The pure helpers
// here power the Expense Sheet page, its tests, and the per-outing PDF.

export const MAX_OUTING_TITLE_LENGTH = 80;
export const MAX_OUTING_NOTE_LENGTH = 200;
export const MAX_OUTING_EXPENSE_TITLE_LENGTH = 200;

export type Outing = {
  id: string;
  title: string;
  date: string;
  note: string | null;
  createdAt: string;
};

export type NewOuting = {
  title: string;
  date: string;
  note: string | null;
};

export type OutingExpense = {
  id: string;
  outingId: string;
  title: string;
  amount: number;
  category: string;
  note: string | null;
  // The day the money was actually spent. Independent of the outing's date
  // (a trip can span days) and can be in the past or the future.
  date: string;
  createdAt: string;
};

export type NewOutingExpense = {
  title: string;
  amount: number;
  category: string;
  note: string | null;
  date: string;
};

export type OutingCategoryShare = {
  category: string;
  amount: number;
  percent: number;
  color: string;
};

export type OutingSummary = {
  total: number;
  count: number;
  categories: OutingCategoryShare[];
};

export type OutingInputCheck =
  | { ok: true; outing: NewOuting }
  | { ok: false; error: string };

export type OutingExpenseInputCheck =
  | { ok: true; expense: NewOutingExpense }
  | { ok: false; error: string };

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function checkTitle(
  value: string,
  maxLength: number,
  label: string,
): string | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return `Please enter a ${label}.`;
  }
  if (trimmed.length > maxLength) {
    return `${label === "title" ? "The title" : `The ${label}`} can't be more than ${maxLength} characters.`;
  }
  return null;
}

function checkNote(value: string): string | null {
  if (value.trim().length > MAX_OUTING_NOTE_LENGTH) {
    return `Notes can't be more than ${MAX_OUTING_NOTE_LENGTH} characters.`;
  }
  return null;
}

// ISO calendar dates only; rejects malformed input before it reaches the
// database (which stores a real `date` column). Any valid calendar date is
// allowed — past, present, or future — but impossible ones like Feb 31 are
// rejected via a round-trip check.
function checkDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Please pick a valid date.";
  }
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime()) || toIsoDate(parsed) !== value) {
    return "Please pick a valid date.";
  }
  return null;
}

export function checkOutingExpenseAmount(input: string | number): AmountCheck {
  // Same ceiling as a regular transaction; the outing_expenses table enforces
  // the identical rule through its own check constraint.
  return checkTransactionAmount(input);
}

export function validateOutingInput(
  title: string,
  date: string,
  note: string,
): OutingInputCheck {
  const titleError = checkTitle(title, MAX_OUTING_TITLE_LENGTH, "title");
  if (titleError) return { ok: false, error: titleError };

  const dateError = checkDate(date);
  if (dateError) return { ok: false, error: dateError };

  const noteError = checkNote(note);
  if (noteError) return { ok: false, error: noteError };

  return {
    ok: true,
    outing: { title: title.trim(), date, note: trimmedOrNull(note) },
  };
}

export function validateOutingExpenseInput(
  title: string,
  amountInput: string,
  category: string,
  note: string,
  date: string,
): OutingExpenseInputCheck {
  const titleError = checkTitle(
    title,
    MAX_OUTING_EXPENSE_TITLE_LENGTH,
    "title",
  );
  if (titleError) return { ok: false, error: titleError };

  const amountCheck = checkOutingExpenseAmount(amountInput);
  if (!amountCheck.ok) return { ok: false, error: amountCheck.error };

  if (!category.trim()) {
    return { ok: false, error: "Please pick a category." };
  }

  const dateError = checkDate(date);
  if (dateError) return { ok: false, error: dateError };

  const noteError = checkNote(note);
  if (noteError) return { ok: false, error: noteError };

  return {
    ok: true,
    expense: {
      title: title.trim(),
      amount: amountCheck.amount,
      category,
      note: trimmedOrNull(note),
      date,
    },
  };
}

export function outingTotal(expenses: OutingExpense[]): number {
  let total = 0;
  for (const expense of expenses) {
    total += expense.amount;
  }
  return total;
}

export function expensesForOuting(
  expenses: OutingExpense[],
  outingId: string,
): OutingExpense[] {
  return expenses.filter((expense) => expense.outingId === outingId);
}

export function summarizeOuting(expenses: OutingExpense[]): OutingSummary {
  const totals: Record<string, number> = {};
  let total = 0;

  for (const expense of expenses) {
    totals[expense.category] =
      (totals[expense.category] ?? 0) + expense.amount;
    total += expense.amount;
  }

  const categories: OutingCategoryShare[] = Object.entries(totals)
    .map(([category, amount]) => ({
      category,
      amount,
      percent: total > 0 ? (amount / total) * 100 : 0,
      color: categoryColor(category),
    }))
    .sort((a, b) => b.amount - a.amount);

  return { total, count: expenses.length, categories };
}

// Newest first; created_at breaks same-date ties so the order stays stable.
export function sortOutings(outings: Outing[]): Outing[] {
  return [...outings].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

export function outingsForDate(
  outings: Outing[],
  date: string,
): Outing[] {
  return outings.filter((outing) => outing.date === date);
}

// By the day each expense was actually spent, so a multi-day outing reads in
// calendar order no matter when the entries were recorded; created_at breaks
// same-day ties so the order stays stable.
export function sortOutingExpenses(expenses: OutingExpense[]): OutingExpense[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  });
}

// Safe for a filename: lowercase, runs of anything alphanumeric collapse to a
// single hyphen, and an empty result falls back to "outing".
export function outingFileNameSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug === "" ? "outing" : slug;
}
