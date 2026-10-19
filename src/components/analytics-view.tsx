"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import StatCard from "@/components/stat-card";
import DateRangeFilter from "@/components/date-range-filter";
import IncomeExpenseChart from "@/components/income-expense-chart";
import SavingsTrendChart from "@/components/savings-trend-chart";
import CategoryBreakdown from "@/components/category-breakdown";
import { formatCurrency } from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";
import { useToday } from "@/lib/use-today";
import {
  RANGE_PRESETS,
  categoryBreakdown,
  filterByRange,
  formatShortDate,
  monthlyBuckets,
  rangeForPreset,
  summarize,
  type DateRange,
  type RangePreset,
} from "@/lib/analytics";

function PanelSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`glass animate-fade-up rounded-3xl p-6 ${className}`}>
      <div className="h-6 w-40 animate-pulse rounded-full bg-white/5" />
      <div className="mt-5 h-44 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <div
            key={card}
            className="glass animate-fade-up rounded-3xl p-5"
            style={{ animationDelay: `${card * 60}ms` }}
          >
            <div className="h-11 w-11 animate-pulse rounded-2xl bg-white/5" />
            <div className="mt-5 h-7 w-24 animate-pulse rounded-full bg-white/5" />
            <div className="mt-2 h-4 w-20 animate-pulse rounded-full bg-white/5" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <PanelSkeleton className="xl:col-span-2" />
        <PanelSkeleton />
      </div>
      <PanelSkeleton className="mt-6" />
    </>
  );
}

export default function AnalyticsView() {
  const { transactions, ready } = useTransactions();
  const today = useToday();

  const [preset, setPreset] = useState<RangePreset>("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const activeRange: DateRange | null = useMemo(() => {
    if (preset === "custom") {
      if (!customStart || !customEnd) return null;
      return customStart <= customEnd
        ? { start: customStart, end: customEnd }
        : { start: customEnd, end: customStart };
    }
    if (!today) return null;
    return rangeForPreset(preset, today);
  }, [preset, customStart, customEnd, today]);

  const filtered = useMemo(
    () => filterByRange(transactions, activeRange),
    [transactions, activeRange],
  );

  const summary = useMemo(() => summarize(filtered), [filtered]);
  const breakdown = useMemo(() => categoryBreakdown(filtered), [filtered]);
  const buckets = useMemo(
    () => monthlyBuckets(filtered, activeRange, today),
    [filtered, activeRange, today],
  );

  const rangeLabel = useMemo(() => {
    if (preset === "all") return "All time";
    if (preset === "custom") {
      if (!customStart || !customEnd) return "Select a range";
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      return `${formatShortDate(start)} – ${formatShortDate(end)}`;
    }
    return RANGE_PRESETS.find((item) => item.value === preset)?.full ?? "Custom range";
  }, [preset, customStart, customEnd]);

  function handlePresetChange(next: RangePreset) {
    if (next === "custom" && (!customStart || !customEnd)) {
      const base =
        preset !== "custom" && today ? rangeForPreset(preset, today) : null;
      const fallback = today || "";
      setCustomStart(base?.start ?? fallback);
      setCustomEnd(base?.end ?? fallback);
    }
    setPreset(next);
  }

  const netPositive = summary.net >= 0;

  return (
    <>
      <header className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-center sm:justify-between lg:pl-0">
        <div>
          <p className="text-sm text-slate-400">Understand your money</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Analytics
          </h1>
        </div>

        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
          <span
            className={`grid h-9 w-9 place-items-center rounded-xl ${
              netPositive
                ? "bg-brand-400/15 text-brand-300"
                : "bg-rose-400/15 text-rose-300"
            }`}
          >
            <Icon name={netPositive ? "trendUp" : "trendDown"} size={18} />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] text-slate-400">Net savings</p>
            <p
              className={`text-lg font-semibold ${
                netPositive ? "text-white" : "text-rose-300"
              }`}
            >
              {formatCurrency(summary.net)}
            </p>
          </div>
        </div>
      </header>

      <DateRangeFilter
        className="mt-6"
        preset={preset}
        rangeLabel={rangeLabel}
        customStart={customStart}
        customEnd={customEnd}
        onPresetChange={handlePresetChange}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
      />

      {!ready ? (
        <AnalyticsSkeleton />
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total income"
              value={formatCurrency(summary.income)}
              icon="trendUp"
            />
            <StatCard
              label="Total expenses"
              value={formatCurrency(summary.expenses)}
              icon="trendDown"
              delay={60}
            />
            <StatCard
              label="Net savings"
              value={formatCurrency(summary.net)}
              change={`${Math.round(summary.savingsRate)}% rate`}
              trend={netPositive ? "up" : "down"}
              icon="wallet"
              delay={120}
            />
            <StatCard
              label="Savings rate"
              value={`${summary.savingsRate.toFixed(0)}%`}
              icon="target"
              delay={180}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
            <IncomeExpenseChart data={buckets} className="xl:col-span-2" />
            <CategoryBreakdown items={breakdown} className="xl:col-span-1" />
          </div>

          <div className="mt-6">
            <SavingsTrendChart data={buckets} />
          </div>
        </>
      )}
    </>
  );
}
