import { EXPENSE_CATEGORIES } from "@/lib/data";
import {
  medianLineHeight,
  type LayoutLine,
  type ReceiptLayout,
} from "@/lib/receipt-layout";

export type ReceiptConfidence = "high" | "low";

export type ReceiptDirection = "expense" | "income";

export type ReceiptScan = {
  title: string | null;
  amount: number | null;
  date: string | null;
  time: string | null;
  category: string | null;
  sender: string | null;
  recipient: string | null;
  direction: ReceiptDirection | null;
  confidence: {
    title: ReceiptConfidence;
    amount: ReceiptConfidence;
    date: ReceiptConfidence;
    time: ReceiptConfidence;
    direction: ReceiptConfidence;
  };
};

const MAX_PARSED_AMOUNT = 10_000_000;

const AMOUNT_TOKEN = /[0-9OoIlSs][0-9OoIlSs.,]*[0-9OoIlSs]|[0-9OoIlSs]/g;

const STRONG_TOTAL_LABEL =
  /\b(grand\s*total|total\s*amount|bill\s*total|order\s*total|net\s*total|invoice\s*total|payment\s*amount|amount\s*paid|amount\s*due|amount\s*payable|amount\s*billed|net\s*amount|net\s*payable|balance\s*due|balance\s*payable|total\s*due|total\s*payable|total\s*billed|to\s*pay)\b/i;

const TOTAL_LABEL = /\btot(?:al|ai|)\b/i;

const WEAK_TOTAL_LABEL = /\b(amount|amt|payable|paid)\b/i;

const EXCLUDED_TOTAL_LABEL =
  /\b(sub\s*-?\s*total|subtot|total\s+(tax|vat|gst|savings?|discount|items?|qty|quantity|round\w*|units?|price)|tax|vat|gst|cgst|sgst|igst|discount|savings?|cash|change|tendered|unit\s*price|mrp|rate|price|container|packaging|delivery|service\s*charge)\b/i;

const DATE_LABEL = /\b(date|billed|issued|transaction|purchased|ordered|invoice)\b/i;

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const CATEGORY_KEYWORDS: { category: string; words: string[] }[] = [
  {
    category: "Food & Drink",
    words: [
      "cafe",
      "cafeteria",
      "coffee",
      "restaurant",
      "bakery",
      "pizza",
      "burger",
      "biryani",
      "thali",
      "canteen",
      "chai",
      "swiggy",
      "zomato",
      "domino",
      "mcdonald",
      "kfc",
      "starbucks",
      "chaat",
      "beverage",
    ],
  },
  {
    category: "Transport",
    words: [
      "uber",
      "ola",
      "rapido",
      "metro",
      "railway",
      "irctc",
      "taxi",
      "petrol",
      "diesel",
      "fuel",
      "pump",
      "parking",
      "toll",
      "fastag",
      "airlines",
      "indigo",
      "vistara",
      "spicejet",
      "makemytrip",
      "redbus",
    ],
  },
  {
    category: "Education",
    words: [
      "book",
      "books",
      "bookstore",
      "stationery",
      "school",
      "college",
      "university",
      "tuition",
      "course",
      "institute",
      "academy",
      "fees",
      "semester",
      "exam",
    ],
  },
  {
    category: "Entertainment",
    words: [
      "movie",
      "cinema",
      "theatre",
      "theater",
      "inox",
      "imax",
      "netflix",
      "spotify",
      "hotstar",
      "disney",
      "prime video",
      "bookmyshow",
      "gaming",
      "concert",
      "amusement",
      "bowling",
    ],
  },
  {
    category: "Groceries",
    words: [
      "supermarket",
      "grocery",
      "groceries",
      "mart",
      "dmart",
      "bazaar",
      "kirana",
      "vegetable",
      "whole foods",
      "general store",
    ],
  },
  {
    category: "Bills",
    words: [
      "electricity",
      "water bill",
      "gas bill",
      "broadband",
      "recharge",
      "airtel",
      "bsnl",
      "insurance",
      "rent",
      "bill payment",
      "utility",
      "postpaid",
      "prepaid",
      "municipal",
    ],
  },
];

const GENERIC_MERCHANT_LINE =
  /^(?:tax\s*invoice|invoice|receipt|bill|bill\s*receipt|cash\s*memo|gst\s*invoice|order(?:\s*(?:confirmation|receipt|id))?|sales?\s*receipt|duplicate|original|copy|reprint|thank\s*you|welcome|customer\s*copy|merchant\s*copy|item|items|qty|description|amount|total|date|time|tel|phone|address|gstin|pan|cashier|table|server)\b/i;

const ADDRESS_LINE =
  /\b(street|road|rd\.?|lane|nagar|sector|block|floor|shop\s*no|plot|opp\.?|near|behind|district|pin\s*code)\b/i;

const MONTH_NAME_PATTERN =
  "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";

// Removes dates and times from a line so that their numbers are never read
// as an amount ("19 October 2026 · 2:58 PM" holds no money).
function stripDatesAndTimes(line: string): string {
  return line
    .replace(/\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}\b/g, " ")
    .replace(/\b\d{4}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{1,2}\b/g, " ")
    .replace(
      new RegExp(
        `\\b\\d{1,2}\\s*(?:${MONTH_NAME_PATTERN})[a-z]*\\.?,?\\s*\\d{2,4}\\b`,
        "gi",
      ),
      " ",
    )
    .replace(
      new RegExp(
        `\\b(?:${MONTH_NAME_PATTERN})[a-z]*\\.?,?\\s*\\d{1,2}\\b,?\\s*\\d{2,4}\\b`,
        "gi",
      ),
      " ",
    )
    .replace(/\b\d{1,2}\s*:\s*\d{2}\s*(?:am|pm)?\b/gi, " ");
}

function repairDigits(token: string): string {
  if (!/[A-Za-z]/.test(token)) return token;
  const letters = (token.match(/[A-Za-z]/g) ?? []).length;
  const digits = (token.match(/\d/g) ?? []).length;
  if (digits === 0 || letters > digits) return token;
  return token
    .replace(/[Oo]/g, "0")
    .replace(/[lI]/g, "1")
    .replace(/[Ss]/g, "5");
}

export function parseAmountToken(raw: string): number | null {
  let token = raw.replace(/[\s]/g, "").replace(/^[.]+/, "");
  token = repairDigits(token);
  if (!/^\d/.test(token)) return null;

  token = token.replace(/[.,]+$/, "");
  if (token.length === 0) return null;

  const hasComma = token.includes(",");
  const hasDot = token.includes(".");
  if (hasComma && hasDot) {
    const decimalAt = Math.max(token.lastIndexOf(","), token.lastIndexOf("."));
    const integerPart = token.slice(0, decimalAt).replace(/[.,]/g, "");
    const fraction = token.slice(decimalAt + 1).replace(/[.,]/g, "");
    token = fraction ? `${integerPart}.${fraction}` : integerPart;
  } else if (hasComma || hasDot) {
    const separator = hasComma ? "," : ".";
    const parts = token.split(separator);
    const last = parts[parts.length - 1];
    if (parts.length > 2 || last.length === 3) {
      token = parts.join("");
    } else if (last.length >= 1 && last.length <= 2) {
      token = `${parts[0]}.${last}`;
    } else {
      token = parts.join("");
    }
  }

  const value = Number(token);
  if (!Number.isFinite(value) || value <= 0 || value > MAX_PARSED_AMOUNT) {
    return null;
  }
  return value;
}

type AmountCandidate = { value: number; index: number; token: string };

function findAmounts(line: string): AmountCandidate[] {
  const candidates: AmountCandidate[] = [];
  for (const match of line.matchAll(AMOUNT_TOKEN)) {
    const value = parseAmountToken(match[0]);
    if (value === null) continue;
    candidates.push({ value, index: match.index ?? 0, token: match[0] });
  }
  return candidates;
}

function labelWeight(line: string): number {
  if (STRONG_TOTAL_LABEL.test(line)) return 100;
  if (EXCLUDED_TOTAL_LABEL.test(line)) return 0;
  if (TOTAL_LABEL.test(line)) return 70;
  if (WEAK_TOTAL_LABEL.test(line)) return 60;
  return 0;
}

export function parseReceiptAmount(
  lines: string[],
): { amount: number | null; confidence: ReceiptConfidence } {
  let best: { value: number; weight: number; line: number } | null = null;
  let fallback: number | null = null;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = stripDatesAndTimes(lines[lineIndex]);
    const amounts = findAmounts(line);
    const weight = labelWeight(line);

    if (weight > 0 && amounts.length === 0) {
      const next = lines[lineIndex + 1];
      if (next === undefined) continue;
      if (TO_LABEL.test(next) || FROM_LABEL.test(next)) continue;
      const nextAmounts = findAmounts(next);
      if (nextAmounts.length !== 1 || labelWeight(next) > 0) continue;
      const better =
        best === null ||
        weight > best.weight ||
        (weight === best.weight && lineIndex > best.line);
      if (better) {
        best = { value: nextAmounts[0].value, weight, line: lineIndex };
      }
      continue;
    }

    if (amounts.length === 0) continue;

    if (weight > 0) {
      const candidate = amounts[amounts.length - 1];
      const better =
        best === null ||
        weight > best.weight ||
        (weight === best.weight && lineIndex > best.line);
      if (better) {
        best = { value: candidate.value, weight, line: lineIndex };
      }
      continue;
    }

    if (EXCLUDED_TOTAL_LABEL.test(line)) continue;

    // A number inside a party line ("To KFC Perambalur 6856") is part of a
    // name, never the amount of the receipt.
    if (TO_LABEL.test(line) || FROM_LABEL.test(line)) continue;

    for (const candidate of amounts) {
      if (candidate.value >= 1_000_000) continue;
      if (fallback === null || candidate.value > fallback) {
        fallback = candidate.value;
      }
    }
  }

  if (best !== null) {
    return {
      amount: best.value,
      confidence: best.weight >= 70 ? "high" : "low",
    };
  }

  if (fallback !== null) {
    return { amount: fallback, confidence: "low" };
  }

  return { amount: null, confidence: "low" };
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function expandYear(year: number): number {
  if (year >= 100) return year;
  return year <= 69 ? 2000 + year : 1900 + year;
}

type DateCandidate = { iso: string; confidence: ReceiptConfidence };

function dateFromMatch(
  year: number,
  month: number,
  day: number,
  labelled: boolean,
): DateCandidate | null {
  const iso = toIsoDate(expandYear(year), month, day);
  if (!iso) return null;

  const today = new Date();
  const todayIso = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}-${String(today.getUTCDate()).padStart(2, "0")}`;
  const inFuture = iso > todayIso;
  const fourDigitYear = year >= 100;

  return {
    iso,
    confidence: fourDigitYear && !inFuture && labelled ? "high" : "low",
  };
}

function matchDates(line: string, labelled: boolean): DateCandidate[] {
  const found: DateCandidate[] = [];

  for (const match of line.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const candidate = dateFromMatch(
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      labelled,
    );
    if (candidate) found.push(candidate);
  }

  for (const match of line.matchAll(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})\b/g)) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    let month: number;
    let day: number;
    if (first > 12) {
      month = second;
      day = first;
    } else if (second > 12) {
      month = first;
      day = second;
    } else {
      month = second;
      day = first;
    }
    const candidate = dateFromMatch(year, month, day, labelled);
    if (candidate) found.push(candidate);
  }

  const monthNames = Object.keys(MONTHS).join("|");
  for (const match of line.matchAll(
    new RegExp(`\\b(\\d{1,2})\\s*(${monthNames})[a-z]*\\.?\\s*,?\\s*(\\d{2,4})\\b`, "gi"),
  )) {
    const month = MONTHS[match[2].toLowerCase()];
    const candidate = dateFromMatch(
      Number(match[3]),
      month,
      Number(match[1]),
      labelled,
    );
    if (candidate) found.push(candidate);
  }

  for (const match of line.matchAll(
    new RegExp(`\\b(${monthNames})[a-z]*\\.?\\s*(\\d{1,2})\\b\\s*,?\\s*(\\d{2,4})\\b`, "gi"),
  )) {
    const month = MONTHS[match[1].toLowerCase()];
    const candidate = dateFromMatch(
      Number(match[3]),
      month,
      Number(match[2]),
      labelled,
    );
    if (candidate) found.push(candidate);
  }

  return found;
}

export function parseReceiptDate(
  lines: string[],
  options: { assumeLabelled?: boolean } = {},
): { date: string | null; confidence: ReceiptConfidence } {
  let best: DateCandidate | null = null;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    const labelled =
      options.assumeLabelled === true ||
      DATE_LABEL.test(line) ||
      lineIndex < 3;
    for (const candidate of matchDates(line, labelled)) {
      if (best === null) {
        best = candidate;
        continue;
      }
      if (candidate.confidence === "high" && best.confidence === "low") {
        best = candidate;
      }
    }
  }

  if (best === null) return { date: null, confidence: "low" };
  return { date: best.iso, confidence: best.confidence };
}

function cleanTitle(line: string): string | null {
  const trimmed = line.replace(/^[\s*#=_~.-]+/, "").replace(/[\s*#=_~.-]+$/, "");
  if (trimmed.length < 2 || trimmed.length > 60) return null;
  if (GENERIC_MERCHANT_LINE.test(trimmed)) return null;
  if ((trimmed.match(/[A-Za-z]/g) ?? []).length < 2) return null;
  if (/\d{6,}/.test(trimmed)) return null;
  if (/^\d[\d\s.,/:+-]*$/.test(trimmed)) return null;
  if (/\b(gstin|gst\s*no|pan|card\s*no|txn\s*id|ref\s*no|order\s*id|invoice\s*no)\b/i.test(trimmed)) {
    return null;
  }

  if (trimmed.includes(",")) {
    const first = trimmed.split(",")[0].trim();
    if (first.length >= 3 && (first.match(/[A-Za-z]/g) ?? []).length >= 2) {
      return first;
    }
  }

  return trimmed;
}

export function parseReceiptTitle(
  lines: string[],
): { title: string | null; confidence: ReceiptConfidence } {
  const labelled = lines.find((line) =>
    /\b(merchant|store|seller|vendor|shop|traded\s*at|sold\s*by|cashier)\b/i.test(line),
  );
  if (labelled) {
    const cleaned = cleanTitle(labelled.replace(/^[^A-Za-z0-9]*/, ""));
    if (cleaned) {
      return { title: cleaned, confidence: "high" };
    }
  }

  const head = lines.slice(0, 8);
  for (const [index, line] of head.entries()) {
    const cleaned = cleanTitle(line);
    if (!cleaned) continue;
    const weak =
      index > 1 ||
      /\d/.test(cleaned) ||
      ADDRESS_LINE.test(cleaned) ||
      cleaned.length < 3;
    return { title: cleaned, confidence: weak ? "low" : "high" };
  }

  return { title: null, confidence: "low" };
}

function matchesKeyword(text: string, keyword: string): boolean {
  if (keyword.includes(" ")) return text.includes(keyword);
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

export function suggestCategory(text: string): string | null {
  const haystack = text.toLowerCase();
  let best: { category: string; hits: number } | null = null;

  for (const entry of CATEGORY_KEYWORDS) {
    let hits = 0;
    for (const word of entry.words) {
      if (matchesKeyword(haystack, word)) hits += 1;
    }
    if (hits === 0) continue;
    if (best === null || hits > best.hits) {
      best = { category: entry.category, hits };
    }
  }

  if (best === null) return null;
  return EXPENSE_CATEGORIES.includes(best.category as (typeof EXPENSE_CATEGORIES)[number])
    ? best.category
    : null;
}

/* -------------------------------------------------------------------------- */
/* UPI payment screens                                                        */
/* -------------------------------------------------------------------------- */

const CURRENCY_MARKER = /(?:₹|\brs\.?|\binr)\s*$/i;

const RECEIPT_MARKERS =
  /\b(gstin|gst\s*no|invoice\s*(?:no|number)|bill\s*(?:no|number)|receipt\s*no|shop\s*no|student\s*(?:name|id)|usn|roll\s*no|order\s*id|consignee|supplier)\b/i;

const ID_LINE =
  /\b(upi\s*(?:txn|transaction|ref|reference)?\s*id|transaction\s*id|txn\s*id|trans\s*id|ref(?:erence)?\s*(?:no|id|number)|order\s*id|invoice\s*no|bill\s*no|receipt\s*no|gstin|gst\s*no|pan|card\s*no|account\s*(?:number|no)|a\/c|ifsc|phone|mobile|customer\s*id|masked|bank\s*ref)\b/i;

const DATE_LINE =
  /\b\d{1,2}\s*[\/.-]\s*\d{1,2}\s*[\/.-]\s*\d{2,4}\b|\b\d{4}\s*[\/.-]\s*\d{1,2}\s*[\/.-]\s*\d{1,2}\b|\b\d{1,2}\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i;

const TIME_LINE = /\b\d{1,2}\s*:\s*\d{2}\s*(?:am|pm)?\b/i;

const TO_LABEL =
  /^(?:paid\s+to|sent\s+to|transferred\s+to|credited\s+to|paying\s+to|to)\b[\s:\-–—]*(.*)$/i;

const FROM_LABEL =
  /^(?:received\s+from|paid\s+by|sent\s+by|credited\s+by|from)\b[\s:\-–—]*(.*)$/i;

const INCOMING_HEADER =
  /\b(received\s+money|money\s+received|received\s+successfully|incoming\s+payment|you\s+received|received\s+from|credit\s+received)\b/i;

const OUTGOING_HEADER =
  /\b(paid\s+successfully|payment\s+successful(?:ly)?|sent\s+successfully|money\s+sent|paid\s+to|paying)\b/i;

const UPI_APP_MARKER =
  /\b(gpay|google\s*pay|phonepe|phone\s*pe|paytm|bhim|bharatpe|amazon\s*pay|cred|axis\s*bank|phone\s*pe)\b/i;

const STANDALONE_AMOUNT_LINE =
  /^(?:₹|\brs\.?\b|\binr\b)\s*[0-9][0-9.,]*$/i;

const TABLE_LIKE_PARTY = /\b(table|tables|counter|cashier|desk|no\.?\s*\d)\b/i;

type UpiParty = {
  role: "to" | "from";
  value: string;
  line: number;
};

function cleanPartyValue(value: string): string | null {
  const trimmed = value
    .replace(/^[\s:\-–—|]+/, "")
    .replace(/[\s|·]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (trimmed.length < 2 || trimmed.length > 60) return null;
  if (/^\d+$/.test(trimmed)) return null;
  return trimmed;
}

function findUpiParties(lines: string[]): UpiParty[] {
  const parties: UpiParty[] = [];

  lines.forEach((line, index) => {
    const to = TO_LABEL.exec(line);
    if (to) {
      const value = cleanPartyValue(to[1]);
      if (value) parties.push({ role: "to", value, line: index });
    }

    const from = FROM_LABEL.exec(line);
    if (from) {
      const value = cleanPartyValue(from[1]);
      if (value) parties.push({ role: "from", value, line: index });
    }
  });

  return parties;
}

function isUpiScreen(text: string, lines: string[]): boolean {
  if (RECEIPT_MARKERS.test(text)) return false;

  const parties = findUpiParties(lines);
  if (parties.length === 0) return false;

  if (!/₹|\brs\.?\b|\binr\b/i.test(text)) return false;

  if (
    INCOMING_HEADER.test(text) ||
    OUTGOING_HEADER.test(text) ||
    UPI_APP_MARKER.test(text) ||
    /\bupi\b/i.test(text)
  ) {
    return true;
  }

  // A screen that names both sides of a payment is a transfer receipt.
  if (
    parties.some((party) => party.role === "to") &&
    parties.some((party) => party.role === "from")
  ) {
    return true;
  }

  // A screen that shows one party next to a single amount is a payment too.
  const recipient = parties.find(
    (party) => party.role === "to" && !TABLE_LIKE_PARTY.test(party.value),
  );
  if (recipient && lines.some((line) => STANDALONE_AMOUNT_LINE.test(line.trim()))) {
    return true;
  }

  return false;
}

type MoneyCandidate = {
  value: number;
  line: number;
  marked: boolean;
  labelled: boolean;
  digits: number;
};

function countDigits(token: string): number {
  return (token.replace(/[^0-9]/g, "").match(/[0-9]/g) ?? []).length;
}

function currencyMarkerBefore(line: string, index: number): boolean {
  return CURRENCY_MARKER.test(line.slice(0, index));
}

function isAttachedWord(line: string, index: number): boolean {
  const before = line[index - 1] ?? "";
  return /[A-Za-z@]/.test(before);
}

function collectUpiAmountCandidates(lines: string[]): MoneyCandidate[] {
  const candidates: MoneyCandidate[] = [];

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    if (DATE_LINE.test(line) || TIME_LINE.test(line)) continue;
    if (ID_LINE.test(line)) continue;
    if (TO_LABEL.test(line) || FROM_LABEL.test(line)) continue;

    const labelled = /\b(amount|total|paid|payment|value)\b/i.test(line);

    for (const match of line.matchAll(AMOUNT_TOKEN)) {
      const token = match[0];
      const index = match.index ?? 0;
      const value = parseAmountToken(token);
      if (value === null) continue;

      const marked = currencyMarkerBefore(line, index);
      if (!marked && isAttachedWord(line, index)) continue;

      const digits = countDigits(token);
      if (digits >= 8) continue;

      candidates.push({
        value,
        line: lineIndex,
        marked,
        labelled,
        digits,
      });
    }

    // A currency symbol on its own line, with the number on the next line.
    const onlyMarker = line.replace(/\s/g, "");
    if (!/^(?:₹|rs\.?|inr)$/i.test(onlyMarker)) continue;

    const next = lines[lineIndex + 1];
    if (next === undefined) continue;
    if (DATE_LINE.test(next) || TIME_LINE.test(next)) continue;
    const nextAmounts = findAmounts(next);
    if (nextAmounts.length !== 1) continue;
    const digits = countDigits(nextAmounts[0].token);
    if (digits >= 8) continue;

    candidates.push({
      value: nextAmounts[0].value,
      line: lineIndex + 1,
      marked: true,
      labelled: false,
      digits,
    });
  }

  return candidates;
}

function layoutLinesFor(
  layout: ReceiptLayout | null,
  lines: string[],
): Map<number, LayoutLine> {
  const matched = new Map<number, LayoutLine>();
  if (!layout) return matched;

  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  const byText = new Map<string, LayoutLine>();
  for (const layoutLine of layout.lines) {
    const key = normalize(layoutLine.text);
    if (key.length > 0 && !byText.has(key)) byText.set(key, layoutLine);
  }

  lines.forEach((line, index) => {
    const key = normalize(line);
    const exact = byText.get(key);
    if (exact) {
      matched.set(index, exact);
      return;
    }
    const fallback = layout.lines[index];
    if (fallback && !Array.from(matched.values()).includes(fallback)) {
      matched.set(index, fallback);
    }
  });

  return matched;
}

function parseUpiAmount(
  lines: string[],
  layout: ReceiptLayout | null,
): { amount: number | null; confidence: ReceiptConfidence } {
  const candidates = collectUpiAmountCandidates(lines);
  if (candidates.length === 0) return { amount: null, confidence: "low" };

  const layoutByLine = layoutLinesFor(layout, lines);
  const median = medianLineHeight(layout);
  const hasLayout = median > 0;

  const scored = candidates.map((candidate) => {
    const layoutLine = layoutByLine.get(candidate.line);
    const height = layoutLine?.height ?? 0;
    const prominence =
      hasLayout && height > 0 ? Math.min(25, Math.round(height)) : 0;
    const score =
      (candidate.marked ? 100 : 0) +
      (candidate.labelled ? 40 : 0) +
      prominence;
    return {
      ...candidate,
      score,
      y: layoutLine?.y ?? Number.POSITIVE_INFINITY,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.y !== b.y) return a.y - b.y;
    return a.line - b.line;
  });

  const best = scored[0];
  const rival = scored.find(
    (candidate) =>
      candidate.value !== best.value && candidate.score >= best.score * 0.9,
  );

  if (rival) {
    return { amount: best.value, confidence: "low" };
  }

  if (!best.marked && !best.labelled) {
    return { amount: best.value, confidence: "low" };
  }

  return { amount: best.value, confidence: "high" };
}

export function parseReceiptTime(lines: string[]): {
  time: string | null;
  confidence: ReceiptConfidence;
} {
  for (const line of lines) {
    const match = /\b(\d{1,2})\s*:\s*(\d{2})\s*(am|pm)?\b/i.exec(line);
    if (!match) continue;

    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (minutes > 59 || hours > 23) continue;

    const meridiem = match[3]?.toLowerCase();
    if (meridiem === "pm" && hours < 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;

    return {
      time: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
      confidence: "high",
    };
  }

  return { time: null, confidence: "low" };
}

function parseUpiScan(
  text: string,
  lines: string[],
  layout: ReceiptLayout | null,
): ReceiptScan {
  const parties = findUpiParties(lines);
  const recipient = parties.find((party) => party.role === "to")?.value ?? null;
  const sender = parties.find((party) => party.role === "from")?.value ?? null;

  let direction: ReceiptDirection | null = null;
  let directionConfidence: ReceiptConfidence = "low";

  if (INCOMING_HEADER.test(text)) {
    direction = "income";
    directionConfidence = "high";
  } else if (OUTGOING_HEADER.test(text)) {
    direction = "expense";
    directionConfidence = "high";
  } else if (sender && recipient) {
    direction = "income";
  } else if (recipient) {
    direction = "expense";
  } else if (sender) {
    direction = "income";
  }

  const amount = parseUpiAmount(lines, layout);
  const date = parseReceiptDate(lines, { assumeLabelled: true });
  const time = parseReceiptTime(lines);

  const titleSource =
    direction === "income" ? (sender ?? recipient) : (recipient ?? sender);

  let title: string | null = null;
  let titleConfidence: ReceiptConfidence = "low";
  if (titleSource) {
    title = titleSource;
    titleConfidence = "high";
  } else {
    const fallback = parseReceiptTitle(lines);
    title = fallback.title;
    titleConfidence = fallback.confidence;
  }

  const category =
    direction === "income" ? null : suggestCategory(text);

  return {
    title,
    amount: amount.amount,
    date: date.date,
    time: time.time,
    category,
    sender,
    recipient,
    direction,
    confidence: {
      title: titleConfidence,
      amount: amount.confidence,
      date: date.confidence,
      time: time.confidence,
      direction: directionConfidence,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Merging pages of a document                                                 */
/* -------------------------------------------------------------------------- */

// Combines the scans of the individual pages of a document. Amounts are never
// added together: the page with the strongest evidence wins and a document
// with several plausible totals is flagged for manual verification.
export function mergeReceiptScans(scans: ReceiptScan[]): ReceiptScan {
  if (scans.length === 0) {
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
    };
  }

  const firstWith = (
    pick: (scan: ReceiptScan) => string | null,
    preferHigh: (scan: ReceiptScan) => boolean,
  ): string | null => {
    const preferred = scans.find(
      (scan) => pick(scan) !== null && preferHigh(scan),
    );
    return preferred ? pick(preferred) : pick(scans.find((s) => pick(s) !== null) ?? scans[0]);
  };

  const amountScans = scans.filter((scan) => scan.amount !== null);
  const amountOwner =
    amountScans.find((scan) => scan.confidence.amount === "high") ??
    amountScans[0] ??
    null;

  const distinctAmounts = new Set(
    amountScans
      .map((scan) => scan.amount)
      .filter((value): value is number => value !== null),
  );

  const directionValues = new Set(
    scans.map((scan) => scan.direction).filter((value) => value !== null),
  );

  const directionOwner =
    scans.find((scan) => scan.direction !== null) ?? null;

  return {
    title: firstWith((scan) => scan.title, (scan) => scan.confidence.title === "high"),
    amount: amountOwner?.amount ?? null,
    date: firstWith((scan) => scan.date, (scan) => scan.confidence.date === "high"),
    time: firstWith((scan) => scan.time, (scan) => scan.confidence.time === "high"),
    category: firstWith(
      (scan) => scan.category,
      (scan) => scan.confidence.amount === "high",
    ),
    sender: firstWith((scan) => scan.sender, () => false),
    recipient: firstWith((scan) => scan.recipient, () => false),
    direction: directionValues.size === 1 ? (directionOwner?.direction ?? null) : null,
    confidence: {
      title:
        scans.find((scan) => scan.title !== null)?.confidence.title ?? "low",
      amount:
        amountOwner === null
          ? "low"
          : distinctAmounts.size > 1
            ? "low"
            : amountOwner.confidence.amount,
      date: scans.find((scan) => scan.date !== null)?.confidence.date ?? "low",
      time: scans.find((scan) => scan.time !== null)?.confidence.time ?? "low",
      direction:
        directionValues.size === 1
          ? (directionOwner?.confidence.direction ?? "low")
          : "low",
    },
  };
}

export function parseReceiptText(
  text: string,
  layout?: ReceiptLayout | null,
): ReceiptScan {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line.length > 0);

  if (isUpiScreen(text, lines)) {
    return parseUpiScan(text, lines, layout ?? null);
  }

  const title = parseReceiptTitle(lines);
  const amount = parseReceiptAmount(lines);
  const date = parseReceiptDate(lines);
  const category = suggestCategory(text);

  return {
    title: title.title,
    amount: amount.amount,
    date: date.date,
    time: null,
    category,
    sender: null,
    recipient: null,
    direction: null,
    confidence: {
      title: title.confidence,
      amount: amount.confidence,
      date: date.confidence,
      time: "low",
      direction: "low",
    },
  };
}
