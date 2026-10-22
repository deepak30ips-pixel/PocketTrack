import {
  layoutFromPdfItems,
  type ReceiptLayout,
} from "@/lib/receipt-layout";

// Documents are read in the browser. Nothing is uploaded anywhere: the PDF is
// parsed by PDF.js and, when a page has no selectable text, the page is
// rendered locally and handed to the on-device OCR engine.

// A single page of a document is a few hundred kilobytes of pixels, so the
// number of pages that are read in one go is capped.
export const PDF_MAX_PAGES = 10;

// Refuse very large documents early instead of running the device out of
// memory while rendering them.
export const PDF_MAX_BYTES = 20 * 1024 * 1024;

// A page whose extracted text is shorter than this is treated as a scan.
export const PDF_MIN_TEXT_CHARS = 12;

// Rendering scale used when a page has to be read with OCR.
export const PDF_RENDER_SCALE = 2;

export const PDF_ASSET_BASE = "/pdf";

export type PdfErrorCode =
  | "empty"
  | "encrypted"
  | "corrupted"
  | "unsupported"
  | "too-large"
  | "cancelled"
  | "unknown";

export class PdfReceiptError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = "PdfReceiptError";
    this.code = code;
  }
}

export type PdfFileLike = {
  name: string;
  type: string;
  size: number;
};

export function isPdfFile(file: PdfFileLike): boolean {
  if (file.type === "application/pdf") return true;
  return file.name.toLowerCase().endsWith(".pdf");
}

export function validatePdfFile(file: PdfFileLike): {
  ok: boolean;
  code?: PdfErrorCode;
  error?: string;
} {
  if (!isPdfFile(file)) {
    return {
      ok: false,
      code: "unsupported",
      error: "That file is not a PDF. Pick a photo of the receipt or a PDF file.",
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      code: "empty",
      error: "That PDF file is empty. Pick a different file.",
    };
  }

  if (file.size > PDF_MAX_BYTES) {
    return {
      ok: false,
      code: "too-large",
      error: "That PDF is larger than 20 MB. Split it up or scan the pages you need.",
    };
  }

  return { ok: true };
}

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) {
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string") return name;
  }
  return "";
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

// Turns the low level PDF.js failures into something a person can act on.
export function classifyPdfError(error: unknown): {
  code: PdfErrorCode;
  message: string;
} {
  if (error instanceof PdfReceiptError) {
    return { code: error.code, message: error.message };
  }

  const name = errorName(error);
  const message = errorMessage(error);

  if (name === "PasswordException" || /password/i.test(message)) {
    return {
      code: "encrypted",
      message:
        "That PDF is password protected. Remove the password and try again.",
    };
  }

  if (name === "InvalidPDFException" || /invalid pdf/i.test(message)) {
    return {
      code: "corrupted",
      message:
        "We could not open that PDF. It may be damaged or it may not really be a PDF.",
    };
  }

  if (name === "ResponseException" || /response/i.test(message)) {
    return {
      code: "corrupted",
      message: "We could not read that PDF file. Try a different copy of it.",
    };
  }

  if (name === "AbortException" || name === "RenderingCancelledException") {
    return { code: "cancelled", message: "The scan was cancelled." };
  }

  if (name === "UnknownErrorException") {
    return {
      code: "corrupted",
      message:
        "We could not open that PDF. It may be damaged or it may not really be a PDF.",
    };
  }

  return {
    code: "unknown",
    message:
      "We could not read that PDF. Try a clearer file, or add the transaction manually.",
  };
}

export type PdfTextItemLike = {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
};

export type PdfPageLike = {
  getTextContent(): Promise<{ items: PdfTextItemLike[] }>;
  getViewport(parameters: { scale: number }): { width: number; height: number };
  render(parameters: Record<string, unknown>): {
    promise: Promise<void>;
    cancel?: () => void;
  };
};

export type PdfDocumentLike = {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPageLike>;
  destroy?: () => Promise<void>;
};

export type PdfJsApi = {
  getDocument(parameters: Record<string, unknown>): {
    promise: Promise<PdfDocumentLike>;
  };
  GlobalWorkerOptions?: { workerSrc: string };
  version?: string;
};

export type PdfProgress = {
  page: number;
  totalPages: number;
  label: string;
  percent: number;
};

export type PdfReceiptDeps = {
  loadPdfJs: () => Promise<PdfJsApi>;
  renderPageImage: (page: PdfPageLike, scale: number) => Promise<Blob>;
  recognizeImage: (
    image: Blob,
    onProgress?: (progress: { label: string; percent: number }) => void,
  ) => Promise<string>;
  onProgress?: (progress: PdfProgress) => void;
  signal?: AbortSignal;
};

export type PdfPageResult = {
  page: number;
  text: string;
  usedOcr: boolean;
  layout: ReceiptLayout | null;
};

export type PdfExtraction = {
  pages: PdfPageResult[];
  totalPages: number;
  truncated: boolean;
  usedOcr: boolean;
};

export function pdfDocumentOptions(): Record<string, unknown> {
  return {
    cMapUrl: `${PDF_ASSET_BASE}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${PDF_ASSET_BASE}/standard_fonts/`,
    wasmUrl: `${PDF_ASSET_BASE}/wasm/`,
    iccUrl: `${PDF_ASSET_BASE}/iccs/`,
    useSystemFonts: false,
  };
}

function countReadableChars(text: string): number {
  return (text.match(/[A-Za-z0-9]/g) ?? []).length;
}

export function pdfItemsToText(items: PdfTextItemLike[]): string {
  const lines: string[] = [];
  let current = "";
  let previousY: number | null = null;

  for (const item of items) {
    const text = item.str ?? "";
    if (text.trim().length === 0) {
      if (item.hasEOL && current.trim().length > 0) {
        lines.push(current.trim());
        current = "";
      }
      continue;
    }

    const y = item.transform?.[5] ?? null;
    const moved =
      previousY !== null && y !== null && Math.abs(y - previousY) > 2;

    if (current.length > 0 && moved) {
      lines.push(current.trim());
      current = "";
    }

    current += `${current.length > 0 ? " " : ""}${text}`;
    previousY = y;

    if (item.hasEOL) {
      lines.push(current.trim());
      current = "";
    }
  }

  if (current.trim().length > 0) lines.push(current.trim());

  return lines.join("\n");
}

export function pageNeedsOcr(text: string): boolean {
  return countReadableChars(text) < PDF_MIN_TEXT_CHARS;
}

// Reads a document page by page. Pages that carry selectable text are used
// as they are, pages that are only images are rendered and read with OCR.
export async function extractPdfReceipt(
  file: File,
  deps: PdfReceiptDeps,
): Promise<PdfExtraction> {
  const validation = validatePdfFile(file);
  if (!validation.ok) {
    throw new PdfReceiptError(
      validation.code ?? "unsupported",
      validation.error ?? "That file cannot be read.",
    );
  }

  if (deps.signal?.aborted) {
    throw new PdfReceiptError("cancelled", "The scan was cancelled.");
  }

  const pdfjs = await deps.loadPdfJs();

  let document: PdfDocumentLike;
  try {
    const buffer = await file.arrayBuffer();
    document = await pdfjs
      .getDocument({ data: new Uint8Array(buffer), ...pdfDocumentOptions() })
      .promise;
  } catch (error) {
    const classified = classifyPdfError(error);
    throw new PdfReceiptError(classified.code, classified.message);
  }

  const totalPages = document.numPages;
  const pageCount = Math.min(totalPages, PDF_MAX_PAGES);
  const pages: PdfPageResult[] = [];
  let usedOcr = false;

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      if (deps.signal?.aborted) {
        throw new PdfReceiptError("cancelled", "The scan was cancelled.");
      }

      deps.onProgress?.({
        page: pageNumber,
        totalPages,
        label: `Reading page ${pageNumber} of ${totalPages}`,
        percent: Math.round(((pageNumber - 1) / Math.max(1, pageCount)) * 100),
      });

      let page: PdfPageLike;
      try {
        page = await document.getPage(pageNumber);
      } catch (error) {
        const classified = classifyPdfError(error);
        throw new PdfReceiptError(classified.code, classified.message);
      }

      let text = "";
      let layout: ReceiptLayout | null = null;

      try {
        const content = await page.getTextContent();
        const items = content.items ?? [];
        text = pdfItemsToText(items);

        if (!pageNeedsOcr(text)) {
          const viewport = page.getViewport({ scale: 1 });
          layout = layoutFromPdfItems(items, viewport.height);
        }
      } catch (error) {
        const classified = classifyPdfError(error);
        if (classified.code === "cancelled") {
          throw new PdfReceiptError(classified.code, classified.message);
        }
      }

      if (pageNeedsOcr(text)) {
        usedOcr = true;
        deps.onProgress?.({
          page: pageNumber,
          totalPages,
          label: `Scanning page ${pageNumber} of ${totalPages}`,
          percent: Math.round(((pageNumber - 1) / Math.max(1, pageCount)) * 100),
        });

        const image = await deps.renderPageImage(page, PDF_RENDER_SCALE);
        const ocrText = await deps.recognizeImage(image, (progress) => {
          deps.onProgress?.({
            page: pageNumber,
            totalPages,
            label: progress.label,
            percent: Math.round(
              ((pageNumber - 1 + progress.percent / 100) /
                Math.max(1, pageCount)) *
                100,
            ),
          });
        });
        text = ocrText;
        layout = null;
      }

      pages.push({ page: pageNumber, text, usedOcr: layout === null, layout });
    }
  } finally {
    try {
      await document.destroy?.();
    } catch {
      // Ignored: the document is being discarded anyway.
    }
  }

  return {
    pages,
    totalPages,
    truncated: totalPages > pageCount,
    usedOcr,
  };
}
