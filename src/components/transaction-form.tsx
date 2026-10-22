"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import ReceiptScanner, { type ReceiptDraft } from "@/components/receipt-scanner";
import { categoriesFor, checkTransactionAmount, type TransactionType } from "@/lib/data";
import { useTransactions, type NewTransaction } from "@/lib/transactions-store";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function FormSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`glass animate-fade-up rounded-3xl p-6 ${className}`}>
      <div className="h-10 w-44 animate-pulse rounded-2xl bg-white/5" />
      <div className="mt-5 h-12 animate-pulse rounded-2xl bg-white/5" />
      <div className="mt-5 space-y-4">
        <div className="h-[68px] animate-pulse rounded-2xl bg-white/5" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-[68px] animate-pulse rounded-2xl bg-white/5" />
          <div className="h-[68px] animate-pulse rounded-2xl bg-white/5" />
        </div>
        <div className="h-[68px] animate-pulse rounded-2xl bg-white/5" />
        <div className="h-12 animate-pulse rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}

function FormFields({
  className = "",
  onAdd,
}: {
  className?: string;
  onAdd: (input: NewTransaction) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(categoriesFor("expense")[0]);
  const [date, setDate] = useState(() => todayIso());
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const options = categoriesFor(type);
  const activeCategory = options.includes(category) ? category : options[0];

  function applyReceiptDraft(draft: ReceiptDraft) {
    setTitle(draft.title);
    setAmount(draft.amount);
    setDate(draft.date);
    setType(draft.type);
    setCategory(draft.category);
    setError("");
    setScannerOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const amountCheck = checkTransactionAmount(amount);

    if (!trimmedTitle) {
      setError("Please enter a title.");
      return;
    }
    if (!amountCheck.ok) {
      setError(amountCheck.error);
      return;
    }
    if (!date) {
      setError("Please pick a date.");
      return;
    }

    setPending(true);
    try {
      await onAdd({
        title: trimmedTitle,
        amount: amountCheck.amount,
        type,
        category: activeCategory,
        date,
      });

      setTitle("");
      setAmount("");
      setError("");
      setDate(todayIso());
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the transaction. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  const form = (
    <form
      onSubmit={handleSubmit}
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
          <Icon name="plus" size={19} />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-white">Add transaction</h2>
          <p className="text-xs text-slate-400">Record income or an expense</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setScannerOpen(true)}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
      >
        <Icon name="camera" size={16} />
        Scan a receipt
      </button>

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
        <button
          type="button"
          onClick={() => setType("expense")}
          className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
            type === "expense"
              ? "bg-rose-400/20 text-rose-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Expense
        </button>
        <button
          type="button"
          onClick={() => setType("income")}
          className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
            type === "income"
              ? "bg-brand-400/20 text-brand-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Income
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-4">
        <div>
          <label
            htmlFor="txn-title"
            className="text-xs font-medium text-slate-400"
          >
            Title
          </label>
          <input
            id="txn-title"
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
              htmlFor="txn-amount"
              className="text-xs font-medium text-slate-400"
            >
              Amount (INR)
            </label>
            <input
              id="txn-amount"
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
              htmlFor="txn-date"
              className="text-xs font-medium text-slate-400"
            >
              Date
            </label>
            <input
              id="txn-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={`mt-1.5 ${fieldClass}`}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="txn-category"
            className="text-xs font-medium text-slate-400"
          >
            Category
          </label>
          <select
            id="txn-category"
            value={activeCategory}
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
      </div>

      {error && (
        <p className="mt-4 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon name="plus" size={17} />
        {pending ? "Saving…" : `Add ${type === "income" ? "income" : "expense"}`}
      </button>
    </form>
  );

  return (
    <>
      {form}
      {scannerOpen && (
        <ReceiptScanner
          type={type}
          onApply={applyReceiptDraft}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  );
}

export default function TransactionForm({ className = "" }: { className?: string }) {
  const { ready, addTransaction } = useTransactions();

  if (!ready) {
    return <FormSkeleton className={className} />;
  }

  return <FormFields className={className} onAdd={addTransaction} />;
}
