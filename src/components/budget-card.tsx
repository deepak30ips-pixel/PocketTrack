"use client";

import Link from "next/link";
import { useMemo } from "react";
import BudgetRing from "@/components/budget-ring";
import {
  categoryColor,
  computeCategorySpending,
  formatCurrency,
  formatMonthLabel,
} from "@/lib/data";
import { useBudgets } from "@/lib/budgets-store";
import { useTransactions } from "@/lib/transactions-store";
import { useCurrentMonth } from "@/lib/use-current-month";

export default function BudgetCard({ className = "" }: { className?: string }) {
  const { transactions, ready: txReady } = useTransactions();
  const { settings, ready: budgetReady } = useBudgets();
  const ready = txReady && budgetReady;

  const month = useCurrentMonth();
  const monthLabel = formatMonthLabel(month);

  const spending = useMemo(
    () => computeCategorySpending(transactions, month),
    [transactions, month],
  );
  const totalSpent = Object.values(spending).reduce(
    (sum, value) => sum + value,
    0,
  );

  const monthlyLimit = settings.monthlyLimit;
  const percent = monthlyLimit > 0 ? (totalSpent / monthlyLimit) * 100 : 0;
  const over = monthlyLimit > 0 && totalSpent > monthlyLimit;

  const items = settings.categories
    .filter((item) => item.limit > 0)
    .map((item) => {
      const spent = spending[item.category] ?? 0;
      return {
        name: item.category,
        spent,
        limit: item.limit,
        color: categoryColor(item.category),
      };
    })
    .slice(0, 3);

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "120ms" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Monthly budget</h2>
        <Link
          href="/budgets"
          className="rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {monthLabel}
        </Link>
      </div>

      {!ready ? (
        <div className="mt-4 flex flex-col items-center gap-9 py-4">
          <div className="h-40 w-40 animate-pulse rounded-full bg-white/5" />
          <div className="w-full space-y-4">
            {[0, 1, 2].map((row) => (
              <div key={row} className="h-8 animate-pulse rounded-full bg-white/5" />
            ))}
          </div>
        </div>
      ) : monthlyLimit > 0 ? (
        <>
          <div className="relative mx-auto mt-4 grid place-items-center">
            <BudgetRing
              percent={percent}
              gradientId="dashboard-budget-ring"
              from={over ? "#fda4af" : "#5eead4"}
              to={over ? "#e11d48" : "#0d9488"}
            />
            <div className="absolute text-center">
              <p
                className={`text-3xl font-semibold ${
                  over ? "text-rose-300" : "text-white"
                }`}
              >
                {Math.round(percent)}%
              </p>
              <p className="text-xs text-slate-400">of budget used</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4">
            {items.map((budget) => {
              const used = Math.round((budget.spent / budget.limit) * 100);
              const itemOver = budget.spent > budget.limit;
              return (
                <div key={budget.name}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{budget.name}</span>
                    <span className="text-slate-400">
                      {formatCurrency(budget.spent)} / {formatCurrency(budget.limit)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, used))}%`,
                        background: itemOver
                          ? "linear-gradient(90deg,#fda4af,#e11d48)"
                          : budget.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-5 text-xs text-slate-400">
            {over
              ? `${formatCurrency(totalSpent - monthlyLimit)} over your monthly budget`
              : `${formatCurrency(monthlyLimit - totalSpent)} left to spend this month`}
          </p>
        </>
      ) : (
        <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
          <p className="text-sm font-medium text-white">No budget set</p>
          <p className="max-w-xs text-xs text-slate-400">
            Set a monthly budget and category limits to track your spending.
          </p>
          <Link
            href="/budgets"
            className="mt-1 rounded-xl bg-brand-400 px-3 py-2 text-xs font-semibold text-navy-950 transition hover:bg-brand-300"
          >
            Set up budgets
          </Link>
        </div>
      )}
    </section>
  );
}
