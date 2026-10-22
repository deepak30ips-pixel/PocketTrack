import assert from "node:assert/strict";
import { test } from "node:test";

import {
  classifyPdfError,
  extractPdfReceipt,
  isPdfFile,
  pageNeedsOcr,
  PDF_MAX_PAGES,
  pdfItemsToText,
  PdfReceiptError,
  validatePdfFile,
} from "../src/lib/pdf-receipt.ts";
import { parseReceiptText } from "../src/lib/receipt-parse.ts";
import {
  buildPdf,
  imagePage,
  pdfFile,
  plainFile,
  solidImageBuffer,
  textPage,
} from "./helpers/pdf-fixtures.mjs";

const receiptText = `STARBUCKS COFFEE
Andheri West, Mumbai
TOTAL 686.70
Date: 12/03/2025`;

let pdfjsPromise = null;
function loadNodePdfJs() {
  if (pdfjsPromise === null) {
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs");
  }
  return pdfjsPromise;
}

function baseDeps(overrides = {}) {
  return {
    loadPdfJs: loadNodePdfJs,
    renderPageImage: async () => new Blob(["image"], { type: "image/png" }),
    recognizeImage: async () => "",
    ...overrides,
  };
}

test("recognises a pdf file", () => {
  assert.equal(isPdfFile({ name: "receipt.pdf", type: "", size: 10 }), true);
  assert.equal(
    isPdfFile({ name: "receipt", type: "application/pdf", size: 10 }),
    true,
  );
  assert.equal(isPdfFile({ name: "notes.txt", type: "text/plain", size: 10 }), false);
});

test("refuses files that are not a usable pdf", () => {
  const unsupported = validatePdfFile(
    plainFile("hello", "notes.txt", "text/plain"),
  );
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.code, "unsupported");

  const empty = validatePdfFile(pdfFile(Buffer.alloc(0)));
  assert.equal(empty.ok, false);
  assert.equal(empty.code, "empty");

  const tooLarge = validatePdfFile({
    name: "big.pdf",
    type: "application/pdf",
    size: 21 * 1024 * 1024,
  });
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.code, "too-large");

  const fine = validatePdfFile(pdfFile(Buffer.from("%PDF-1.7")));
  assert.equal(fine.ok, true);
});

test("turns pdf failures into a message a person can act on", () => {
  const encrypted = classifyPdfError({
    name: "PasswordException",
    message: "No password given",
  });
  assert.equal(encrypted.code, "encrypted");

  const corrupted = classifyPdfError({
    name: "InvalidPDFException",
    message: "Invalid PDF structure",
  });
  assert.equal(corrupted.code, "corrupted");

  const cancelled = classifyPdfError({ name: "AbortException", message: "" });
  assert.equal(cancelled.code, "cancelled");

  const unknown = classifyPdfError(new Error("something odd"));
  assert.equal(unknown.code, "unknown");
  assert.equal(unknown.message.length > 0, true);
});

test("groups pdf text items into lines", () => {
  const items = [
    { str: "STARBUCKS", transform: [14, 0, 0, 14, 40, 780], width: 90, height: 14 },
    { str: "COFFEE", transform: [14, 0, 0, 14, 130, 780], width: 60, height: 14 },
    { str: "TOTAL 686.70", transform: [14, 0, 0, 14, 40, 760], width: 100, height: 14 },
  ];

  assert.equal(
    pdfItemsToText(items),
    "STARBUCKS COFFEE\nTOTAL 686.70",
  );
});

test("knows when a page has to be read with ocr", () => {
  assert.equal(pageNeedsOcr(""), true);
  assert.equal(pageNeedsOcr("a"), true);
  assert.equal(pageNeedsOcr("STARBUCKS COFFEE"), false);
});

test("reads the text of a pdf receipt", async () => {
  const file = pdfFile(buildPdf({ pages: [textPage(receiptText)] }));

  const result = await extractPdfReceipt(file, baseDeps());

  assert.equal(result.pages.length, 1);
  assert.equal(result.totalPages, 1);
  assert.equal(result.truncated, false);
  assert.equal(result.usedOcr, false);
  assert.match(result.pages[0].text, /STARBUCKS COFFEE/);
  assert.match(result.pages[0].text, /TOTAL 686\.70/);
  assert.notEqual(result.pages[0].layout, null);

  const scan = parseReceiptText(result.pages[0].text, result.pages[0].layout);
  assert.equal(scan.amount, 686.7);
  assert.equal(scan.title, "STARBUCKS COFFEE");
  assert.equal(scan.date, "2025-03-12");
});

test("reads a scanned pdf page with ocr", async () => {
  const file = pdfFile(
    buildPdf({
      pages: [
        imagePage(120, 40, solidImageBuffer(120, 40)),
      ],
    }),
  );

  let rendered = 0;
  let recognised = 0;

  const result = await extractPdfReceipt(
    file,
    baseDeps({
      renderPageImage: async () => {
        rendered += 1;
        return new Blob(["image"], { type: "image/png" });
      },
      recognizeImage: async () => {
        recognised += 1;
        return "STARBUCKS COFFEE\nTOTAL 686.70\n12/03/2025";
      },
    }),
  );

  assert.equal(rendered, 1);
  assert.equal(recognised, 1);
  assert.equal(result.usedOcr, true);
  assert.equal(result.pages[0].usedOcr, true);
  assert.match(result.pages[0].text, /TOTAL 686\.70/);
});

test("reads every page of a document", async () => {
  const file = pdfFile(
    buildPdf({
      pages: [
        textPage("VELAMMAL ENGINEERING COLLEGE\nTotal Amount 9,950.00"),
        textPage("Fee receipt page 2\nDate: 10/10/2026"),
      ],
    }),
  );

  const progress = [];
  const result = await extractPdfReceipt(
    file,
    baseDeps({ onProgress: (event) => progress.push(event) }),
  );

  assert.equal(result.pages.length, 2);
  assert.equal(result.totalPages, 2);
  assert.equal(progress.length >= 2, true);
  assert.match(progress[0].label, /Reading page 1 of 2/);
});

test("stops at ten pages and says so", async () => {
  const pages = Array.from({ length: 12 }, (_, index) =>
    textPage(`Receipt page ${index + 1} total 10.00`),
  );
  const file = pdfFile(buildPdf({ pages }));

  const result = await extractPdfReceipt(file, baseDeps());

  assert.equal(result.pages.length, PDF_MAX_PAGES);
  assert.equal(result.totalPages, 12);
  assert.equal(result.truncated, true);
});

test("reports a pdf that cannot be opened", async () => {
  const broken = pdfFile(Buffer.from("this is not a pdf at all"));

  await assert.rejects(
    () => extractPdfReceipt(broken, baseDeps()),
    (error) => {
      assert.ok(error instanceof PdfReceiptError);
      assert.equal(error.code, "corrupted");
      return true;
    },
  );
});

test("refuses a file that is not a pdf", async () => {
  await assert.rejects(
    () => extractPdfReceipt(plainFile("hello", "notes.txt"), baseDeps()),
    (error) => {
      assert.equal(error.code, "unsupported");
      return true;
    },
  );
});

test("stops when the scan is cancelled", async () => {
  const controller = new AbortController();
  controller.abort();

  const file = pdfFile(buildPdf({ pages: [textPage(receiptText)] }));

  await assert.rejects(
    () => extractPdfReceipt(file, baseDeps({ signal: controller.signal })),
    (error) => {
      assert.equal(error.code, "cancelled");
      return true;
    },
  );
});
