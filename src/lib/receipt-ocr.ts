"use client";

import {
  layoutFromOcrBlocks,
  type ReceiptLayout,
} from "@/lib/receipt-layout";

export type OcrProgress = {
  label: string;
  percent: number;
};

export type ReceiptOcrResult = {
  text: string;
  layout: ReceiptLayout | null;
};

type TesseractModule = typeof import("tesseract.js");

// The OCR engine is served from the app itself so receipt images never leave
// the device and no third-party service is involved.
const OCR_WORKER_PATH = "/ocr/worker.min.js";
// A folder keeps the SIMD fallback logic: tesseract picks the engine variant
// that the device actually supports.
const OCR_CORE_PATH = "/ocr";
const OCR_LANG_PATH = "/ocr/tessdata";

const STATUS_LABELS: Record<string, string> = {
  "loading tesseract core": "Loading the text engine",
  "initializing tesseract": "Preparing the text engine",
  "loading language traineddata": "Loading the language model",
  "initializing api": "Getting the engine ready",
  "recognizing text": "Reading the receipt",
};

export async function areOcrAssetsReady(): Promise<boolean> {
  try {
    const response = await fetch(OCR_WORKER_PATH, {
      method: "HEAD",
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function recognizeReceiptImage(
  image: File | Blob,
  onProgress?: (progress: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<ReceiptOcrResult> {
  if (signal?.aborted) throw new Error("Scan cancelled.");

  const assetsReady = await areOcrAssetsReady();
  if (!assetsReady) {
    throw new Error("The receipt text engine is not available.");
  }
  if (signal?.aborted) throw new Error("Scan cancelled.");

  const imported = (await import("tesseract.js")) as unknown as Partial<
    TesseractModule
  > & { default?: TesseractModule };
  const tesseract = (imported.createWorker ? imported : imported.default) as
    | TesseractModule
    | undefined;

  if (!tesseract) {
    throw new Error("The receipt text engine could not be loaded.");
  }

  const worker = await tesseract.createWorker("eng", tesseract.OEM.LSTM_ONLY, {
    workerPath: OCR_WORKER_PATH,
    corePath: OCR_CORE_PATH,
    langPath: OCR_LANG_PATH,
    workerBlobURL: false,
    cacheMethod: "write",
    logger: (message) => {
      const percent = Math.max(
        0,
        Math.min(100, Math.round((message.progress ?? 0) * 100)),
      );
      onProgress?.({
        label: STATUS_LABELS[message.status] ?? "Reading the receipt",
        percent,
      });
    },
    errorHandler: (error) => {
      console.error("Receipt OCR error:", error);
    },
  });

  let terminated = false;
  const terminate = async () => {
    if (terminated) return;
    terminated = true;
    await worker.terminate();
  };

  const onAbort = () => {
    void terminate();
  };
  signal?.addEventListener("abort", onAbort);

  if (signal?.aborted) {
    signal.removeEventListener("abort", onAbort);
    await terminate();
    throw new Error("Scan cancelled.");
  }

  try {
    const result = await worker.recognize(image, {}, { blocks: true, text: true });
    return {
      text: result.data.text ?? "",
      layout: layoutFromOcrBlocks(result.data.blocks),
    };
  } finally {
    signal?.removeEventListener("abort", onAbort);
    await terminate();
  }
}
