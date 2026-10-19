"use client";

import { useMemo } from "react";
import { Icon } from "@/components/icons";
import { formatCurrency, toIsoDate } from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";
import { useToday } from "@/lib/use-today";

export default function SpendingChart({ className = "" }: { className?: string }) {
  const { transactions, ready } = useTransactions();
  const todayIso = useToday();

  const days = useMemo(() => {
    if (!todayIso) {
      return Array.from({ length: 7 }, () => ({
        day: "",
        amount: 0,
      }));
    }

    const today = new Date(`${todayIso}T00:00:00`);
    if (Number.isNaN(today.getTime())) today.setHours(0, 0, 0, 0);

    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - i));
      const iso = toIsoDate(date);
      const amount = transactions
        .filter((item) => item.type === "expense" && item.date === iso)
        .reduce((sum, item) => sum + item.amount, 0);
      return {
        day: date.toLocaleDateString("en-IN", { weekday: "short" }),
        amount,
      };
    });
  }, [transactions, todayIso]);

  const total = days.reduce((sum, item) => sum + item.amount, 0);
  const max = Math.max(...days.map((item) => item.amount), 0);

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "180ms" }}
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Weekly spending</h2>
          <p className="text-sm text-slate-400">Last 7 days</p>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-brand-400/15 px-3 py-1 text-sm font-medium text-brand-300">
          <Icon name="trendDown" size={15} />
          {ready ? formatCurrency(total) : "—"}
        </div>
      </div>

      {!ready ? (
        <div className="mt-8 flex items-end justify-between gap-3">
          {days.map((item, index) => (
            <div key={index} className="flex flex-1 justify-center">
              <div
                className="h-32 w-full max-w-10 animate-pulse rounded-t-xl bg-white/5"
                style={{ animationDelay: `${index * 70}ms` }}
              />
            </div>
          ))}
        </div>
      ) : total === 0 ? (
        <p className="flex h-40 items-center justify-center text-sm text-slate-400">
          No spending recorded in the last 7 days.
        </p>
      ) : (
        <div className="mt-8 flex items-end justify-between gap-3">
          {days.map((item, index) => (
            <div
              key={item.day + index}
              className="group flex flex-1 flex-col items-center gap-3"
            >
              <div className="relative flex h-40 w-full items-end justify-center">
                <span className="absolute -top-5 text-xs font-medium text-slate-300 opacity-0 transition group-hover:opacity-100">
                  {formatCurrency(item.amount)}
                </span>
                <div
                  className="animate-grow w-full max-w-10 rounded-t-xl bg-gradient-to-t from-brand-600/40 to-brand-400 transition-colors duration-300 group-hover:from-brand-500/60 group-hover:to-brand-300"
                  style={{
                    height:
                      max > 0
                        ? `${Math.max(Math.round((item.amount / max) * 100), 2)}%`
                        : "2%",
                    animationDelay: `${index * 70}ms`,
                  }}
                />
              </div>
              <span className="text-xs text-slate-500">{item.day}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
