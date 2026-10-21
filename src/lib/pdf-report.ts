import { formatShortDate, summarize } from "@/lib/analytics";
import { categoryColor, toIsoDate, type Transaction } from "@/lib/data";
import type { ReportRange } from "@/lib/export-report";

type Rgb = [number, number, number];

const NAVY_950: Rgb = [4, 7, 15];
const NAVY_800: Rgb = [11, 21, 38];
const NAVY_700: Rgb = [16, 31, 56];
const BRAND_300: Rgb = [94, 234, 212];
const BRAND_400: Rgb = [45, 212, 191];
const SLATE_400: Rgb = [148, 163, 184];
const SLATE_500: Rgb = [100, 116, 139];
const SLATE_700: Rgb = [51, 65, 85];
const SLATE_100: Rgb = [241, 245, 249];
const SLATE_200: Rgb = [226, 232, 240];
const ROSE: Rgb = [225, 29, 72];
const EMERALD: Rgb = [5, 150, 105];

// jsPDF's built-in Helvetica has no ₹ glyph, so amounts are rendered with an
// explicit INR prefix and Indian digit grouping instead.
const amountFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(value: number): string {
  return `INR ${amountFormatter.format(Math.abs(value))}`;
}

function displayMoney(value: number): string {
  return value < 0 ? `- ${money(value)}` : money(value);
}

function signedMoney(transaction: Transaction): string {
  return `${transaction.type === "income" ? "+" : "-"} ${money(transaction.amount)}`;
}

function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function firstLine(doc: {
  splitTextToSize: (text: string, maxWidth: number) => string[];
}, text: string, maxWidth: number): string {
  return doc.splitTextToSize(text, maxWidth)[0] ?? text;
}

export type PdfReportInput = {
  // Already filtered to the signed-in user's transactions for the range.
  transactions: Transaction[];
  range: ReportRange;
  email: string | null;
  generatedAt: Date;
};

export type PdfReport = {
  doc: import("jspdf").jsPDF;
  fileName: string;
};

export async function createReportDoc(input: PdfReportInput): Promise<PdfReport> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const { transactions, range, email, generatedAt } = input;
  const summary = summarize(transactions);
  const incomeCount = transactions.filter((item) => item.type === "income").length;
  const expenseCount = transactions.length - incomeCount;

  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  doc.setProperties({
    title: "PocketTrack Financial Report",
    subject: `${range.label} (${range.detail})`,
    author: "PocketTrack",
    creator: "PocketTrack",
  });

  // ------------------------------------------------------------------ header
  doc.setFillColor(...NAVY_800);
  doc.rect(0, 0, pageWidth, 132, "F");
  doc.setFillColor(...BRAND_400);
  doc.rect(0, 0, pageWidth, 4, "F");

  doc.setFillColor(...BRAND_400);
  doc.roundedRect(margin, 30, 28, 28, 8, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NAVY_950);
  doc.text("P", margin + 14, 49, { align: "center" });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(19);
  doc.text("PocketTrack", margin + 40, 47);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_400);
  doc.setCharSpace(0.9);
  doc.text("FINANCIAL REPORT", margin + 40, 61);
  doc.setCharSpace(0);

  const preparedFor = truncate(email ?? "PocketTrack user", 34);
  const generatedLabel = `${formatShortDate(toIsoDate(generatedAt))} · ${generatedAt.toLocaleTimeString(
    "en-IN",
    { hour: "2-digit", minute: "2-digit" },
  )}`;

  doc.setFontSize(7.5);
  doc.setTextColor(...SLATE_400);
  doc.text("PREPARED FOR", pageWidth - margin, 34, { align: "right" });
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(preparedFor, pageWidth - margin, 47, { align: "right" });
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_400);
  doc.text(`Generated ${generatedLabel}`, pageWidth - margin, 61, {
    align: "right",
  });

  doc.setFillColor(...NAVY_700);
  doc.roundedRect(margin, 80, contentWidth, 36, 8, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND_300);
  doc.setCharSpace(0.7);
  doc.text("REPORT PERIOD", margin + 14, 94);
  doc.setCharSpace(0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text(
    firstLine(doc, `${range.label} · ${range.detail}`, contentWidth - 28),
    margin + 14,
    108,
  );

  // ---------------------------------------------------------------- summary
  const cardGap = 12;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardTop = 152;
  const cardHeight = 66;

  const cards: {
    label: string;
    value: string;
    note: string;
    color: Rgb;
  }[] = [
    {
      label: "TOTAL INCOME",
      value: money(summary.income),
      note: `${incomeCount} credit ${incomeCount === 1 ? "entry" : "entries"}`,
      color: EMERALD,
    },
    {
      label: "TOTAL EXPENSES",
      value: money(summary.expenses),
      note: `${expenseCount} debit ${expenseCount === 1 ? "entry" : "entries"}`,
      color: ROSE,
    },
    {
      label: "NET BALANCE",
      value: displayMoney(summary.net),
      note: summary.net >= 0 ? "Surplus for the period" : "Deficit for the period",
      color: summary.net >= 0 ? EMERALD : ROSE,
    },
  ];

  cards.forEach((card, index) => {
    const x = margin + index * (cardWidth + cardGap);

    doc.setFillColor(...SLATE_100);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, cardTop, cardWidth, cardHeight, 9, 9, "FD");

    doc.setFillColor(...card.color);
    doc.roundedRect(x, cardTop, 3.5, cardHeight, 2, 2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.setCharSpace(0.6);
    doc.text(card.label, x + 15, cardTop + 20);
    doc.setCharSpace(0);

    doc.setFontSize(14);
    doc.setTextColor(...card.color);
    doc.text(card.value, x + 15, cardTop + 41);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.text(card.note, x + 15, cardTop + 55);
  });

  // ------------------------------------------------------------- table title
  const tableTitleY = 244;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...NAVY_800);
  doc.setCharSpace(0.8);
  doc.text("TRANSACTIONS", margin, tableTitleY);
  doc.setCharSpace(0);

  const titleWidth = doc.getTextWidth("TRANSACTIONS");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_500);
  doc.text(
    `${transactions.length} ${transactions.length === 1 ? "entry" : "entries"}`,
    margin + titleWidth + 8,
    tableTitleY,
  );
  doc.text("Amounts in INR", pageWidth - margin, tableTitleY, {
    align: "right",
  });

  // ------------------------------------------------------------------ table
  const signedAmounts = transactions.map((transaction) =>
    transaction.type === "income" ? transaction.amount : -transaction.amount,
  );

  const body =
    transactions.length > 0
      ? transactions.map((transaction) => [
          formatShortDate(transaction.date),
          transaction.title,
          transaction.category,
          signedMoney(transaction),
        ])
      : [
          [
            {
              content: "No transactions in the selected date range.",
              colSpan: 4,
              styles: {
                halign: "center" as const,
                textColor: SLATE_500,
                fontStyle: "italic" as const,
              },
            },
          ],
        ];

  autoTable(doc, {
    startY: 254,
    margin: { top: 58, right: margin, bottom: 58, left: margin },
    head: [["Date", "Title", "Category", "Amount"]],
    body,
    theme: "plain",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: { top: 7.5, right: 8, bottom: 7.5, left: 8 },
      textColor: SLATE_700,
      lineColor: SLATE_200,
      lineWidth: { bottom: 0.6 },
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: NAVY_800,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: { top: 8, right: 8, bottom: 8, left: 8 },
      lineWidth: 0,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 82 },
      1: { cellWidth: "auto" },
      2: { cellWidth: 108 },
      3: {
        cellWidth: 96,
        halign: "right",
        fontStyle: "bold",
      },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;

      if (data.column.index === 2) {
        data.cell.styles.cellPadding = {
          top: 7.5,
          right: 8,
          bottom: 7.5,
          left: 16,
        };
      }

      if (data.column.index === 3 && data.row.index < signedAmounts.length) {
        data.cell.styles.textColor =
          signedAmounts[data.row.index] < 0 ? ROSE : EMERALD;
      }
    },
    didDrawCell: (data) => {
      if (
        data.section !== "body" ||
        data.column.index !== 2 ||
        data.row.index >= transactions.length
      ) {
        return;
      }

      const transaction = transactions[data.row.index];
      doc.setFillColor(...hexToRgb(categoryColor(transaction.category)));
      doc.circle(
        data.cell.x + 8,
        data.cell.y + data.cell.height / 2,
        2.4,
        "F",
      );
    },
  });

  // ------------------------------------- continuation headers and page footer
  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);

    if (page > 1) {
      doc.setFillColor(...NAVY_800);
      doc.rect(0, 0, pageWidth, 44, "F");
      doc.setFillColor(...BRAND_400);
      doc.rect(0, 0, pageWidth, 3, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(255, 255, 255);
      doc.text("PocketTrack", margin, 27);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_400);
      doc.text(
        firstLine(doc, `Financial report · ${range.detail}`, 260),
        pageWidth - margin,
        27,
        { align: "right" },
      );
    }

    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.75);
    doc.line(margin, pageHeight - 42, pageWidth - margin, pageHeight - 42);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_500);
    doc.text("PocketTrack · Personal finance report", margin, pageHeight - 28);
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 28, {
      align: "right",
    });
  }

  const period = range.range
    ? `${range.range.start}_to_${range.range.end}`
    : "all-time";
  const fileName = `pockettrack-report_${period}_${toIsoDate(
    generatedAt,
  )}.pdf`;

  return { doc, fileName };
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Keep the object URL alive briefly for WebViews that start the download
  // asynchronously (Android), then release it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function generateTransactionsPdf(
  input: PdfReportInput,
): Promise<string> {
  const { doc, fileName } = await createReportDoc(input);
  downloadBlob(doc.output("blob"), fileName);
  return fileName;
}
