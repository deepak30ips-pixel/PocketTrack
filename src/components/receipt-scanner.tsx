"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import {
  categoriesFor,
  checkTransactionAmount,
  type TransactionType,
} from "@/lib/data";
import {
  mergeReceiptScans,
  parseReceiptText,
  type ReceiptConfidence,
  type ReceiptDirection,
  type ReceiptScan,
} from "@/lib/receipt-parse";
import { recognizeReceiptImage, type OcrProgress } from "@/lib/receipt-ocr";
import {
  extractPdfReceipt,
  isPdfFile,
  PDF_MAX_PAGES,
} from "@/lib/pdf-receipt";
import { loadBrowserPdfJs, renderPdfPageToBlob } from "@/lib/pdf-client";

export type ReceiptDraft = {
  title: string;
  amount: string;
  date: string;
  category: string;
  type: TransactionType;
  sender: string;
  recipient: string;
  time: string;
};

type Step = "pick" | "scanning" | "review" | "error";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

const dateClass = `${fieldClass} [color-scheme:dark]`;

function ConfidenceHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 ring-1 ring-amber-400/20">
      Check this
    </span>
  );
}

function formatTime(value: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;

  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${display}:${minutes} ${suffix}`;
}

export default function ReceiptScanner({
  type,
  onApply,
  onClose,
}: {
  type: TransactionType;
  onApply: (draft: ReceiptDraft) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("pick");
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState<OcrProgress>({
    label: "Reading the receipt",
    percent: 0,
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scan, setScan] = useState<ReceiptScan | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const [direction, setDirection] = useState<ReceiptDirection>(
    type === "income" ? "income" : "expense",
  );
  const [directionConfidence, setDirectionConfidence] =
    useState<ReceiptConfidence>("low");
  const [sender, setSender] = useState("");
  const [recipient, setRecipient] = useState("");
  const [time, setTime] = useState("");
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const options = categoriesFor(
    direction === "income" ? "income" : "expense",
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function reset() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStep("pick");
    setPreview(null);
    setFileName("");
    setError("");
    setScan(null);
    setNotice("");
    setTitle("");
    setAmount("");
    setDate("");
    setTime("");
    setSender("");
    setRecipient("");
    setDirection(type === "income" ? "income" : "expense");
    setDirectionConfidence("low");
    setCategory(categoriesFor(type)[0]);
  }

  function cancelScan() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPreview(null);
    setFileName("");
    setError("");
    setStep("pick");
  }

  function applyScan(result: ReceiptScan) {
    const nextDirection = result.direction ?? direction;
    const nextOptions = categoriesFor(
      nextDirection === "income" ? "income" : "expense",
    );

    setDirection(nextDirection);
    setDirectionConfidence(result.confidence.direction);
    setScan(result);
    setTitle(result.title ?? "");
    setAmount(result.amount === null ? "" : String(result.amount));
    setDate(result.date ?? "");
    setTime(result.time ?? "");
    setSender(result.sender ?? "");
    setRecipient(result.recipient ?? "");

    if (result.category && nextOptions.includes(result.category)) {
      setCategory(result.category);
    } else if (nextDirection === "income" && nextOptions.includes("Other")) {
      setCategory("Other");
    } else {
      setCategory(nextOptions[0]);
    }

    setStep("review");
  }

  async function handleImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("That file is not an image. Pick a photo of the receipt instead.");
      setStep("error");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setFileName(file.name);
    setError("");
    setNotice("");
    setStep("scanning");
    setProgress({ label: "Loading the text engine", percent: 0 });

    try {
      const result = await recognizeReceiptImage(
        file,
        setProgress,
        controller.signal,
      );
      const parsed = parseReceiptText(result.text, result.layout);

      if (parsed.title === null && parsed.amount === null) {
        setError(
          "We could not read any text from that image. Try a clearer, well lit photo of the receipt.",
        );
        setStep("error");
        return;
      }

      applyScan(parsed);
    } catch (caught) {
      if (controller.signal.aborted) {
        setStep("pick");
        return;
      }
      console.error("Receipt scan failed:", caught);
      setError(
        "We could not scan that receipt. Try a clearer photo, or add the transaction manually.",
      );
      setStep("error");
    }
  }

  async function handlePdfFile(file: File) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPreview(null);
    setFileName(file.name);
    setError("");
    setStep("scanning");
    setProgress({ label: "Opening the PDF", percent: 0 });

    try {
      const extraction = await extractPdfReceipt(file, {
        loadPdfJs: loadBrowserPdfJs,
        renderPageImage: renderPdfPageToBlob,
        recognizeImage: async (image, onProgress) => {
          const result = await recognizeReceiptImage(
            image,
            onProgress,
            controller.signal,
          );
          return result.text;
        },
        onProgress: (update) =>
          setProgress({ label: update.label, percent: update.percent }),
        signal: controller.signal,
      });

      const scans = extraction.pages.map((page) =>
        parseReceiptText(page.text, page.layout),
      );
      const merged = mergeReceiptScans(scans);

      const notes: string[] = [];
      if (extraction.truncated) {
        notes.push(
          `Only the first ${PDF_MAX_PAGES} pages of ${extraction.totalPages} were read.`,
        );
      }
      if (extraction.usedOcr) {
        notes.push(
          "Some pages had no selectable text and were read with OCR on this device.",
        );
      }
      setNotice(notes.join(" "));

      if (merged.title === null && merged.amount === null) {
        setError(
          "We could not read any text from that PDF. Try a clearer copy, or add the transaction manually.",
        );
        setStep("error");
        return;
      }

      applyScan(merged);
    } catch (caught) {
      if (controller.signal.aborted) {
        setStep("pick");
        return;
      }
      console.error("PDF scan failed:", caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "We could not read that PDF. Try a different file, or add the transaction manually.",
      );
      setStep("error");
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;

    if (isPdfFile(file)) {
      await handlePdfFile(file);
      return;
    }

    await handleImageFile(file);
  }

  function handleApply() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please add a title for this transaction.");
      return;
    }

    const amountCheck = checkTransactionAmount(amount);
    if (!amountCheck.ok) {
      setError(amountCheck.error);
      return;
    }

    if (!date) {
      setError("Please pick a date.");
      return;
    }

    onApply({
      title: trimmedTitle,
      amount: amount.trim(),
      date,
      category,
      type: direction === "income" ? "income" : "expense",
      sender: sender.trim(),
      recipient: recipient.trim(),
      time,
    });
  }

  const isIncome = direction === "income";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan a receipt"
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div className="glass animate-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
              <Icon name="camera" size={19} />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-white">Scan a receipt</h2>
              <p className="text-xs text-slate-400">
                The photo stays on this device and is never uploaded
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the receipt scanner"
            className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-slate-300 ring-1 ring-white/10 transition hover:text-white"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {step === "pick" && (
          <div className="mt-5">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => cameraInput.current?.click()}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400"
              >
                <Icon name="camera" size={17} />
                Take a photo
              </button>
              <button
                type="button"
                onClick={() => galleryInput.current?.click()}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
              >
                <Icon name="image" size={17} />
                Choose an image
              </button>
            </div>

            <button
              type="button"
              onClick={() => pdfInput.current?.click()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
            >
              <Icon name="download" size={17} />
              Choose a PDF receipt
            </button>

            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                void handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <input
              ref={galleryInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <input
              ref={pdfInput}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                void handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Works with the camera, with a photo already on your device or with
              a PDF receipt. You review everything before the transaction is
              saved.
            </p>
          </div>
        )}

        {step === "scanning" && (
          <div className="mt-5">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview, never optimised
              <img
                src={preview}
                alt="The receipt being scanned"
                className="max-h-48 w-full rounded-2xl object-contain ring-1 ring-white/10"
              />
            ) : (
              fileName && (
                <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <Icon name="download" size={17} />
                  <span className="truncate text-sm text-slate-200">
                    {fileName}
                  </span>
                </div>
              )
            )}
            <div className="mt-4 flex items-center justify-between text-sm text-slate-300">
              <span>{progress.label}</span>
              <span className="tabular-nums text-slate-400">
                {progress.percent}%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-500 transition-[width] duration-300"
                style={{ width: `${Math.max(4, progress.percent)}%` }}
              />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              The first scan downloads the text engine and takes a little longer.
              Later scans reuse the cached engine.
            </p>
            <button
              type="button"
              onClick={cancelScan}
              className="mt-4 w-full rounded-2xl bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
            >
              Cancel scan
            </button>
          </div>
        )}

        {step === "review" && (
          <div className="mt-5 flex flex-col gap-4">
            <p className="text-xs leading-relaxed text-slate-400">
              Check the details below. Fields marked{" "}
              <span className="font-semibold text-amber-200">Check this</span> were
              not read with full confidence.
            </p>

            <div>
              <span className="text-xs font-medium text-slate-400">
                Direction
                <ConfidenceHint show={directionConfidence === "low" && scan?.direction !== null} />
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setDirection("expense");
                    setCategory(
                      category && categoriesFor("expense").includes(category)
                        ? category
                        : categoriesFor("expense")[0],
                    );
                  }}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    !isIncome
                      ? "bg-rose-400/20 text-rose-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Money spent
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection("income");
                    setCategory(
                      category && categoriesFor("income").includes(category)
                        ? category
                        : categoriesFor("income").includes("Other")
                          ? "Other"
                          : categoriesFor("income")[0],
                    );
                  }}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isIncome
                      ? "bg-brand-400/20 text-brand-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Money received
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="scan-title" className="text-xs font-medium text-slate-400">
                Title
                <ConfidenceHint show={scan?.confidence.title === "low"} />
              </label>
              <input
                id="scan-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Campus coffee"
                className={`mt-1.5 ${fieldClass}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="scan-amount"
                  className="text-xs font-medium text-slate-400"
                >
                  Amount (INR)
                  <ConfidenceHint show={scan?.confidence.amount === "low"} />
                </label>
                <input
                  id="scan-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  className={`mt-1.5 ${fieldClass}`}
                />
              </div>
              <div>
                <label
                  htmlFor="scan-date"
                  className="text-xs font-medium text-slate-400"
                >
                  Date
                  <ConfidenceHint show={scan?.confidence.date === "low"} />
                </label>
                <input
                  id="scan-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className={`mt-1.5 ${dateClass}`}
                />
              </div>
            </div>

            {(sender || recipient) && (
              <div className="grid grid-cols-2 gap-4">
                {sender && (
                  <div>
                    <label
                      htmlFor="scan-sender"
                      className="text-xs font-medium text-slate-400"
                    >
                      From
                    </label>
                    <input
                      id="scan-sender"
                      type="text"
                      value={sender}
                      onChange={(event) => setSender(event.target.value)}
                      className={`mt-1.5 ${fieldClass}`}
                    />
                  </div>
                )}
                {recipient && (
                  <div>
                    <label
                      htmlFor="scan-recipient"
                      className="text-xs font-medium text-slate-400"
                    >
                      To
                    </label>
                    <input
                      id="scan-recipient"
                      type="text"
                      value={recipient}
                      onChange={(event) => setRecipient(event.target.value)}
                      className={`mt-1.5 ${fieldClass}`}
                    />
                  </div>
                )}
              </div>
            )}

            {time && (
              <p className="text-xs text-slate-500">
                Time of the payment: {formatTime(time)}
              </p>
            )}

            <div>
              <label
                htmlFor="scan-category"
                className="text-xs font-medium text-slate-400"
              >
                Category
              </label>
              <select
                id="scan-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={`mt-1.5 ${fieldClass}`}
              >
                {options.map((option) => (
                  <option key={option} value={option} className="bg-navy-800">
                    {option}
                  </option>
                ))}
              </select>
            </div>

            {notice && (
              <p className="rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm leading-relaxed text-brand-100 ring-1 ring-brand-400/20">
                {notice}
              </p>
            )}

            {error && (
              <p className="rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleApply}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400"
              >
                <Icon name="check" size={17} />
                Use these details
              </button>
              <button
                type="button"
                onClick={reset}
                className="flex items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
              >
                <Icon name="camera" size={16} />
                Scan another
              </button>
            </div>
          </div>
        )}

        {step === "error" && (
          <div className="mt-5 flex flex-col gap-4">
            <p className="rounded-2xl bg-rose-400/10 px-4 py-3 text-sm leading-relaxed text-rose-200 ring-1 ring-rose-400/20">
              {error}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={reset}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400"
              >
                <Icon name="camera" size={17} />
                Try another photo
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center justify-center rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
              >
                Enter it manually
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
