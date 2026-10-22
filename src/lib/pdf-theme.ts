import { Capacitor, registerPlugin } from "@capacitor/core";
interface PdfDownloadPlugin {
  savePdf(options: {
    fileName: string;
    base64: string;
  }): Promise<void>;
}

const PdfDownload = registerPlugin<PdfDownloadPlugin>("PdfDownload");

// Shared jsPDF chrome for PocketTrack reports: brand colours, INR-safe money
// formatting, the branded header band, continuation headers, and the page
// footer. jsPDF's built-in Helvetica has no ₹ glyph, so amounts are rendered
// with an explicit INR prefix and Indian digit grouping instead.

export type Rgb = [number, number, number];

export const NAVY_950: Rgb = [4, 7, 15];
export const NAVY_800: Rgb = [11, 21, 38];
export const NAVY_700: Rgb = [16, 31, 56];
export const BRAND_300: Rgb = [94, 234, 212];
export const BRAND_400: Rgb = [45, 212, 191];
export const SLATE_400: Rgb = [148, 163, 184];
export const SLATE_500: Rgb = [100, 116, 139];
export const SLATE_700: Rgb = [51, 65, 85];
export const SLATE_100: Rgb = [241, 245, 249];
export const SLATE_200: Rgb = [226, 232, 240];
export const ROSE: Rgb = [225, 29, 72];
export const EMERALD: Rgb = [5, 150, 105];

const amountFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(value: number): string {
  return `INR ${amountFormatter.format(Math.abs(value))}`;
}

export function displayMoney(value: number): string {
  return value < 0 ? `- ${money(value)}` : money(value);
}

export function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

type DocLike = {
  splitTextToSize: (text: string, maxWidth: number) => string[];
};

export function firstLine(doc: DocLike, text: string, maxWidth: number): string {
  return doc.splitTextToSize(text, maxWidth)[0] ?? text;
}

export type BrandHeaderInput = {
  kicker: string;
  email: string | null;
  generatedAt: Date;
  formatShortDate: (iso: string) => string;
  toIsoDate: (date: Date) => string;
};

// Draws the navy band, the PocketTrack lockup, the uppercase kicker, and the
// right-hand "prepared for / generated" block. Returns the next free y (152),
// leaving room for one full-width band (like a report period strip) before it.
export function drawBrandHeader(
  doc: import("jspdf").jsPDF,
  pageWidth: number,
  input: BrandHeaderInput,
): number {
  const margin = 40;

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
  doc.text(input.kicker, margin + 40, 61);
  doc.setCharSpace(0);

  const preparedFor = truncate(input.email ?? "PocketTrack user", 34);
  const generatedLabel = `${input.formatShortDate(
    input.toIsoDate(input.generatedAt),
  )} · ${input.generatedAt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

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

  return 152;
}

// Adds the compact navy band pages 2+ receive, then the rule + footer text on
// every page. Call once, after all content is laid out.
export function drawContinuationAndFooter(
  doc: import("jspdf").jsPDF,
  options: {
    pageWidth: number;
    pageHeight: number;
    margin: number;
    continuationLabel: string;
    footerLabel: string;
  },
): void {
  const { pageWidth, pageHeight, margin, continuationLabel, footerLabel } =
    options;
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
      doc.text(firstLine(doc, continuationLabel, 260), pageWidth - margin, 27, {
        align: "right",
      });
    }

    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.75);
    doc.line(margin, pageHeight - 42, pageWidth - margin, pageHeight - 42);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_500);
    doc.text(footerLabel, margin, pageHeight - 28);
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 28, {
      align: "right",
    });
  }
}






export function downloadBlob(blob: Blob, fileName: string): void {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    void (async () => {
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        const chunkSize = 0x8000;

        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode(
            ...bytes.subarray(i, i + chunkSize),
          );
        }

        const base64 = btoa(binary);
        await PdfDownload.savePdf({ fileName, base64 });
      } catch (error) {
        console.error("Android PDF save failed:", error);
        window.alert("Could not save the PDF. Please try again.");
      }
    })();

    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}