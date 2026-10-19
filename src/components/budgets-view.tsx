"use client";

import { useMemo } from "react";
import { Icon } from "@/components/icons";
import StatCard from "@/components/stat-card";
import BudgetSettingsForm from "@/components/budget-settings-form";
import BudgetSummary from "@/components/budget-summary";
import CategoryBudgetProgress from "@/components/category-budget-progress";
import {
  categoryColor,
  computeCategorySpending,
  formatCurrency,
  formatMonthLabel,
  type BudgetProgress,
} from "@/lib/data";
import { useBudgets } from "@/lib/budgets-store";
import { useTransactions } from "@/lib/transactions-store";
import { useCurrentMonth } from "@/lib/use-current-month";

function PanelSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`glass animate-fade-up rounded-3xl p-6 ${className}`}>
      <div className="h-6 w-40 animate-pulse rounded-full bg-white/5" />
      <div className="mt-5 h-40 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

export default function BudgetsView() {
  const { transactions, ready: txReady } = useTransactions();
  const { settings, ready: budgetReady } = useBudgets();
  const ready = txReady && budgetReady;

  const month = useCurrentMonth();
  const monthLabel = formatMonthLabel(month);

  const spending = useMemo(
    () => computeCategorySpending(transactions, month),
    [transactions, month],
  );

  const totalSpent = useMemo(
    () => Object.values(spending).reduce((sum, value) => sum + value, 0),
    [spending],
  );

  const monthlyLimit = settings.monthlyLimit;
  const hasBudget = monthlyLimit > 0;
  const remaining = monthlyLimit - totalSpent;
  const over = hasBudget && remaining < 0;
  const percent = hasBudget ? (totalSpent / monthlyLimit) * 100 : 0;

  const progressItems: BudgetProgress[] = useMemo(
    () =>
      settings.categories
        .filter((item) => item.limit > 0)
        .map((item) => {
          const spent = spending[item.category] ?? 0;
          return {
            ...item,
            spent,
            remaining: item.limit - spent,
            percent: (spent / item.limit) * 100,
            color: categoryColor(item.category),
          };
        })
        .sort((a, b) => b.percent - a.percent),
    [settings.categories, spending],
  );

  const budgeted = new Set(progressItems.map((item) => item.category));
  const unbudgeted = Object.entries(spending)
    .filter(([category, spent]) => spent > 0 && !budgeted.has(category))
    .map(([category, spent]) => ({ category, spent }))
    .sort((a, b) => b.spent - a.spent);

  return (
    <>
      <header className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-center sm:justify-between lg:pl-0">
        <div>
          <p className="text-sm text-slate-400">Plan and control your spending</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Budgets
          </h1>
        </div>

        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
            <Icon name="target" size={18} />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] text-slate-400">{monthLabel}</p>
            <p className="text-lg font-semibold text-white">
              {formatCurrency(totalSpent)} spent
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Monthly budget"
          value={hasBudget ? formatCurrency(monthlyLimit) : "Not set"}
          icon="target"
        />
        <StatCard
          label="Spent this month"
          value={formatCurrency(totalSpent)}
          change={hasBudget ? `${Math.round(percent)}% used` : undefined}
          trend={over ? "down" : "up"}
          icon="trendDown"
          delay={80}
        />
        <StatCard
          label={hasBudget ? (over ? "Over budget" : "Remaining") : "Unbudgeted"}
          value={formatCurrency(hasBudget ? Math.abs(remaining) : totalSpent)}
          trend={hasBudget ? (over ? "down" : "up") : undefined}
          icon="wallet"
          delay={160}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <BudgetSettingsForm className="lg:col-span-1" />

        <div className="flex flex-col gap-6 lg:col-span-2">
          {ready ? (
            <>
              <BudgetSummary
                monthLabel={monthLabel}
                monthlyLimit={monthlyLimit}
                spent={totalSpent}
                remaining={remaining}
                percent={percent}
              />
              <CategoryBudgetProgress
                items={progressItems}
                unbudgeted={unbudgeted}
              />
            </>
          ) : (
            <>
              <PanelSkeleton />
              <PanelSkeleton />
            </>
          )}
        </div>
      </div>
    </>
  );
}
