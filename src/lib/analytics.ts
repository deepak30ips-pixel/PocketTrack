import { categoryColor, toIsoDate, type Transaction } from "@/lib/data";

export type RangePreset = "7d" | "30d" | "3m" | "6m" | "12m" | "all" | "custom";

export type DateRange = {
  start: string;
  end: string;
};

export type AnalyticsSummary = {
  income: number;
  expenses: number;
  net: number;
  savingsRate: number;
  count: number;
};

export type MonthBucket = {
  key: string;
  label: string;
  full: string;
  income: number;
  expenses: number;
  net: number;
};

export type CategoryBreakdownItem = {
  category: string;
  amount: number;
  percent: number;
  color: string;
};

export const RANGE_PRESETS: {
  value: RangePreset;
  label: string;
  full: string;
}[] = [
  { value: "7d", label: "7D", full: "Last 7 days" },
  { value: "30d", label: "30D", full: "Last 30 days" },
  { value: "3m", label: "3M", full: "Last 3 months" },
  { value: "6m", label: "6M", full: "Last 6 months" },
  { value: "12m", label: "1Y", full: "Last 12 months" },
  { value: "all", label: "All", full: "All time" },
];

export function rangeForPreset(
  preset: RangePreset,
  today: string,
): DateRange | null {
  if (preset === "all" || preset === "custom" || !today) {
    return null;
  }

  const date = new Date(`${today}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  switch (preset) {
    case "7d":
      date.setDate(date.getDate() - 6);
      break;
    case "30d":
      date.setDate(date.getDate() - 29);
      break;
    case "3m":
      date.setMonth(date.getMonth() - 3);
      break;
    case "6m":
      date.setMonth(date.getMonth() - 6);
      break;
    case "12m":
      date.setMonth(date.getMonth() - 12);
      break;
  }

  return { start: toIsoDate(date), end: today };
}

export function filterByRange(
  transactions: Transaction[],
  range: DateRange | null,
): Transaction[] {
  if (!range) {
    return transactions;
  }
  return transactions.filter(
    (transaction) =>
      transaction.date >= range.start && transaction.date <= range.end,
  );
}

export function summarize(transactions: Transaction[]): AnalyticsSummary {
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
  const savingsRate = income > 0 ? (net / income) * 100 : 0;

  return { income, expenses, net, savingsRate, count: transactions.length };
}

export function categoryBreakdown(
  transactions: Transaction[],
): CategoryBreakdownItem[] {
  const totals: Record<string, number> = {};
  let total = 0;

  for (const transaction of transactions) {
    if (transaction.type !== "expense") continue;
    totals[transaction.category] =
      (totals[transaction.category] ?? 0) + transaction.amount;
    total += transaction.amount;
  }

  return Object.entries(totals)
    .map(([category, amount]) => ({
      category,
      amount,
      percent: total > 0 ? (amount / total) * 100 : 0,
      color: categoryColor(category),
    }))
    .sort((a, b) => b.amount - a.amount);
}

function enumerateMonths(first: string, last: string): string[] {
  const months: string[] = [];
  const [startYear, startMonth] = first.split("-").map(Number);
  const [endYear, endMonth] = last.split("-").map(Number);

  let year = startYear;
  let month = startMonth;

  while (
    (year < endYear || (year === endYear && month <= endMonth)) &&
    months.length < 240
  ) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return months;
}

function monthShort(key: string): string {
  const date = new Date(`${key}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return key;
  }
  return date.toLocaleDateString("en-IN", { month: "short" });
}

function monthLong(key: string): string {
  const date = new Date(`${key}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return key;
  }
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function monthlyBuckets(
  transactions: Transaction[],
  range: DateRange | null,
  today: string,
): MonthBucket[] {
  let firstKey: string;
  let lastKey: string;

  if (range) {
    firstKey = range.start.slice(0, 7);
    lastKey = range.end.slice(0, 7);
  } else if (transactions.length > 0) {
    const keys = transactions.map((t) => t.date.slice(0, 7)).sort();
    firstKey = keys[0];
    lastKey = keys[keys.length - 1];
    if (today && today.slice(0, 7) > lastKey) {
      lastKey = today.slice(0, 7);
    }
  } else {
    const fallback = today ? today.slice(0, 7) : "";
    if (!fallback) return [];
    firstKey = fallback;
    lastKey = fallback;
  }

  const months = enumerateMonths(firstKey, lastKey);
  const buckets = new Map<string, MonthBucket>();

  for (const key of months) {
    buckets.set(key, {
      key,
      label: monthShort(key),
      full: monthLong(key),
      income: 0,
      expenses: 0,
      net: 0,
    });
  }

  for (const transaction of transactions) {
    const bucket = buckets.get(transaction.date.slice(0, 7));
    if (!bucket) continue;
    if (transaction.type === "income") {
      bucket.income += transaction.amount;
    } else {
      bucket.expenses += transaction.amount;
    }
  }

  for (const bucket of buckets.values()) {
    bucket.net = bucket.income - bucket.expenses;
  }

  return months.map((key) => buckets.get(key)!);
}

export function formatShortDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
