import assert from "node:assert/strict";
import { test } from "node:test";

import {
  mergeReceiptScans,
  parseReceiptText,
  parseReceiptTime,
} from "../src/lib/receipt-parse.ts";
import { buildLayoutFromWords } from "../src/lib/receipt-layout.ts";

const outgoingScreenshot = `Paid successfully
₹360.20
To KFC Perambalur 6856
Google Pay
19 October 2026 · 2:58 PM
UPI transaction ID 4218354198234456`;

const incomingScreenshot = `Received money
₹10,000
From Deepak Selladurai
To Sathya S
10 October 2026 · 8:45 AM
UPI transaction ID 4256789012345678`;

const collegeFeeSlip = `VELAMMAL ENGINEERING COLLEGE
Exam & Approval Fees
Receipt No: VEC/2026/0091
Reg No: 202340123456
Date: 10 October 2026
Total Amount 9,950.00`;

function layoutWith(lines) {
  const words = [];
  let y = 0;
  for (const line of lines) {
    words.push({
      text: line.text,
      x: 20,
      y,
      width: line.text.length * line.height * 0.5,
      height: line.height,
    });
    y += line.height * 2;
  }
  return buildLayoutFromWords(words);
}

test("reads an outgoing UPI payment", () => {
  const result = parseReceiptText(outgoingScreenshot);

  assert.equal(result.amount, 360.2);
  assert.equal(result.recipient, "KFC Perambalur 6856");
  assert.equal(result.sender, null);
  assert.equal(result.date, "2026-10-19");
  assert.equal(result.time, "14:58");
  assert.equal(result.direction, "expense");
  assert.equal(result.category, "Food & Drink");
  assert.equal(result.title, "KFC Perambalur 6856");
  assert.equal(result.confidence.amount, "high");
  assert.equal(result.confidence.direction, "high");
});

test("reads an incoming UPI transfer as income", () => {
  const result = parseReceiptText(incomingScreenshot);

  assert.equal(result.amount, 10000);
  assert.equal(result.sender, "Deepak Selladurai");
  assert.equal(result.recipient, "Sathya S");
  assert.equal(result.date, "2026-10-10");
  assert.equal(result.time, "08:45");
  assert.equal(result.direction, "income");
  assert.equal(result.category, null);
  assert.equal(result.title, "Deepak Selladurai");
});

test("understands the usual ways of writing an amount", () => {
  const cases = [
    ["₹360.20", 360.2],
    ["₹10,000", 10000],
    ["₹1,250.00", 1250],
    ["Rs. 500", 500],
    ["INR 500", 500],
  ];

  for (const [written, expected] of cases) {
    const result = parseReceiptText(
      `Paid successfully\n${written}\nTo KFC Perambalur\n19 October 2026`,
    );
    assert.equal(result.amount, expected, written);
  }
});

test("ignores transaction ids, phone numbers and upi handles", () => {
  const result = parseReceiptText(
    [
      "Paid successfully",
      "₹250.00",
      "To KFC Perambalur 6856",
      "UPI transaction ID 4218354198234456",
      "Phone 9876543210",
      "Account number xxxx6856",
      "19 October 2026 · 2:58 PM",
    ].join("\n"),
  );

  assert.equal(result.amount, 250);
  assert.equal(result.confidence.amount, "high");
});

test("prefers the prominent amount over a smaller one", () => {
  const layout = layoutWith([
    { text: "Paid successfully", height: 14 },
    { text: "₹360.20", height: 42 },
    { text: "To KFC Perambalur 6856", height: 14 },
    { text: "₹12.00", height: 12 },
    { text: "19 October 2026 · 2:58 PM", height: 14 },
  ]);

  const result = parseReceiptText(
    [
      "Paid successfully",
      "₹360.20",
      "To KFC Perambalur 6856",
      "₹12.00",
      "19 October 2026 · 2:58 PM",
    ].join("\n"),
    layout,
  );

  assert.equal(result.amount, 360.2);
});

test("flags conflicting amounts for manual verification", () => {
  const result = parseReceiptText(
    [
      "Paid successfully",
      "₹360.20",
      "₹120.00",
      "To KFC Perambalur 6856",
      "19 October 2026 · 2:58 PM",
    ].join("\n"),
  );

  assert.equal(result.confidence.amount, "low");
});

test("keeps the direction uncertain when nothing points to one", () => {
  const result = parseReceiptText(
    ["Some shop", "₹120.00", "19 October 2026"].join("\n"),
  );

  assert.equal(result.direction, null);
  assert.equal(result.confidence.direction, "low");
});

test("infers the direction from the parties when there is no status line", () => {
  const incoming = parseReceiptText(
    ["₹10,000", "From Deepak Selladurai", "To Sathya S", "10 October 2026"].join(
      "\n",
    ),
  );
  assert.equal(incoming.direction, "income");
  assert.equal(incoming.confidence.direction, "low");

  const outgoing = parseReceiptText(
    ["₹360.20", "To KFC Perambalur 6856", "19 October 2026"].join("\n"),
  );
  assert.equal(outgoing.direction, "expense");
});

test("rejects impossible dates in a payment screenshot", () => {
  const result = parseReceiptText(
    ["Paid successfully", "₹360.20", "To KFC", "31 February 2026"].join("\n"),
  );

  assert.equal(result.date, null);
  assert.equal(result.confidence.date, "low");
});

test("does not read an amount out of an unrelated number", () => {
  const result = parseReceiptText(
    [
      "Paid successfully",
      "To KFC Perambalur 6856",
      "UPI transaction ID 4218354198234456",
      "19 October 2026 · 2:58 PM",
    ].join("\n"),
  );

  assert.equal(result.amount, null);
});

test("still reads the college fee slip as an ordinary receipt", () => {
  const result = parseReceiptText(collegeFeeSlip);

  assert.equal(result.title, "VELAMMAL ENGINEERING COLLEGE");
  assert.equal(result.amount, 9950);
  assert.equal(result.date, "2026-10-10");
  assert.equal(result.category, "Education");
  assert.equal(result.direction, null);
  assert.equal(result.confidence.amount, "high");
});

test("reads the time of a payment", () => {
  assert.deepEqual(parseReceiptTime(["2:58 PM"]), {
    time: "14:58",
    confidence: "high",
  });
  assert.deepEqual(parseReceiptTime(["8:45 AM"]), {
    time: "08:45",
    confidence: "high",
  });
  assert.deepEqual(parseReceiptTime(["12:05 AM"]), {
    time: "00:05",
    confidence: "high",
  });
  assert.deepEqual(parseReceiptTime(["12:05 PM"]), {
    time: "12:05",
    confidence: "high",
  });
  assert.equal(parseReceiptTime(["no time here"]).time, null);
});

function scan(overrides) {
  return {
    title: null,
    amount: null,
    date: null,
    time: null,
    category: null,
    sender: null,
    recipient: null,
    direction: null,
    confidence: {
      title: "low",
      amount: "low",
      date: "low",
      time: "low",
      direction: "low",
    },
    ...overrides,
  };
}

test("merges pages without adding the amounts together", () => {
  const merged = mergeReceiptScans([
    scan({ title: "College fee slip" }),
    scan({
      amount: 9950,
      confidence: { ...scan({}).confidence, amount: "high" },
    }),
    scan({
      amount: 250,
      confidence: { ...scan({}).confidence, amount: "high" },
    }),
  ]);

  assert.equal(merged.amount, 9950);
  assert.equal(merged.title, "College fee slip");
  assert.equal(merged.confidence.amount, "low");
});

test("keeps the details of a document that spreads them over pages", () => {
  const merged = mergeReceiptScans([
    scan({ title: "VELAMMAL ENGINEERING COLLEGE" }),
    scan({
      amount: 9950,
      date: "2026-10-10",
      confidence: {
        title: "low",
        amount: "high",
        date: "high",
        time: "low",
        direction: "low",
      },
    }),
  ]);

  assert.equal(merged.title, "VELAMMAL ENGINEERING COLLEGE");
  assert.equal(merged.amount, 9950);
  assert.equal(merged.date, "2026-10-10");
  assert.equal(merged.confidence.amount, "high");
});
