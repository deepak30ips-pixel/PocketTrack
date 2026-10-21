import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_TRANSACTION_AMOUNT } from "@/lib/data";
import type {
  BudgetSettings,
  CategoryBudget,
  ImportedTransaction,
  NewTransaction,
  Transaction,
  TransactionType,
} from "@/lib/data";
import type {
  NewOuting,
  NewOutingExpense,
  Outing,
  OutingExpense,
} from "@/lib/outing-report";

// Mirrors the amount check constraints (transactions_amount_limit and the
// outing_expenses equivalent) so an out-of-range write fails fast with a
// readable message instead of a database error.
function assertValidAmount(amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_TRANSACTION_AMOUNT) {
    throw new Error(
      `Amount must be greater than 0 and no more than ${MAX_TRANSACTION_AMOUNT}.`,
    );
  }
}

type TransactionRow = {
  id: string;
  title: string;
  amount: number | string;
  type: TransactionType;
  category: string;
  date: string;
};

type BudgetSettingsRow = {
  monthly_limit: number | string;
};

type CategoryBudgetRow = {
  category: string;
  category_limit: number | string;
};

function mapTransactionRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    category: row.category,
    date: row.date,
  };
}

export async function fetchTransactions(
  client: SupabaseClient,
  userId: string,
): Promise<Transaction[]> {
  const { data, error } = await client
    .from("transactions")
    .select("id, title, amount, type, category, date")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as TransactionRow[]).map(mapTransactionRow);
}

export async function insertTransactions(
  client: SupabaseClient,
  userId: string,
  inputs: NewTransaction[],
): Promise<Transaction[]> {
  if (inputs.length === 0) return [];

  const rows = inputs.map((input) => {
    assertValidAmount(Number(input.amount));
    return {
      user_id: userId,
      title: input.title,
      amount: Number(input.amount),
      type: input.type,
      category: input.category,
      date: input.date,
    };
  });

  const { data, error } = await client
    .from("transactions")
    .insert(rows)
    .select("id, title, amount, type, category, date");

  if (error) throw new Error(error.message);
  return ((data ?? []) as TransactionRow[]).map(mapTransactionRow);
}

// Idempotent insert for legacy-data import: rows carry deterministic ids so a
// retry after a partial failure cannot create duplicates. `ignoreDuplicates`
// emits `ON CONFLICT (id) DO NOTHING`, which only needs the RLS insert policy.
export async function insertImportedTransactions(
  client: SupabaseClient,
  userId: string,
  inputs: ImportedTransaction[],
): Promise<void> {
  if (inputs.length === 0) return;

  const rows = inputs.map((input) => {
    assertValidAmount(Number(input.amount));
    return {
      id: input.id,
      user_id: userId,
      title: input.title,
      amount: Number(input.amount),
      type: input.type,
      category: input.category,
      date: input.date,
    };
  });

  const { error } = await client
    .from("transactions")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true });

  if (error) throw new Error(error.message);
}

export async function deleteTransactionById(
  client: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const { error } = await client
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchBudgetSettings(
  client: SupabaseClient,
  userId: string,
): Promise<BudgetSettings> {
  const [budgetResult, categoryResult] = await Promise.all([
    client
      .from("budget_settings")
      .select("monthly_limit")
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("category_budgets")
      .select("category, category_limit")
      .eq("user_id", userId),
  ]);

  if (budgetResult.error) throw new Error(budgetResult.error.message);
  if (categoryResult.error) throw new Error(categoryResult.error.message);

  const budget = budgetResult.data as BudgetSettingsRow | null;
  const categories = (categoryResult.data ?? []) as CategoryBudgetRow[];

  return {
    monthlyLimit: budget ? Number(budget.monthly_limit) : 0,
    categories: categories.map(
      (row): CategoryBudget => ({
        category: row.category,
        limit: Number(row.category_limit),
      }),
    ),
  };
}

export async function upsertBudgetSettings(
  client: SupabaseClient,
  userId: string,
  settings: BudgetSettings,
): Promise<void> {
  const { error: settingsError } = await client
    .from("budget_settings")
    .upsert(
      {
        user_id: userId,
        monthly_limit: Number(settings.monthlyLimit),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (settingsError) throw new Error(settingsError.message);

  const { error: deleteError } = await client
    .from("category_budgets")
    .delete()
    .eq("user_id", userId);

  if (deleteError) throw new Error(deleteError.message);

  if (settings.categories.length === 0) return;

  const rows = settings.categories.map((item) => ({
    user_id: userId,
    category: item.category,
    category_limit: Number(item.limit),
    updated_at: new Date().toISOString(),
  }));

  const { error: insertError } = await client
    .from("category_budgets")
    .insert(rows);

  if (insertError) throw new Error(insertError.message);
}

// ---------------------------------------------------------------- outings
// Outings and their expenses are a separate ledger from `transactions`:
// they never feed the dashboard, budgets, or analytics.

type OutingRow = {
  id: string;
  title: string;
  date: string;
  note: string | null;
  created_at: string;
};

type OutingExpenseRow = {
  id: string;
  outing_id: string;
  title: string;
  amount: number | string;
  category: string;
  note: string | null;
  date: string;
  created_at: string;
};

function mapOutingRow(row: OutingRow): Outing {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    note: row.note,
    createdAt: row.created_at,
  };
}

function mapOutingExpenseRow(row: OutingExpenseRow): OutingExpense {
  return {
    id: row.id,
    outingId: row.outing_id,
    title: row.title,
    amount: Number(row.amount),
    category: row.category,
    note: row.note,
    date: row.date,
    createdAt: row.created_at,
  };
}

export async function fetchOutings(
  client: SupabaseClient,
  userId: string,
): Promise<Outing[]> {
  const { data, error } = await client
    .from("outings")
    .select("id, title, date, note, created_at")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as OutingRow[]).map(mapOutingRow);
}

export async function insertOuting(
  client: SupabaseClient,
  userId: string,
  input: NewOuting,
): Promise<Outing> {
  const { data, error } = await client
    .from("outings")
    .insert({
      user_id: userId,
      title: input.title,
      date: input.date,
      note: input.note,
    })
    .select("id, title, date, note, created_at");

  if (error) throw new Error(error.message);
  const row = (data ?? [])[0] as OutingRow | undefined;
  if (!row) throw new Error("The outing could not be created.");
  return mapOutingRow(row);
}

export async function deleteOutingById(
  client: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  // The composite (outing_id, user_id) foreign key cascades to the outing's
  // expenses in the database, so no separate expense cleanup is needed.
  const { error } = await client
    .from("outings")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchOutingExpenses(
  client: SupabaseClient,
  userId: string,
): Promise<OutingExpense[]> {
  const { data, error } = await client
    .from("outing_expenses")
    .select("id, outing_id, title, amount, category, note, date, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as OutingExpenseRow[]).map(mapOutingExpenseRow);
}

export async function insertOutingExpense(
  client: SupabaseClient,
  userId: string,
  outingId: string,
  input: NewOutingExpense,
): Promise<OutingExpense> {
  assertValidAmount(Number(input.amount));

  const { data, error } = await client
    .from("outing_expenses")
    .insert({
      user_id: userId,
      outing_id: outingId,
      title: input.title,
      amount: Number(input.amount),
      category: input.category,
      note: input.note,
      date: input.date,
    })
    .select("id, outing_id, title, amount, category, note, date, created_at");

  if (error) throw new Error(error.message);
  const row = (data ?? [])[0] as OutingExpenseRow | undefined;
  if (!row) throw new Error("The expense could not be added.");
  return mapOutingExpenseRow(row);
}

export async function deleteOutingExpenseById(
  client: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const { error } = await client
    .from("outing_expenses")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}
