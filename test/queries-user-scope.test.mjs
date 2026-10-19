import assert from "node:assert/strict";
import { test } from "node:test";

import {
  deleteTransactionById,
  fetchBudgetSettings,
  fetchTransactions,
} from "../src/lib/supabase/queries.ts";

// Minimal recording stub of the Supabase query builder: records which filters
// and orderings were applied, and is thenable so it can be awaited like the
// real builder.
function makeRecordingClient(result = { data: [], error: null }) {
  const calls = { from: [], select: [], delete: [], eq: [], order: [] };
  const builder = {
    select(columns) {
      calls.select.push(columns);
      return builder;
    },
    delete() {
      calls.delete.push(true);
      return builder;
    },
    eq(column, value) {
      calls.eq.push([column, value]);
      return builder;
    },
    order(column, options) {
      calls.order.push([column, options]);
      return builder;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected);
    },
  };
  const client = {
    from(table) {
      calls.from.push(table);
      return builder;
    },
  };
  return { client, calls };
}

// Per-table recording stub for reads that touch more than one table at once
// (e.g. budgets). Each table gets its own recorder and configurable response.
function makeTableClient(responses = {}) {
  const tables = {};
  const builderFor = (table) => {
    const rec = (tables[table] ??= {
      select: [],
      delete: [],
      eq: [],
      order: [],
      maybeSingle: 0,
    });
    const builder = {
      select(columns) {
        rec.select.push(columns);
        return builder;
      },
      delete() {
        rec.delete.push(true);
        return builder;
      },
      eq(column, value) {
        rec.eq.push([column, value]);
        return builder;
      },
      order(column, options) {
        rec.order.push([column, options]);
        return builder;
      },
      maybeSingle() {
        rec.maybeSingle += 1;
        return builder;
      },
      then(onFulfilled, onRejected) {
        const response = responses[table] ?? { data: [], error: null };
        return Promise.resolve(response).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  return {
    client: {
      from(table) {
        return builderFor(table);
      },
    },
    tables,
  };
}

test("fetchTransactions scopes the read to the signed-in user", async () => {
  const { client, calls } = makeRecordingClient();
  const rows = await fetchTransactions(client, "user-123");

  assert.deepEqual(rows, []);
  assert.deepEqual(calls.from, ["transactions"]);
  assert.deepEqual(calls.eq, [["user_id", "user-123"]]);
  assert.deepEqual(calls.order, [
    ["date", { ascending: false }],
    ["created_at", { ascending: false }],
  ]);
});

test("deleteTransactionById scopes the delete to the signed-in user", async () => {
  const { client, calls } = makeRecordingClient();
  await deleteTransactionById(client, "user-123", "txn-9");

  assert.deepEqual(calls.from, ["transactions"]);
  assert.deepEqual(calls.delete, [true]);
  assert.deepEqual(calls.eq, [
    ["user_id", "user-123"],
    ["id", "txn-9"],
  ]);
});

test("fetchTransactions still maps returned rows", async () => {
  const { client } = makeRecordingClient({
    data: [
      {
        id: "a",
        title: "Coffee",
        amount: "12.50",
        type: "expense",
        category: "Food & Drink",
        date: "2026-01-02",
      },
    ],
    error: null,
  });

  const rows = await fetchTransactions(client, "user-123");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 12.5);
  assert.equal(rows[0].title, "Coffee");
});

test("fetchTransactions surfaces database errors", async () => {
  const { client } = makeRecordingClient({
    data: null,
    error: { message: "boom" },
  });

  await assert.rejects(
    () => fetchTransactions(client, "user-123"),
    /boom/,
  );
});

test("fetchBudgetSettings scopes both budget reads to the signed-in user", async () => {
  const { client, tables } = makeTableClient({
    budget_settings: { data: { monthly_limit: "5000" }, error: null },
    category_budgets: {
      data: [{ category: "Food & Drink", category_limit: "1200" }],
      error: null,
    },
  });

  const settings = await fetchBudgetSettings(client, "user-123");

  assert.deepEqual(tables.budget_settings.eq, [["user_id", "user-123"]]);
  assert.deepEqual(tables.category_budgets.eq, [["user_id", "user-123"]]);
  assert.deepEqual(tables.budget_settings.select, ["monthly_limit"]);
  assert.deepEqual(tables.category_budgets.select, ["category, category_limit"]);
  assert.equal(tables.budget_settings.maybeSingle, 1);
  assert.equal(settings.monthlyLimit, 5000);
  assert.deepEqual(settings.categories, [
    { category: "Food & Drink", limit: 1200 },
  ]);
});

test("fetchBudgetSettings still surfaces database errors", async () => {
  const { client } = makeTableClient({
    category_budgets: { data: null, error: { message: "budget boom" } },
  });

  await assert.rejects(
    () => fetchBudgetSettings(client, "user-123"),
    /budget boom/,
  );
});
