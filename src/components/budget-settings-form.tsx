"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import {
  EXPENSE_CATEGORIES,
  categoryColor,
  categoryIcon,
  formatCurrency,
  type BudgetSettings,
} from "@/lib/data";
import { useBudgets } from "@/lib/budgets-store";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

function initialLimits(settings: BudgetSettings): Record<string, string> {
  const limits: Record<string, string> = {};
  for (const category of EXPENSE_CATEGORIES) {
    const match = settings.categories.find((item) => item.category === category);
    limits[category] = match ? String(match.limit) : "0";
  }
  return limits;
}

function SettingsSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`glass animate-fade-up rounded-3xl p-6 ${className}`}>
      <div className="h-10 w-40 animate-pulse rounded-2xl bg-white/5" />
      <div className="mt-5 h-[68px] animate-pulse rounded-2xl bg-white/5" />
      <div className="mt-5 space-y-3">
        {[0, 1, 2, 3, 4, 5, 6].map((row) => (
          <div key={row} className="h-12 animate-pulse rounded-2xl bg-white/5" />
        ))}
      </div>
      <div className="mt-5 h-12 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

function SettingsFields({
  className = "",
  settings,
  onSave,
}: {
  className?: string;
  settings: BudgetSettings;
  onSave: (settings: BudgetSettings) => Promise<void>;
}) {
  const [monthly, setMonthly] = useState(() => String(settings.monthlyLimit));
  const [limits, setLimits] = useState<Record<string, string>>(() =>
    initialLimits(settings),
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function updateLimit(category: string, value: string) {
    setLimits((current) => ({ ...current, [category]: value }));
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const monthlyValue = monthly.trim() === "" ? 0 : Number(monthly);
    if (Number.isNaN(monthlyValue) || monthlyValue < 0) {
      setError("Monthly budget must be 0 or more.");
      return;
    }

    const categories = EXPENSE_CATEGORIES.map((category) => {
      const raw = limits[category] ?? "0";
      const value = raw.trim() === "" ? 0 : Number(raw);
      return { category, limit: Number.isFinite(value) && value >= 0 ? value : 0 };
    });

    setPending(true);
    try {
      await onSave({ monthlyLimit: monthlyValue, categories });
      setError("");
      setSaved(true);
    } catch (caught) {
      setSaved(false);
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save your budget. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleReset() {
    const defaults = {
      monthlyLimit: 0,
      categories: EXPENSE_CATEGORIES.map((category) => ({ category, limit: 0 })),
    };
    setMonthly("0");
    setLimits(initialLimits(defaults));

    setPending(true);
    try {
      await onSave(defaults);
      setError("");
      setSaved(true);
    } catch (caught) {
      setSaved(false);
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not clear your budget. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
          <Icon name="target" size={19} />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-white">Budget settings</h2>
          <p className="text-xs text-slate-400">Set your monthly limits</p>
        </div>
      </div>

      <div className="mt-5">
        <label
          htmlFor="budget-monthly"
          className="text-xs font-medium text-slate-400"
        >
          Monthly budget (INR)
        </label>
        <input
          id="budget-monthly"
          type="number"
          inputMode="decimal"
          min="0"
          step="1"
          value={monthly}
          onChange={(event) => {
            setMonthly(event.target.value);
            setSaved(false);
          }}
          placeholder="0"
          className={`mt-1.5 ${fieldClass}`}
        />
        <p className="mt-1.5 text-xs text-slate-500">
          {formatCurrency(Number(monthly) || 0)} overall spending cap
        </p>
      </div>

      <div className="mt-6">
        <p className="text-xs font-medium text-slate-400">Category budgets</p>
        <div className="mt-3 flex flex-col gap-2.5">
          {EXPENSE_CATEGORIES.map((category) => (
            <div key={category} className="flex items-center gap-3">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10"
                style={{ color: categoryColor(category) }}
              >
                <Icon name={categoryIcon(category)} size={17} />
              </span>
              <label
                htmlFor={`budget-${category}`}
                className="flex-1 truncate text-sm text-slate-300"
              >
                {category}
              </label>
              <input
                id={`budget-${category}`}
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={limits[category] ?? ""}
                onChange={(event) => updateLimit(category, event.target.value)}
                placeholder="0"
                className="w-24 rounded-xl bg-white/5 px-3 py-2 text-right text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60"
              />
            </div>
          ))}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </p>
      )}

      {saved && !error && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm text-brand-200 ring-1 ring-brand-400/20">
          <Icon name="trendUp" size={15} />
          Budget saved
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={pending}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="target" size={17} />
          {pending ? "Saving…" : "Save budget"}
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={pending}
          className="rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          Clear all
        </button>
      </div>
    </form>
  );
}

export default function BudgetSettingsForm({
  className = "",
}: {
  className?: string;
}) {
  const { ready, settings, saveSettings } = useBudgets();

  if (!ready) {
    return <SettingsSkeleton className={className} />;
  }

  return (
    <SettingsFields
      className={className}
      settings={settings}
      onSave={saveSettings}
    />
  );
}
