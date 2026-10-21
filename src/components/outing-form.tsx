"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { validateOutingInput, type Outing } from "@/lib/outing-report";
import { useOutings } from "@/lib/outings-store";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

const noteClass =
  "w-full rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

const dateClass =
  "mt-1.5 w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition [color-scheme:dark] focus:ring-2 focus:ring-brand-400/60";

export default function OutingForm({
  defaultDate,
  onCreated,
}: {
  // Prefills the date picker (today from the page). The user may pick any
  // valid calendar date, including past and future days.
  defaultDate: string;
  onCreated?: (outing: Outing) => void;
}) {
  const { addOuting } = useOutings();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const check = validateOutingInput(title, date, note);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setPending(true);
    setError("");
    try {
      const created = await addOuting(check.outing);
      setTitle("");
      setDate(defaultDate);
      setNote("");
      onCreated?.(created);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the outing. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass animate-fade-up rounded-3xl p-6"
      style={{ animationDelay: "60ms" }}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
          <Icon name="plus" size={19} />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-white">New outing</h2>
          <p className="text-xs text-slate-400">
            Track spending for a trip, event, or day out
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-4">
        <div>
          <label
            htmlFor="outing-title"
            className="text-xs font-medium text-slate-400"
          >
            Outing name
          </label>
          <input
            id="outing-title"
            type="text"
            value={title}
            maxLength={80}
            onChange={(event) => {
              setTitle(event.target.value);
              setError("");
            }}
            placeholder="e.g. Goa trip, Movie night"
            className={`mt-1.5 ${fieldClass}`}
          />
        </div>

        <div>
          <label
            htmlFor="outing-date"
            className="text-xs font-medium text-slate-400"
          >
            Date
          </label>
          <input
            id="outing-date"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError("");
            }}
            className={dateClass}
          />
          <p className="mt-1.5 text-[11px] text-slate-500">
            Defaults to today — pick any past or future date.
          </p>
        </div>

        <div>
          <label
            htmlFor="outing-note"
            className="text-xs font-medium text-slate-400"
          >
            Note <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="outing-note"
            type="text"
            value={note}
            maxLength={200}
            onChange={(event) => {
              setNote(event.target.value);
              setError("");
            }}
            placeholder="e.g. With hostel friends"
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
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon name="plus" size={17} />
        {pending ? "Creating…" : "Create outing"}
      </button>
    </form>
  );
}
