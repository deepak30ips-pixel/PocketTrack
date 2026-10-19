"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import {
  categoryIcon,
  formatCurrency,
  formatDateLabel,
  type Transaction,
} from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const isIncome = transaction.type === "income";

  return (
    <li className="flex items-center gap-4 rounded-2xl px-2 py-3 transition hover:bg-white/5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-brand-300 ring-1 ring-white/10">
        <Icon name={categoryIcon(transaction.category)} size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {transaction.title}
        </p>
        <p className="truncate text-xs text-slate-400">
          {transaction.category} · {formatDateLabel(transaction.date)}
        </p>
      </div>
      <span
        className={`text-sm font-semibold ${
          isIncome ? "text-brand-300" : "text-slate-200"
        }`}
      >
        {isIncome ? "+" : "-"}
        {formatCurrency(transaction.amount)}
      </span>
    </li>
  );
}

function SkeletonRow() {
  return (
    <li className="flex animate-pulse items-center gap-4 px-2 py-3">
      <span className="h-11 w-11 shrink-0 rounded-2xl bg-white/5" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-1/2 rounded-full bg-white/5" />
        <div className="h-3 w-1/3 rounded-full bg-white/5" />
      </div>
      <div className="h-3 w-16 rounded-full bg-white/5" />
    </li>
  );
}

export default function TransactionsList({
  className = "",
}: {
  className?: string;
}) {
  const { transactions, ready } = useTransactions();
  const recent = transactions.slice(0, 5);

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "240ms" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">
          Recent transactions
        </h2>
        <Link
          href="/transactions"
          className="text-sm font-medium text-brand-300 transition hover:text-brand-200"
        >
          View all
        </Link>
      </div>

      <ul className="mt-4 flex flex-col gap-1">
        {!ready ? (
          [0, 1, 2, 3].map((row) => <SkeletonRow key={row} />)
        ) : recent.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No transactions yet. Add one on the Transactions page.
          </li>
        ) : (
          recent.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))
        )}
      </ul>
    </section>
  );
}
