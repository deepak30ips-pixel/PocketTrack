import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkOutingExpenseAmount,
  expensesForOuting,
  outingFileNameSlug,
  outingTotal,
  outingsForDate,
  sortOutingExpenses,
  sortOutings,
  summarizeOuting,
  validateOutingExpenseInput,
  validateOutingInput,
} from "../src/lib/outing-report.ts";
import { formatShortDate } from "../src/lib/analytics.ts";

const expense = (overrides = {}) => ({
  id: "e1",
  outingId: "o1",
  title: "Chai",
  amount: 40,
  category: "Food & Drink",
  note: null,
  date: "2026-10-21",
  createdAt: "2026-10-21T10:00:00+00:00",
  ...overrides,
});

const outing = (overrides = {}) => ({
  id: "o1",
  title: "Campus day",
  date: "2026-10-21",
  note: null,
  createdAt: "2026-10-21T09:00:00+00:00",
  ...overrides,
});

test("validateOutingInput requires a title", () => {
  assert.match(
    validateOutingInput("   ", "2026-10-21", "").error ?? "",
    /enter a title/,
  );
});

test("validateOutingInput rejects a malformed date", () => {
  assert.match(
    validateOutingInput("Campus day", "21-10-2026", "").error ?? "",
    /valid date/,
  );
  assert.match(
    validateOutingInput("Campus day", "", "").error ?? "",
    /valid date/,
  );
});

test("validateOutingInput trims fields and accepts a valid outing", () => {
  const result = validateOutingInput("  Campus day  ", "2026-10-21", "  ");
  assert.equal(result.ok, true);
  assert.deepEqual(result.outing, {
    title: "Campus day",
    date: "2026-10-21",
    note: null,
  });
});

test("validateOutingInput enforces the title length limit", () => {
  const long = "x".repeat(81);
  assert.match(
    validateOutingInput(long, "2026-10-21", "").error ?? "",
    /80 characters/,
  );
});

test("validateOutingInput accepts a past date and keeps it as-is", () => {
  const result = validateOutingInput("Goa trip", "2026-09-01", "");
  assert.equal(result.ok, true);
  assert.equal(result.outing.date, "2026-09-01");
});

test("validateOutingInput accepts a future date and keeps it as-is", () => {
  const result = validateOutingInput("New Year party", "2027-01-01", "");
  assert.equal(result.ok, true);
  assert.equal(result.outing.date, "2027-01-01");
});

test("validateOutingInput rejects an impossible calendar date", () => {
  assert.match(
    validateOutingInput("Campus day", "2026-02-31", "").error ?? "",
    /valid date/,
  );
  assert.match(
    validateOutingInput("Campus day", "2026-13-01", "").error ?? "",
    /valid date/,
  );
});

test("validateOutingExpenseInput validates title, amount, and category", () => {
  assert.match(
    validateOutingExpenseInput("", "40", "Food & Drink", "", "2026-10-21")
      .error ?? "",
    /enter a title/,
  );
  assert.match(
    validateOutingExpenseInput("Chai", "0", "Food & Drink", "", "2026-10-21")
      .error ?? "",
    /greater than 0/,
  );
  assert.match(
    validateOutingExpenseInput("Chai", "40", "", "", "2026-10-21").error ?? "",
    /pick a category/,
  );

  const ok = validateOutingExpenseInput(
    " Chai ",
    "40.5",
    "Food & Drink",
    "",
    "2026-10-21",
  );
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.expense, {
    title: "Chai",
    amount: 40.5,
    category: "Food & Drink",
    note: null,
    date: "2026-10-21",
  });
});

test("validateOutingExpenseInput rejects amounts above the shared ceiling", () => {
  const over = validateOutingExpenseInput(
    "Rent",
    "1000001",
    "Bills",
    "",
    "2026-10-21",
  );
  assert.equal(over.ok, false);
  assert.match(over.error ?? "", /can't be more than/);
});

test("validateOutingExpenseInput accepts a past expense date", () => {
  const ok = validateOutingExpenseInput(
    "Train tickets",
    "850",
    "Transport",
    "",
    "2026-09-15",
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.expense.date, "2026-09-15");
});

test("validateOutingExpenseInput rejects a malformed expense date", () => {
  assert.match(
    validateOutingExpenseInput("Chai", "40", "Food & Drink", "", "yesterday")
      .error ?? "",
    /valid date/,
  );
  assert.match(
    validateOutingExpenseInput("Chai", "40", "Food & Drink", "", "2026-02-31")
      .error ?? "",
    /valid date/,
  );
});

test("checkOutingExpenseAmount mirrors the transaction ceiling", () => {
  assert.equal(checkOutingExpenseAmount("250").ok, true);
  assert.equal(checkOutingExpenseAmount("1000000").ok, true);
  assert.equal(checkOutingExpenseAmount("1000000.01").ok, false);
  assert.equal(checkOutingExpenseAmount("").ok, false);
});

test("outingTotal sums every expense regardless of category", () => {
  const expenses = [
    expense({ amount: 40 }),
    expense({ id: "e2", amount: 120, category: "Transport" }),
  ];
  assert.equal(outingTotal(expenses), 160);
  assert.equal(outingTotal([]), 0);
});

test("summarizeOuting reports total, count, and category shares", () => {
  const expenses = [
    expense({ amount: 40 }),
    expense({ id: "e2", amount: 120, category: "Transport" }),
    expense({ id: "e3", amount: 40, category: "Food & Drink" }),
  ];
  const summary = summarizeOuting(expenses);
  assert.equal(summary.total, 200);
  assert.equal(summary.count, 3);
  assert.equal(summary.categories.length, 2);
  assert.equal(summary.categories[0].category, "Transport");
  assert.equal(summary.categories[0].amount, 120);
  assert.equal(summary.categories[0].percent, 60);
  assert.equal(summary.categories[1].category, "Food & Drink");
  assert.equal(summary.categories[1].amount, 80);
  assert.equal(summary.categories[1].percent, 40);
});

test("summarizeOuting of an empty outing is zeroed out", () => {
  const summary = summarizeOuting([]);
  assert.deepEqual(summary, { total: 0, count: 0, categories: [] });
});

test("expensesForOuting never leaks another outing's expenses", () => {
  const expenses = [
    expense({ outingId: "o1" }),
    expense({ id: "e2", outingId: "o2", amount: 999 }),
  ];
  const mine = expensesForOuting(expenses, "o1");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].amount, 40);
  assert.equal(outingTotal(mine), 40);
});

test("outingsForDate filters to the requested day", () => {
  const outings = [
    outing({ id: "o1", date: "2026-10-21" }),
    outing({ id: "o2", date: "2026-10-20" }),
  ];
  assert.deepEqual(
    outingsForDate(outings, "2026-10-21").map((item) => item.id),
    ["o1"],
  );
});

test("sortOutings is newest first and breaks date ties by createdAt", () => {
  const outings = [
    outing({ id: "old", date: "2026-10-19", createdAt: "2026-10-19T08:00:00+00:00" }),
    outing({ id: "tie-a", date: "2026-10-21", createdAt: "2026-10-21T08:00:00+00:00" }),
    outing({ id: "tie-b", date: "2026-10-21", createdAt: "2026-10-21T10:00:00+00:00" }),
    outing({ id: "mid", date: "2026-10-20", createdAt: "2026-10-20T08:00:00+00:00" }),
  ];
  assert.deepEqual(sortOutings(outings).map((item) => item.id), [
    "tie-b",
    "tie-a",
    "mid",
    "old",
  ]);
});

test("sortOutingExpenses orders by the day spent, then by createdAt", () => {
  const expenses = [
    expense({
      id: "same-day-late",
      date: "2026-10-21",
      createdAt: "2026-10-21T12:00:00+00:00",
    }),
    expense({
      id: "past-day",
      date: "2026-10-19",
      createdAt: "2026-10-21T09:00:00+00:00",
    }),
    expense({
      id: "same-day-early",
      date: "2026-10-21",
      createdAt: "2026-10-21T08:00:00+00:00",
    }),
  ];
  assert.deepEqual(sortOutingExpenses(expenses).map((item) => item.id), [
    "past-day",
    "same-day-early",
    "same-day-late",
  ]);
});

test("outingFileNameSlug collapses punctuation and never goes empty", () => {
  assert.equal(outingFileNameSlug("Campus Day!!"), "campus-day");
  assert.equal(outingFileNameSlug("  Goa Trip 2026  "), "goa-trip-2026");
  assert.equal(outingFileNameSlug("!!!"), "outing");
  assert.equal(outingFileNameSlug(""), "outing");
});

// formatShortDate is the label the outing PDF uses for the outing band, the
// summary card, and every expense row's Date column.
test("formatShortDate renders past and future dates for the outing PDF", () => {
  // ICU builds differ on "Sep" vs "Sept"; both are correct en-IN output.
  assert.match(formatShortDate("2026-09-01"), /^1 Sep(t)? 2026$/);
  assert.equal(formatShortDate("2027-01-01"), "1 Jan 2027");
});

test("formatShortDate falls back to the raw value for invalid dates", () => {
  assert.equal(formatShortDate("not-a-date"), "not-a-date");
  assert.equal(formatShortDate(""), "");
});
