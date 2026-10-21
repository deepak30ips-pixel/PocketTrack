import assert from "node:assert/strict";
import { test } from "node:test";

import {
  resolveReportRange,
  transactionsForReport,
  validateCustomRange,
} from "../src/lib/export-report.ts";

const TODAY = "2026-10-19";

const txn = (date, amount = 10) => ({
  id: `id-${date}-${amount}`,
  title: "Item",
  amount,
  type: "expense",
  category: "Other",
  date,
});

test("validateCustomRange requires both dates", () => {
  assert.match(validateCustomRange("", "2026-10-19") ?? "", /both a start/);
  assert.match(validateCustomRange("2026-10-01", "") ?? "", /both a start/);
  assert.equal(validateCustomRange("2026-10-01", "2026-10-19"), null);
});

test("validateCustomRange rejects a start date after the end date", () => {
  assert.match(
    validateCustomRange("2026-10-20", "2026-10-19") ?? "",
    /can't be after the end date/,
  );
  assert.equal(validateCustomRange("2026-10-19", "2026-10-19"), null);
});

test("7d preset spans 7 days and includes today", () => {
  const result = resolveReportRange("7d", TODAY, "", "", []);
  assert.equal(result.ok, true);
  assert.deepEqual(result.report?.range, {
    start: "2026-10-13",
    end: "2026-10-19",
  });
});

test("30d and 1Y presets end on today", () => {
  const thirty = resolveReportRange("30d", TODAY, "", "", []);
  assert.equal(thirty.ok, true);
  assert.deepEqual(thirty.report?.range, {
    start: "2026-09-20",
    end: "2026-10-19",
  });

  const year = resolveReportRange("12m", TODAY, "", "", []);
  assert.equal(year.ok, true);
  assert.deepEqual(year.report?.range, {
    start: "2025-10-19",
    end: "2026-10-19",
  });
});

test("preset boundaries are inclusive on both ends", () => {
  const result = resolveReportRange("7d", TODAY, "", "", []);
  assert.equal(result.ok, true);

  const transactions = [
    txn("2026-10-12"),
    txn("2026-10-13"),
    txn("2026-10-16"),
    txn("2026-10-19"),
    txn("2026-10-20"),
  ];

  const filtered = transactionsForReport(transactions, result.report);
  assert.deepEqual(
    filtered.map((item) => item.date),
    ["2026-10-13", "2026-10-16", "2026-10-19"],
  );
});

test("custom range includes the selected end date", () => {
  const result = resolveReportRange(
    "custom",
    TODAY,
    "2026-10-01",
    "2026-10-31",
    [],
  );
  assert.equal(result.ok, true);
  assert.equal(result.report?.detail, "1 Oct 2026 – 31 Oct 2026");

  const transactions = [
    txn("2026-09-30"),
    txn("2026-10-01"),
    txn("2026-10-31"),
    txn("2026-11-01"),
  ];

  const filtered = transactionsForReport(transactions, result.report);
  assert.deepEqual(
    filtered.map((item) => item.date),
    ["2026-10-01", "2026-10-31"],
  );
});

test("invalid custom ranges do not produce a report range", () => {
  const reversed = resolveReportRange("custom", TODAY, "2026-10-10", "2026-10-01", []);
  assert.equal(reversed.ok, false);

  const incomplete = resolveReportRange("custom", TODAY, "", "2026-10-10", []);
  assert.equal(incomplete.ok, false);
});

test("all-time range keeps every transaction and labels the data span", () => {
  const transactions = [txn("2026-03-02"), txn("2026-10-19")];
  const result = resolveReportRange("all", TODAY, "", "", transactions);
  assert.equal(result.ok, true);
  assert.equal(result.report?.range, null);
  assert.equal(result.report?.label, "All time");
  assert.equal(result.report?.detail, "2 Mar 2026 – 19 Oct 2026");
  assert.equal(transactionsForReport(transactions, result.report).length, 2);
});

test("missing today falls back to an error instead of an open range", () => {
  const result = resolveReportRange("30d", "", "", "", []);
  assert.equal(result.ok, false);
});
