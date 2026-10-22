"use client";

import type { PdfJsApi, PdfPageLike } from "@/lib/pdf-receipt";

// PDF.js and its worker are served from the app itself, so documents are
// never sent to a third party and the strict content security policy of the
// site keeps working.
const PDF_WORKER_PATH = "/pdf/pdf.worker.min.mjs";

export async function loadBrowserPdfJs(): Promise<PdfJsApi> {
  const pdfjs = (await import("pdfjs-dist")) as unknown as PdfJsApi;

  if (pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_PATH;
  }

  return pdfjs;
}

export async function renderPdfPageToBlob(
  page: PdfPageLike,
  scale: number,
): Promise<Blob> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This device cannot render PDF pages.");
  }

  // White background, otherwise transparent areas turn black once the page is
  // read by the OCR engine.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvas, canvasContext: context, viewport }).promise;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }
      reject(new Error("This device cannot render PDF pages."));
    }, "image/png");
  });
}
