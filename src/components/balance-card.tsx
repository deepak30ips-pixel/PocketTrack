"use client";

import { useMemo } from "react";
import { Icon } from "@/components/icons";
import {
  formatCurrency,
  signedAmount,
  type Transaction,
} from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";

function buildTrend(transactions: Transaction[]): number[] {
  if (transactions.length === 0) return [];

  const sorted = [...transactions].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );

  const points: number[] = [];
  let running = 0;

  for (const transaction of sorted) {
    running += signedAmount(transaction);
    points.push(Number(running.toFixed(2)));
  }

  if (points.length === 1) points.unshift(0);
  return points.slice(-12);
}

function Sparkline({ points }: { points: number[] }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const width = 320;
  const height = 90;
  const step = width / (points.length - 1);

  const coords = points.map((value, index) => {
    const x = index * step;
    const y = height - ((value - min) / range) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const line = coords.join(" ");
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-24 w-full"
    >
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#spark-fill)" />
      <polyline
        points={line}
        fill="none"
        stroke="#5eead4"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function BalanceCard({ className = "" }: { className?: string }) {
  const { transactions, totals, ready } = useTransactions();
  const points = useMemo(() => buildTrend(transactions), [transactions]);

  return (
    <section
      className={`shine animate-fade-up relative overflow-hidden rounded-3xl p-6 sm:p-7 ${className}`}
      style={{
        background:
          "linear-gradient(150deg, #0d2b33 0%, #0b1526 45%, #0a1220 100%)",
        border: "1px solid rgba(45, 212, 191, 0.18)",
      }}
    >
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative flex items-start justify-between gap-6">
        <div>
          <p className="text-sm text-slate-300">Total balance</p>
          {ready ? (
            <p className="mt-2 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              {formatCurrency(totals.balance)}
            </p>
          ) : (
            <div className="mt-3 h-10 w-40 animate-pulse rounded-2xl bg-white/10 sm:h-12 sm:w-52" />
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
              <span className="grid h-7 w-7 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
                <Icon name="trendUp" size={15} />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] text-slate-400">Income</p>
                <p className="text-sm font-semibold text-white">
                  {ready ? formatCurrency(totals.income) : "—"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
              <span className="grid h-7 w-7 place-items-center rounded-xl bg-rose-400/15 text-rose-300">
                <Icon name="trendDown" size={15} />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] text-slate-400">Expenses</p>
                <p className="text-sm font-semibold text-white">
                  {ready ? formatCurrency(totals.expenses) : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden [transform:rotate(6deg)] sm:block">
          <div className="animate-float flex h-32 w-52 flex-col justify-between rounded-2xl bg-gradient-to-br from-brand-300 to-brand-600 p-4 text-navy-950 shadow-2xl shadow-brand-500/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">PocketTrack</span>
              <Icon name="sparkle" size={16} />
            </div>
            <div className="h-7 w-10 rounded-md bg-navy-950/20" />
            <p className="font-mono text-sm tracking-widest">•••• 4821</p>
          </div>
        </div>
      </div>

      <div className="relative mt-6">
        {!ready ? (
          <div className="h-24 w-full animate-pulse rounded-2xl bg-white/5" />
        ) : points.length < 2 ? (
          <p className="flex h-24 items-center text-sm text-slate-400">
            Your balance trend will appear once you add transactions.
          </p>
        ) : (
          <Sparkline points={points} />
        )}
      </div>
    </section>
  );
}
