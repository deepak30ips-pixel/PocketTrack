import {
  categoryColor,
  computeCategorySpending,
  formatCurrency,
  formatMonthLabel,
  type BudgetSettings,
  type Transaction,
} from "@/lib/data";

// Pure helpers behind the dashboard header controls (search dropdown and the
// notifications bell). Everything here works only on the signed-in user's
// already-loaded data — no network calls, no fabricated events.

// ----------------------------------------------------------------- search

// Case-insensitive match on title or category, newest first. Mirrors the
// search semantics of the Transactions page so both agree on what matches.
export function searchTransactions(
  transactions: Transaction[],
  query: string,
  limit = 8,
): Transaction[] {
  const search = query.trim().toLowerCase();
  if (search === "") return [];

  const matches = transactions.filter(
    (transaction) =>
      transaction.title.toLowerCase().includes(search) ||
      transaction.category.toLowerCase().includes(search),
  );

  return matches
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit);
}

// ---------------------------------------------------------- notifications

export type AppNotification = {
  // Deterministic per budget type, category, and month so the same condition
  // always produces the same id (used for unread/read tracking).
  id: string;
  severity: "alert" | "warning";
  title: string;
  message: string;
  color: string;
};

// A limit counts as "nearly reached" at 80% used — the same point where the
// budget cards start to feel urgent, without crying wolf on every purchase.
export const BUDGET_ALERT_THRESHOLD = 0.8;

// Derives real notifications from the user's own transactions and budget
// settings for the given month. Returns an empty list when no limits are
// configured or nothing is close to a limit — it never invents alerts.
export function buildNotifications(
  transactions: Transaction[],
  settings: BudgetSettings,
  month: string,
): AppNotification[] {
  const notifications: AppNotification[] = [];
  if (month === "") return notifications;

  const hasLimit = settings.monthlyLimit > 0;
  const hasCategoryLimits = settings.categories.some(
    (item) => item.limit > 0,
  );
  if (!hasLimit && !hasCategoryLimits) return notifications;

  const spending = computeCategorySpending(transactions, month);
  const totalSpent = Object.values(spending).reduce(
    (sum, value) => sum + value,
    0,
  );
  const monthLabel = formatMonthLabel(month);

  if (hasLimit) {
    const limit = settings.monthlyLimit;
    const percent = Math.round((totalSpent / limit) * 100);

    if (totalSpent > limit) {
      notifications.push({
        id: `budget-total:${month}`,
        severity: "alert",
        title: "Monthly budget exceeded",
        message: `You've spent ${formatCurrency(totalSpent)} of your ${formatCurrency(limit)} budget for ${monthLabel} — ${formatCurrency(totalSpent - limit)} over.`,
        color: "#fb7185",
      });
    } else if (totalSpent >= limit * BUDGET_ALERT_THRESHOLD) {
      notifications.push({
        id: `budget-total:${month}`,
        severity: "warning",
        title: "Monthly budget nearly reached",
        message: `${percent}% of your ${formatCurrency(limit)} budget for ${monthLabel} is used, with ${formatCurrency(limit - totalSpent)} left.`,
        color: categoryColor("Bills"),
      });
    }
  }

  for (const item of settings.categories) {
    if (item.limit <= 0) continue;

    const spent = spending[item.category] ?? 0;
    const percent = Math.round((spent / item.limit) * 100);

    if (spent > item.limit) {
      notifications.push({
        id: `budget-category:${item.category}:${month}`,
        severity: "alert",
        title: `${item.category} limit exceeded`,
        message: `You've spent ${formatCurrency(spent)} of your ${formatCurrency(item.limit)} ${item.category} limit for ${monthLabel}.`,
        color: categoryColor(item.category),
      });
    } else if (spent >= item.limit * BUDGET_ALERT_THRESHOLD) {
      notifications.push({
        id: `budget-category:${item.category}:${month}`,
        severity: "warning",
        title: `${item.category} limit nearly reached`,
        message: `${percent}% of your ${formatCurrency(item.limit)} ${item.category} limit for ${monthLabel} is used.`,
        color: categoryColor(item.category),
      });
    }
  }

  return notifications;
}

// Alerts (over budget) first, then near-limit warnings; ties keep their
// original order (total budget before categories, settings order within).
export function sortNotifications(
  notifications: AppNotification[],
): AppNotification[] {
  return [...notifications].sort((a, b) => {
    const rank = (item: AppNotification) =>
      item.severity === "alert" ? 0 : 1;
    return rank(a) - rank(b);
  });
}

// ------------------------------------------------------------- read state

const READ_STORAGE_KEY = "pockettrack:read-notifications:v1";

function readStorageKey(email: string | null): string {
  return `${READ_STORAGE_KEY}:${email?.toLowerCase() ?? "anonymous"}`;
}

// Read state lives in localStorage per browser profile and email — no
// database changes needed. Loading happens after mount, so the SSR shell
// never touches storage.
export function loadReadNotificationIds(email: string | null): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(readStorageKey(email));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function saveReadNotificationIds(
  email: string | null,
  ids: string[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(readStorageKey(email), JSON.stringify(ids));
  } catch {
    // Storage may be unavailable (private mode); read state is best-effort.
  }
}
