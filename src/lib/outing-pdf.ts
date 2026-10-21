import { formatShortDate } from "@/lib/analytics";
import {
  outingFileNameSlug,
  summarizeOuting,
  type Outing,
  type OutingExpense,
} from "@/lib/outing-report";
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
import { categoryColor, toIsoDate } from "@/lib/data";

export type OutingPdfInput = {
  // Only this outing's expenses — never the user's regular transactions.
  outing: Outing;
  expenses: OutingExpense[];
  email: string | null;
  generatedAt: Date;
};

export type OutingPdf = {
  doc: import("jspdf").jsPDF;
  fileName: string;
};

export async function createOutingReportDoc(
  input: OutingPdfInput,
): Promise<OutingPdf> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const { outing, expenses, email, generatedAt } = input;
  const summary = summarizeOuting(expenses);

  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  doc.setProperties({
    title: `PocketTrack Outing Report — ${outing.title}`,
    subject: `${outing.title} (${outing.date})`,
    author: "PocketTrack",
    creator: "PocketTrack",
  });

  // ------------------------------------------------------------------ header
  const cardTop = drawBrandHeader(doc, pageWidth, {
    kicker: "OUTING EXPENSE REPORT",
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
  doc.text("OUTING", margin + 14, 94);
  doc.setCharSpace(0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  const outingLine = outing.note
    ? `${outing.title} · ${formatShortDate(outing.date)} · ${outing.note}`
    : `${outing.title} · ${formatShortDate(outing.date)}`;
  doc.text(firstLine(doc, outingLine, contentWidth - 28), margin + 14, 108);

  // ---------------------------------------------------------------- summary
  const cardGap = 12;
  const cardWidth = (contentWidth - cardGap) / 2;
  const cardHeight = 66;

  const cards: {
    label: string;
    value: string;
    note: string;
    color: Rgb;
  }[] = [
    {
      label: "TOTAL SPENT",
      value: money(summary.total),
      note: `On ${formatShortDate(outing.date)}`,
      color: ROSE,
    },
    {
      label: "EXPENSES",
      value: String(summary.count),
      note:
        summary.count === 1
          ? "1 entry in this outing"
          : `${summary.count} entries in this outing`,
      color: EMERALD,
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
  doc.text("EXPENSES", margin, tableTitleY);
  doc.setCharSpace(0);

  const titleWidth = doc.getTextWidth("EXPENSES");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_500);
  doc.text(
    `${expenses.length} ${expenses.length === 1 ? "entry" : "entries"}`,
    margin + titleWidth + 8,
    tableTitleY,
  );
  doc.text("Amounts in INR", pageWidth - margin, tableTitleY, {
    align: "right",
  });

  // ------------------------------------------------------------------ table
  // The Date column shows the actual day each expense was spent, which can
  // differ from the outing's own date (multi-day trips, late entry).
  const body =
    expenses.length > 0
      ? expenses.map((expense) => [
          expense.title,
          formatShortDate(expense.date),
          expense.category,
          `- ${money(expense.amount)}`,
        ])
      : [
          [
            {
              content: "No expenses recorded for this outing yet.",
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
    head: [["Title", "Date", "Category", "Amount"]],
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
      0: { cellWidth: "auto" },
      1: { cellWidth: 85 },
      2: { cellWidth: 110 },
      3: {
        cellWidth: 95,
        halign: "right",
        fontStyle: "bold",
        textColor: ROSE,
      },
    },
    didParseCell: (data) => {
      if (data.section !== "body" || data.column.index !== 2) return;
      data.cell.styles.cellPadding = {
        top: 7.5,
        right: 8,
        bottom: 7.5,
        left: 16,
      };
    },
    didDrawCell: (data) => {
      if (
        data.section !== "body" ||
        data.column.index !== 2 ||
        data.row.index >= expenses.length
      ) {
        return;
      }

      const expense = expenses[data.row.index];
      doc.setFillColor(...hexToRgb(categoryColor(expense.category)));
      doc.circle(
        data.cell.x + 8,
        data.cell.y + data.cell.height / 2,
        2.4,
        "F",
      );
    },
  });

  // -------------------------------------------------------- category summary
  if (summary.categories.length > 0) {
    const lastTable = doc as unknown as { lastAutoTable?: { finalY: number } };
    const summaryTitleY = (lastTable.lastAutoTable?.finalY ?? 254) + 28;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...NAVY_800);
    doc.setCharSpace(0.8);
    doc.text("BY CATEGORY", margin, summaryTitleY);
    doc.setCharSpace(0);

    const summaryWidth = money(summary.total).length * 7 + 20;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_500);
    doc.text("Total", pageWidth - margin - summaryWidth, summaryTitleY, {
      align: "right",
    });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...NAVY_800);
    doc.text(
      displayMoney(summary.total),
      pageWidth - margin,
      summaryTitleY,
      { align: "right" },
    );

    autoTable(doc, {
      startY: summaryTitleY + 10,
      margin: { top: 58, right: margin, bottom: 58, left: margin },
      head: [["Category", "Amount", "Share"]],
      body: summary.categories.map((item) => [
        item.category,
        money(item.amount),
        `${item.percent.toFixed(0)}%`,
      ]),
      theme: "plain",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: { top: 6.5, right: 8, bottom: 6.5, left: 8 },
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
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 130, halign: "right", fontStyle: "bold" },
        2: { cellWidth: 110, halign: "right" },
      },
      didParseCell: (data) => {
        if (data.section !== "body" || data.column.index !== 0) return;
        data.cell.styles.cellPadding = {
          top: 6.5,
          right: 8,
          bottom: 6.5,
          left: 16,
        };
      },
      didDrawCell: (data) => {
        if (
          data.section !== "body" ||
          data.column.index !== 0 ||
          data.row.index >= summary.categories.length
        ) {
          return;
        }

        const item = summary.categories[data.row.index];
        doc.setFillColor(...hexToRgb(item.color));
        doc.circle(
          data.cell.x + 8,
          data.cell.y + data.cell.height / 2,
          2.4,
          "F",
        );
      },
    });
  }

  // ------------------------------------- continuation headers and page footer
  drawContinuationAndFooter(doc, {
    pageWidth,
    pageHeight,
    margin,
    continuationLabel: `Outing report · ${outing.title}`,
    footerLabel: "PocketTrack · Outing expense report",
  });

  const fileName = `pockettrack-outing_${outingFileNameSlug(
    outing.title,
  )}_${outing.date}_${toIsoDate(generatedAt)}.pdf`;

  return { doc, fileName };
}

export async function generateOutingPdf(
  input: OutingPdfInput,
): Promise<string> {
  const { doc, fileName } = await createOutingReportDoc(input);
  downloadBlob(doc.output("blob"), fileName);
  return fileName;
}
