import assert from "node:assert/strict";
import { test } from "node:test";

import {
  parseAmountToken,
  parseReceiptText,
  suggestCategory,
} from "../src/lib/receipt-parse.ts";

const receipt = `STARBUCKS COFFEE
Andheri West, Mumbai
GSTIN 27ABCDE1234F1Z5
Date: 12/03/2025 14:32
1x Latte Coffee        280.00
1x Cold Brew           350.00
Sub Total             630.00
CGST 9%                56.70
TOTAL                 686.70`;

test("reads the merchant, total, date and category from a receipt", () => {
  const result = parseReceiptText(receipt);
  assert.equal(result.title, "STARBUCKS COFFEE");
  assert.equal(result.amount, 686.7);
  assert.equal(result.date, "2025-03-12");
  assert.equal(result.category, "Food & Drink");
  assert.equal(result.confidence.title, "high");
  assert.equal(result.confidence.amount, "high");
  assert.equal(result.confidence.date, "high");
});

test("prefers the labelled total over the largest number on the receipt", () => {
  const result = parseReceiptText(
    ["Item A        100.00", "Item B        900.00", "TOTAL         120.00"].join("\n"),
  );
  assert.equal(result.amount, 120);
  assert.equal(result.confidence.amount, "high");
});

test("ignores subtotal, tax and cash lines when looking for the total", () => {
  const result = parseReceiptText(
    [
      "Sub Total             630.00",
      "CGST 9%                56.70",
      "Cash                  700.00",
      "Change                 13.30",
      "GRAND TOTAL           686.70",
    ].join("\n"),
  );
  assert.equal(result.amount, 686.7);
});

test("uses amount paid as the total", () => {
  const result = parseReceiptText(
    ["Total 500.00", "Amount Paid 480.00"].join("\n"),
  );
  assert.equal(result.amount, 480);
});

test("falls back to the largest amount with low confidence", () => {
  const result = parseReceiptText(
    ["Item A        100.00", "Item B        900.00"].join("\n"),
  );
  assert.equal(result.amount, 900);
  assert.equal(result.confidence.amount, "low");
});

test("reads a total that sits on the line below its label", () => {
  const result = parseReceiptText(["TOTAL", "1,250.00"].join("\n"));
  assert.equal(result.amount, 1250);
  assert.equal(result.confidence.amount, "high");
});

test("keeps the currency symbol and Indian digit grouping out of the amount", () => {
  assert.equal(parseAmountToken("1,234.50"), 1234.5);
  assert.equal(parseAmountToken("1,23,456"), 123456);
  assert.equal(parseAmountToken("250.00"), 250);
  assert.equal(parseAmountToken("12,50"), 12.5);
  assert.equal(parseAmountToken("1.234,50"), 1234.5);
});

test("rejects amounts that are not usable numbers", () => {
  assert.equal(parseAmountToken("0"), null);
  assert.equal(parseAmountToken("0.00"), null);
  assert.equal(parseAmountToken("abc"), null);
  assert.equal(parseAmountToken(""), null);
});

test("reads day-first dates and keeps day-first order for ambiguous dates", () => {
  assert.equal(parseReceiptText("Date 12/03/2025").date, "2025-03-12");
  assert.equal(parseReceiptText("Date 05/06/2025").date, "2025-06-05");
});

test("switches to month-first when the first part cannot be a day", () => {
  assert.equal(parseReceiptText("Date 05/06/2025").date, "2025-06-05");
  assert.equal(parseReceiptText("Date 31/12/2024").date, "2024-12-31");
});

test("reads iso, month name and two digit year dates", () => {
  assert.equal(parseReceiptText("Billed 2024-06-05").date, "2024-06-05");
  assert.equal(parseReceiptText("Billed 12 Mar 2025").date, "2025-03-12");
  assert.equal(parseReceiptText("Billed Mar 12, 2025").date, "2025-03-12");
  assert.equal(parseReceiptText("Billed 12/03/25").date, "2025-03-12");
});

test("drops impossible dates instead of inventing one", () => {
  assert.equal(parseReceiptText("Date 31/02/2025").date, null);
  assert.equal(parseReceiptText("Date 00/13/2025").date, null);
});

test("marks a two digit year date as low confidence", () => {
  const result = parseReceiptText("Date 12/03/25");
  assert.equal(result.confidence.date, "low");
});

test("skips invoice boilerplate when picking the merchant", () => {
  const result = parseReceiptText(
    ["TAX INVOICE", "CAFE MOCHA", "12/03/2025"].join("\n"),
  );
  assert.equal(result.title, "CAFE MOCHA");
  assert.equal(result.confidence.title, "high");
});

test("keeps only the shop name from a header with an address", () => {
  const result = parseReceiptText(
    ["STARBUCKS COFFEE, Andheri West, Mumbai", "TOTAL 250.00"].join("\n"),
  );
  assert.equal(result.title, "STARBUCKS COFFEE");
});

test("falls back to a later line when the header is not a name", () => {
  const result = parseReceiptText(
    ["RECEIPT", "GSTIN 27ABCDE1234F1Z5", "BLUE TOKYO", "TOTAL 90.00"].join("\n"),
  );
  assert.equal(result.title, "BLUE TOKYO");
  assert.equal(result.confidence.title, "low");
});

test("suggests categories from the receipt text", () => {
  assert.equal(suggestCategory("SHELL PETROL PUMP"), "Transport");
  assert.equal(suggestCategory("DMART GROCERY"), "Groceries");
  assert.equal(suggestCategory("NETFLIX INDIA"), "Entertainment");
  assert.equal(suggestCategory("CITY BOOK STORE"), "Education");
  assert.equal(suggestCategory("AIRTEL RECHARGE"), "Bills");
  assert.equal(suggestCategory("SOME UNKNOWN SHOP"), null);
});

test("survives empty and malformed input", () => {
  const empty = parseReceiptText("");
  assert.equal(empty.title, null);
  assert.equal(empty.amount, null);
  assert.equal(empty.date, null);
  assert.equal(empty.category, null);

  const garbage = parseReceiptText("!!! ??? ###  ,,..");
  assert.equal(garbage.amount, null);
  assert.equal(garbage.title, null);
});

test("never returns an amount that the transaction form would reject", () => {
  const result = parseReceiptText("TOTAL 0.00");
  assert.equal(result.amount, null);
});
