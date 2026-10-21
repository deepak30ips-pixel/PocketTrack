import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildNotifications,
  searchTransactions,
  sortNotifications,
  BUDGET_ALERT_THRESHOLD,
} from "../src/lib/header-controls.ts";

const transaction = (overrides = {}) => ({
  id: "t1",
  title: "Chai",
  amount: 40,
  type: "expense",
  category: "Food & Drink",
  date: "2026-10-21",
  ...overrides,
});

const settings = (overrides = {}) => ({
  monthlyLimit: 0,
  categories: [],
  ...overrides,
});

// ----------------------------------------------------------------- search

test("searchTransactions matches by title, case-insensitively", () => {
  const transactions = [
    transaction({ id: "a", title: "Chai with friends" }),
    transaction({ id: "b", title: "Bus fare" }),
  ];
  assert.deepEqual(
    searchTransactions(transactions, "CHAI").map((item) => item.id),
    ["a"],
  );
});

test("searchTransactions matches by category", () => {
  const transactions = [
    transaction({ id: "a", title: "Chai" }),
    transaction({ id: "b", title: "Metro", category: "Transport" }),
  ];
  assert.deepEqual(
    searchTransactions(transactions, "transport").map((item) => item.id),
    ["b"],
  );
});

test("searchTransactions returns newest matches first and honours the limit", () => {
  const transactions = [
    transaction({ id: "old", title: "Pizza", date: "2026-09-01" }),
    transaction({ id: "new", title: "Pizza party", date: "2026-10-21" }),
    transaction({ id: "mid", title: "Pizza slice", date: "2026-10-10" }),
  ];
  assert.deepEqual(
    searchTransactions(transactions, "pizza", 2).map((item) => item.id),
    ["new", "mid"],
  );
});

test("searchTransactions returns nothing for an empty or non-matching query", () => {
  const transactions = [transaction()];
  assert.deepEqual(searchTransactions(transactions, ""), []);
  assert.deepEqual(searchTransactions(transactions, "   "), []);
  assert.deepEqual(searchTransactions(transactions, "zzz"), []);
  assert.deepEqual(searchTransactions([], "chai"), []);
});

// ------------------------------------------------------------ notifications

test("buildNotifications is empty when no limits are configured", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 99999 })],
    settings(),
    "2026-10",
  );
  assert.deepEqual(notifications, []);
});

test("buildNotifications is empty below the alert threshold", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 799 })],
    settings({ monthlyLimit: 1000 }),
    "2026-10",
  );
  assert.deepEqual(notifications, []);
});

test("buildNotifications warns when the monthly budget nears its limit", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 800 })],
    settings({ monthlyLimit: 1000 }),
    "2026-10",
  );
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].id, "budget-total:2026-10");
  assert.equal(notifications[0].severity, "warning");
  assert.match(notifications[0].message, /October 2026/);
  assert.ok(BUDGET_ALERT_THRESHOLD === 0.8);
});

test("buildNotifications alerts when the monthly budget is exceeded", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 1200 })],
    settings({ monthlyLimit: 1000 }),
    "2026-10",
  );
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].id, "budget-total:2026-10");
  assert.equal(notifications[0].severity, "alert");
  assert.match(notifications[0].message, /over/);
});

test("buildNotifications covers category limits near and over", () => {
  const categorySettings = settings({
    categories: [
      { category: "Food & Drink", limit: 200 },
      { category: "Transport", limit: 100 },
    ],
  });
  const transactions = [
    transaction({ amount: 160, category: "Food & Drink" }),
    transaction({ id: "t2", amount: 150, category: "Transport" }),
  ];
  const notifications = buildNotifications(transactions, categorySettings, "2026-10");

  assert.equal(notifications.length, 2);
  const food = notifications.find((item) =>
    item.id.startsWith("budget-category:Food & Drink"),
  );
  const transport = notifications.find((item) =>
    item.id.startsWith("budget-category:Transport"),
  );
  assert.equal(food.severity, "warning");
  assert.equal(transport.severity, "alert");
});

test("buildNotifications ignores expenses from other months", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 5000, date: "2026-09-15" })],
    settings({ monthlyLimit: 1000 }),
    "2026-10",
  );
  assert.deepEqual(notifications, []);
});

test("buildNotifications returns nothing for an unknown month (SSR shell)", () => {
  const notifications = buildNotifications(
    [transaction({ amount: 5000 })],
    settings({ monthlyLimit: 1000 }),
    "",
  );
  assert.deepEqual(notifications, []);
});

test("sortNotifications puts alerts before warnings", () => {
  const sorted = sortNotifications([
    {
      id: "w",
      severity: "warning",
      title: "Warning",
      message: "",
      color: "#fff",
    },
    {
      id: "a",
      severity: "alert",
      title: "Alert",
      message: "",
      color: "#fff",
    },
    {
      id: "w2",
      severity: "warning",
      title: "Warning 2",
      message: "",
      color: "#fff",
    },
  ]);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ["a", "w", "w2"],
  );
});
