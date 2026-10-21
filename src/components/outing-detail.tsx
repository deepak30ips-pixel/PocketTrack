"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import {
  categoryIcon,
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatDateLabel,
} from "@/lib/data";
import { generateOutingPdf } from "@/lib/outing-pdf";
import {
  expensesForOuting,
  summarizeOuting,
  validateOutingExpenseInput,
  type Outing,
  type OutingExpense,
} from "@/lib/outing-report";
import { useOutings } from "@/lib/outings-store";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

const noteClass =
  "w-full rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

function ExpenseRow({ expense }: { expense: OutingExpense }) {
  const { deleteExpense } = useOutings();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setPending(true);
    setError("");
    try {
      await deleteExpense(expense.id);
      setConfirming(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not delete the expense. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="rounded-2xl">
      <div className="flex items-center gap-4 px-2 py-3 transition hover:bg-white/5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-brand-300 ring-1 ring-white/10">
          <Icon name={categoryIcon(expense.category)} size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">
            {expense.title}
          </p>
          <p className="truncate text-xs text-slate-400">
            {formatDateLabel(expense.date)} · {expense.category}
            {expense.note ? ` · ${expense.note}` : ""}
          </p>
        </div>

        <span className="shrink-0 text-sm font-semibold text-rose-300">
          -{formatCurrency(expense.amount)}
        </span>

        {confirming ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={pending}
              onClick={handleDelete}
              className="rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setConfirming(false);
                setError("");
              }}
              className="rounded-lg px-2 py-1.5 text-xs text-slate-400 transition hover:text-white disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConfirming(true);
              setError("");
            }}
            aria-label={`Delete ${expense.title}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Icon name="trash" size={17} />
          </button>
        )}
      </div>

      {error && (
        <p className="mx-2 mb-2 rounded-xl bg-rose-400/10 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </p>
      )}
    </li>
  );
}

function AddExpenseForm({
  outingId,
  defaultDate,
}: {
  outingId: string;
  // Prefills the date picker with the outing's own day; the user may record
  // the actual spend day instead (multi-day trips, late entry).
  defaultDate: string;
}) {
  const { addExpense } = useOutings();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const check = validateOutingExpenseInput(
      title,
      amount,
      category,
      note,
      date,
    );
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setPending(true);
    setError("");
    try {
      await addExpense(outingId, check.expense);
      setTitle("");
      setAmount("");
      setNote("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the expense. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
      <p className="text-[11px] uppercase tracking-wide text-slate-400">
        Add an expense
      </p>

      <div className="mt-3 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="expense-title"
              className="text-xs font-medium text-slate-400"
            >
              Title
            </label>
            <input
              id="expense-title"
              type="text"
              value={title}
              maxLength={200}
              onChange={(event) => {
                setTitle(event.target.value);
                setError("");
              }}
              placeholder="e.g. Auto fare"
              className={`mt-1.5 ${fieldClass}`}
            />
          </div>
          <div>
            <label
              htmlFor="expense-amount"
              className="text-xs font-medium text-slate-400"
            >
              Amount (INR)
            </label>
            <input
              id="expense-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setError("");
              }}
              placeholder="0.00"
              className={`mt-1.5 ${fieldClass}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="expense-category"
              className="text-xs font-medium text-slate-400"
            >
              Category
            </label>
            <select
              id="expense-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={`mt-1.5 ${fieldClass}`}
            >
              {EXPENSE_CATEGORIES.map((option) => (
                <option key={option} value={option} className="bg-navy-800">
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="expense-date"
              className="text-xs font-medium text-slate-400"
            >
              Date spent
            </label>
            <input
              id="expense-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setError("");
              }}
              className={`mt-1.5 ${fieldClass} [color-scheme:dark]`}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="expense-note"
            className="text-xs font-medium text-slate-400"
          >
            Note <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="expense-note"
            type="text"
            value={note}
            maxLength={200}
            onChange={(event) => {
              setNote(event.target.value);
              setError("");
            }}
            placeholder="e.g. Split 3 ways"
            className={`mt-1.5 ${noteClass}`}
          />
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
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon name="plus" size={17} />
        {pending ? "Adding…" : "Add expense"}
      </button>
    </form>
  );
}

export default function OutingDetail({
  outing,
  email,
}: {
  outing: Outing | null;
  email: string | null;
}) {
  const { expenses, ready } = useOutings();
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [exportError, setExportError] = useState("");

  const outingExpenses = useMemo(
    () => (outing ? expensesForOuting(expenses, outing.id) : []),
    [expenses, outing],
  );
  const summary = useMemo(() => summarizeOuting(outingExpenses), [outingExpenses]);

  async function handleExport() {
    if (!outing || outingExpenses.length === 0) return;

    setExporting(true);
    setExportError("");
    setExported(false);
    try {
      await generateOutingPdf({
        outing,
        expenses: outingExpenses,
        email,
        generatedAt: new Date(),
      });
      setExported(true);
    } catch (caught) {
      setExportError(
        caught instanceof Error
          ? caught.message
          : "Could not create the PDF report. Please try again.",
      );
    } finally {
      setExporting(false);
    }
  }

  if (!ready) {
    return (
      <section
        className="glass animate-fade-up rounded-3xl p-6"
        style={{ animationDelay: "180ms" }}
      >
        <div className="h-10 w-48 animate-pulse rounded-2xl bg-white/5" />
        <div className="mt-5 h-16 animate-pulse rounded-2xl bg-white/5" />
        <div className="mt-5 h-56 animate-pulse rounded-2xl bg-white/5" />
      </section>
    );
  }

  if (!outing) {
    return (
      <section
        className="glass animate-fade-up rounded-3xl p-6"
        style={{ animationDelay: "180ms" }}
      >
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
            <Icon name="bag" size={22} />
          </span>
          <p className="text-sm font-medium text-white">No outing selected</p>
          <p className="max-w-xs text-xs text-slate-400">
            Create an outing or pick one from the list to record its expenses
            and download its report.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      className="glass animate-fade-up rounded-3xl p-6"
      style={{ animationDelay: "180ms" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
            <Icon name="bag" size={19} />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{outing.title}</h2>
            <p className="text-xs text-slate-400">
              {formatDateLabel(outing.date)}
              {outing.note ? ` · ${outing.note}` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || outingExpenses.length === 0}
          aria-busy={exporting}
          title={
            outingExpenses.length === 0
              ? "Add an expense before exporting"
              : undefined
          }
          className="flex items-center gap-2 rounded-2xl bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="download" size={16} />
          {exporting ? "Preparing PDF…" : "Export PDF"}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
          <p className="text-[10px] uppercase tracking-wide text-slate-400">
            Total spent
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-rose-300 sm:text-sm">
            {formatCurrency(summary.total)}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
          <p className="text-[10px] uppercase tracking-wide text-slate-400">
            Expenses
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-white sm:text-sm">
            {summary.count}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
          <p className="text-[10px] uppercase tracking-wide text-slate-400">
            Categories
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-white sm:text-sm">
            {summary.categories.length}
          </p>
        </div>
      </div>

      {summary.categories.length > 0 && (
        <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">
            By category
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {summary.categories.map((item) => (
              <li key={item.category} className="flex items-center gap-3">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm text-slate-200">
                  {item.category}
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  {item.percent.toFixed(0)}%
                </span>
                <span className="shrink-0 text-sm font-semibold text-white">
                  {formatCurrency(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <AddExpenseForm
        key={outing.id}
        outingId={outing.id}
        defaultDate={outing.date}
      />

      {exportError && (
        <p className="mt-4 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {exportError}
        </p>
      )}

      {exported && !exportError && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm text-brand-200 ring-1 ring-brand-400/20">
          <Icon name="trendUp" size={15} />
          PDF report downloaded
        </p>
      )}

      <ul className="mt-5 flex flex-col gap-1">
        {outingExpenses.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No expenses yet. Add the first one above.
          </li>
        ) : (
          outingExpenses.map((expense) => (
            <ExpenseRow key={expense.id} expense={expense} />
          ))
        )}
      </ul>
    </section>
  );
}
