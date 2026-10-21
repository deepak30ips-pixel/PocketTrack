import type {
  BudgetSettings,
  CategoryBudget,
  ImportedTransaction,
  NewTransaction,
  Transaction,
} from "@/lib/data";

const TRANSACTIONS_KEY = "pockettrack.transactions.v1";
const BUDGETS_KEY = "pockettrack.budgets.v1";
const IMPORTED_KEY = "pockettrack.imported.v1";

export type LocalBackup = {
  transactions: NewTransaction[];
  settings: BudgetSettings | null;
};

// Builds a downloadable backup in the same shape as LocalBackup, so an
// exported file can be re-imported later without any conversion.
export function buildLocalBackupExport(
  transactions: Transaction[],
  settings: BudgetSettings,
): LocalBackup {
  const trimmed: NewTransaction[] = transactions.map(
    ({ title, amount, type, category, date }) => ({
      title,
      amount,
      type,
      category,
      date,
    }),
  );

  const hasSettings =
    settings.monthlyLimit > 0 || settings.categories.length > 0;

  return {
    transactions: trimmed,
    settings: hasSettings
      ? { monthlyLimit: settings.monthlyLimit, categories: settings.categories }
      : null,
  };
}

function parseTransactions(value: unknown): NewTransaction[] {
  if (!Array.isArray(value)) return [];

  const transactions: NewTransaction[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    const title = typeof record.title === "string" ? record.title.trim() : "";
    const amount = Number(record.amount);
    const type = record.type;
    const category = record.category;
    const date = record.date;

    if (!title) continue;
    if (!Number.isFinite(amount) || amount < 0) continue;
    if (type !== "income" && type !== "expense") continue;
    if (typeof category !== "string" || !category) continue;
    if (typeof date !== "string" || !date) continue;

    transactions.push({ title, amount, type, category, date });
  }

  return transactions;
}

function parseSettings(value: unknown): BudgetSettings | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;

  const monthlyLimit = Number(record.monthlyLimit);
  if (!Number.isFinite(monthlyLimit) || monthlyLimit < 0) return null;

  const raw = Array.isArray(record.categories) ? record.categories : [];
  const categories: CategoryBudget[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    const category = entry.category;
    const limit = Number(entry.limit);
    if (typeof category !== "string" || !category) continue;
    if (!Number.isFinite(limit) || limit < 0) continue;
    categories.push({ category, limit });
  }

  return { monthlyLimit, categories };
}

export function readLocalBackup(): LocalBackup | null {
  if (typeof window === "undefined") return null;

  let transactions: NewTransaction[] = [];
  let settings: BudgetSettings | null = null;

  try {
    const stored = window.localStorage.getItem(TRANSACTIONS_KEY);
    if (stored) transactions = parseTransactions(JSON.parse(stored));
  } catch {
    transactions = [];
  }

  try {
    const stored = window.localStorage.getItem(BUDGETS_KEY);
    if (stored) settings = parseSettings(JSON.parse(stored));
  } catch {
    settings = null;
  }

  const hasCategories = settings ? settings.categories.length > 0 : false;
  const hasSettings = settings
    ? settings.monthlyLimit > 0 || hasCategories
    : false;

  if (transactions.length === 0 && !hasSettings) return null;

  return {
    transactions,
    settings: hasSettings ? settings : null,
  };
}

function readImportedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(IMPORTED_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function wasImported(userId: string): boolean {
  return readImportedIds().includes(userId);
}

export function markImported(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    const ids = readImportedIds();
    if (!ids.includes(userId)) {
      ids.push(userId);
      window.localStorage.setItem(IMPORTED_KEY, JSON.stringify(ids));
    }
  } catch {
    return;
  }
}

// Namespace UUID for deterministic import ids (UUID v5 over user id + content).
const IMPORT_NAMESPACE = "8f4b1c2a-5d7e-4a9b-9c3f-1e2d3c4b5a69";

function uuidFromBytes(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

// Deterministic 128-bit fallback for environments without Web Crypto.
function hashBytesFallback(input: string): Uint8Array {
  const seeds = [0x811c9dc5, 0x1b873593, 0xcc9e2d51, 0x85ebca6b];
  const out = new Uint8Array(16);
  for (let stream = 0; stream < seeds.length; stream++) {
    let hash = seeds[stream] >>> 0;
    for (let index = 0; index < input.length; index++) {
      hash ^= input.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    out[stream * 4] = (hash >>> 24) & 0xff;
    out[stream * 4 + 1] = (hash >>> 16) & 0xff;
    out[stream * 4 + 2] = (hash >>> 8) & 0xff;
    out[stream * 4 + 3] = hash & 0xff;
  }
  return out;
}

function namespaceBytes(): number[] {
  return (IMPORT_NAMESPACE.replace(/-/g, "").match(/.{2}/g) ?? []).map((pair) =>
    parseInt(pair, 16),
  );
}

async function deterministicId(
  userId: string,
  index: number,
  transaction: NewTransaction,
): Promise<string> {
  const name = `${userId}|${index}|${transaction.title}|${transaction.amount}|${transaction.type}|${transaction.category}|${transaction.date}`;
  const nameBytes = new TextEncoder().encode(name);
  let bytes: Uint8Array = new Uint8Array(16);

  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const prefix = namespaceBytes();
      const data = new Uint8Array(prefix.length + nameBytes.length);
      data.set(prefix, 0);
      data.set(nameBytes, prefix.length);
      const digest = await crypto.subtle.digest("SHA-1", data);
      bytes = new Uint8Array(digest).slice(0, 16);
    } else {
      bytes = hashBytesFallback(name);
    }
  } catch {
    bytes = hashBytesFallback(name);
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return uuidFromBytes(bytes);
}

// Assigns stable ids derived from the signed-in user and each record's content.
// Retrying the import regenerates the same ids, so previously inserted rows are
// ignored instead of duplicated.
export async function buildImportTransactions(
  userId: string,
  transactions: NewTransaction[],
): Promise<ImportedTransaction[]> {
  const imported: ImportedTransaction[] = [];
  for (let index = 0; index < transactions.length; index++) {
    const transaction = transactions[index];
    imported.push({
      id: await deterministicId(userId, index, transaction),
      ...transaction,
    });
  }
  return imported;
}
