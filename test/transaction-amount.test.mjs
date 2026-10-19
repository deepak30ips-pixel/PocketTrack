import assert from "node:assert/strict";
import { test } from "node:test";

import {
  MAX_TRANSACTION_AMOUNT,
  checkTransactionAmount,
  findInvalidImportAmount,
} from "../src/lib/data.ts";

const txn = (amount, title = "T") => ({
  title,
  amount,
  type: "expense",
  category: "Other",
  date: "2026-01-01",
});

test("rejects zero (number and string)", () => {
  assert.equal(checkTransactionAmount(0).ok, false);
  assert.equal(checkTransactionAmount("0").ok, false);
});

test("rejects negative amounts", () => {
  assert.equal(checkTransactionAmount(-1).ok, false);
  assert.equal(checkTransactionAmount("-250.50").ok, false);
});

test("rejects empty, non-numeric and non-finite input", () => {
  assert.equal(checkTransactionAmount("").ok, false);
  assert.equal(checkTransactionAmount("   ").ok, false);
  assert.equal(checkTransactionAmount("abc").ok, false);
  assert.equal(checkTransactionAmount(Number.NaN).ok, false);
  assert.equal(checkTransactionAmount(Number.POSITIVE_INFINITY).ok, false);
});

test("accepts a valid amount and returns the parsed number", () => {
  const result = checkTransactionAmount("1500.50");
  assert.equal(result.ok, true);
  assert.equal(result.ok && result.amount, 1500.5);
});

test("accepts exactly the maximum amount", () => {
  const result = checkTransactionAmount(MAX_TRANSACTION_AMOUNT);
  assert.equal(result.ok, true);
  assert.equal(result.ok && result.amount, 1_000_000);
});

test("rejects amounts above the maximum", () => {
  assert.equal(checkTransactionAmount(MAX_TRANSACTION_AMOUNT + 0.01).ok, false);
  assert.equal(checkTransactionAmount("1000001").ok, false);
  // The amount that slipped through during testing.
  assert.equal(checkTransactionAmount(9_999_999_999).ok, false);
});

test("gives a clear message when the maximum is exceeded", () => {
  const result = checkTransactionAmount(1_000_001);
  assert.equal(result.ok, false);
  assert.match(result.ok ? "" : result.error, /10,00,000/);
});

test("findInvalidImportAmount passes a clean backup", () => {
  assert.equal(
    findInvalidImportAmount([txn(500), txn(MAX_TRANSACTION_AMOUNT)]),
    null,
  );
});

test("findInvalidImportAmount flags an over-limit transaction", () => {
  const bad = txn(9_999_999_999, "Rent");
  const result = findInvalidImportAmount([txn(10), bad]);
  assert.equal(result !== null, true);
  assert.equal(result?.transaction, bad);
  assert.match(result?.error ?? "", /10,00,000/);
});

test("findInvalidImportAmount flags a zero amount", () => {
  const result = findInvalidImportAmount([txn(0, "Zero")]);
  assert.equal(result !== null, true);
});

test("findInvalidImportAmount flags a negative amount", () => {
  const result = findInvalidImportAmount([txn(-5, "Negative")]);
  assert.equal(result !== null, true);
});
