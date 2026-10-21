"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { formatDateLabel, formatCurrency } from "@/lib/data";
import {
  expensesForOuting,
  outingTotal,
  type Outing,
} from "@/lib/outing-report";
import { useOutings } from "@/lib/outings-store";

function SkeletonRows() {
  return (
    <ul className="flex flex-col gap-2">
      {[0, 1, 2].map((row) => (
        <li
          key={row}
          className="flex animate-pulse items-center gap-4 rounded-2xl px-3 py-4"
        >
          <span className="h-11 w-11 shrink-0 rounded-2xl bg-white/5" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded-full bg-white/5" />
            <div className="h-3 w-1/4 rounded-full bg-white/5" />
          </div>
          <div className="h-3 w-16 rounded-full bg-white/5" />
        </li>
      ))}
    </ul>
  );
}

function OutingRow({
  outing,
  selected,
  onSelect,
}: {
  outing: Outing;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { expenses, deleteOuting } = useOutings();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const outingExpenses = expensesForOuting(expenses, outing.id);
  const total = outingTotal(outingExpenses);

  async function handleDelete() {
    setPending(true);
    setError("");
    try {
      await deleteOuting(outing.id);
      setConfirming(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not delete the outing. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="rounded-2xl">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(outing.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(outing.id);
          }
        }}
        className={`flex cursor-pointer items-center gap-4 px-3 py-3 transition hover:bg-white/5 ${
          selected ? "bg-white/10 ring-1 ring-brand-400/30" : ""
        }`}
      >
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ${
            selected
              ? "bg-brand-400/15 text-brand-300 ring-brand-400/30"
              : "bg-white/5 text-brand-300 ring-white/10"
          }`}
        >
          <Icon name="bag" size={19} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">
            {outing.title}
          </p>
          <p className="truncate text-xs text-slate-400">
            {formatDateLabel(outing.date)} · {outingExpenses.length}{" "}
            {outingExpenses.length === 1 ? "expense" : "expenses"}
            {outing.note ? ` · ${outing.note}` : ""}
          </p>
        </div>

        <span className="shrink-0 text-sm font-semibold text-slate-100">
          {formatCurrency(total)}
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
            onClick={(event) => {
              event.stopPropagation();
              setConfirming(true);
              setError("");
            }}
            aria-label={`Delete ${outing.title}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Icon name="trash" size={17} />
          </button>
        )}
      </div>

      {error && (
        <p className="mx-3 mb-2 rounded-xl bg-rose-400/10 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </p>
      )}
    </li>
  );
}

export default function OutingList({
  outings,
  selectedId,
  onSelect,
  emptyMessage,
}: {
  outings: Outing[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyMessage: string;
}) {
  const { ready } = useOutings();

  return (
    <section
      className="glass animate-fade-up rounded-3xl p-6"
      style={{ animationDelay: "120ms" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Outings</h2>
        {ready && (
          <p className="text-xs text-slate-400">
            {outings.length} {outings.length === 1 ? "outing" : "outings"}
          </p>
        )}
      </div>

      <ul className="mt-4 flex flex-col gap-1">
        {!ready ? (
          <SkeletonRows />
        ) : outings.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            {emptyMessage}
          </li>
        ) : (
          outings.map((outing) => (
            <OutingRow
              key={outing.id}
              outing={outing}
              selected={outing.id === selectedId}
              onSelect={onSelect}
            />
          ))
        )}
      </ul>
    </section>
  );
}
