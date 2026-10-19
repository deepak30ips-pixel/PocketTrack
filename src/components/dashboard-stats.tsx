"use client";

import StatCard from "@/components/stat-card";
import { formatCurrency } from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";

export default function DashboardStats() {
  const { totals, ready } = useTransactions();

  if (!ready) {
    return (
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="glass animate-fade-up rounded-3xl p-5"
            style={{ animationDelay: `${card * 80}ms` }}
          >
            <div className="h-11 w-11 animate-pulse rounded-2xl bg-white/5" />
            <div className="mt-5 h-7 w-28 animate-pulse rounded-full bg-white/5" />
            <div className="mt-2 h-4 w-20 animate-pulse rounded-full bg-white/5" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard
        label="Total income"
        value={formatCurrency(totals.income)}
        icon="trendUp"
      />
      <StatCard
        label="Total expenses"
        value={formatCurrency(totals.expenses)}
        icon="trendDown"
        delay={80}
      />
      <StatCard
        label="Saved this month"
        value={formatCurrency(totals.savings)}
        icon="target"
        delay={160}
      />
    </div>
  );
}
