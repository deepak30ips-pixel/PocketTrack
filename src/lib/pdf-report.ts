import { formatShortDate, summarize } from "@/lib/analytics";
import { categoryColor, toIsoDate, type Transaction } from "@/lib/data";
import type { ReportRange } from "@/lib/export-report";
import {
  BRAND_300,
  EMERALD,
  NAVY_700,
  NAVY_800,
  ROSE,
  SLATE_100,
  SLATE_200,
  SLATE_500,
  SLATE_700,
  displayMoney,
  downloadBlob,
  drawBrandHeader,
  drawContinuationAndFooter,
  firstLine,
  hexToRgb,
  money,
  type Rgb,
} from "@/lib/pdf-theme";

function signedMoney(transaction: Transaction): string {
  return `${transaction.type === "income" ? "+" : "-"} ${money(transaction.amount)}`;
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
  const cardTop = drawBrandHeader(doc, pageWidth, {
    kicker: "FINANCIAL REPORT",
    email,
    generatedAt,
    formatShortDate,
    toIsoDate,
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
  drawContinuationAndFooter(doc, {
    pageWidth,
    pageHeight,
    margin,
    continuationLabel: `Financial report · ${range.detail}`,
    footerLabel: "PocketTrack · Personal finance report",
  });

  const period = range.range
    ? `${range.range.start}_to_${range.range.end}`
    : "all-time";
  const fileName = `pockettrack-report_${period}_${toIsoDate(
    generatedAt,
  )}.pdf`;

  return { doc, fileName };
}

export async function generateTransactionsPdf(
  input: PdfReportInput,
): Promise<string> {
  const { doc, fileName } = await createReportDoc(input);
  downloadBlob(doc.output("blob"), fileName);
  return fileName;
}
