"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";
import StatCard from "@/components/stat-card";
import TransactionForm from "@/components/transaction-form";
import TransactionsTable from "@/components/transactions-table";
import { formatCurrency, type TransactionType } from "@/lib/data";
import { useTransactions } from "@/lib/transactions-store";

type Filter = "all" | TransactionType;

const filters: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Income", value: "income" },
  { label: "Expense", value: "expense" },
];

export default function TransactionsView() {
  const { transactions, totals, ready } = useTransactions();
  const [filter, setFilter] = useState<Filter>("all");
  // Arriving from the header search dropdown: /transactions?q=chai
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();

    return transactions.filter((transaction) => {
      if (filter !== "all" && transaction.type !== filter) {
        return false;
      }
      if (!search) {
        return true;
      }
      return (
        transaction.title.toLowerCase().includes(search) ||
        transaction.category.toLowerCase().includes(search)
      );
    });
  }, [transactions, filter, query]);

  return (
    <>
      <header className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-center sm:justify-between lg:pl-0">
        <div>
          <p className="text-sm text-slate-400">Money in and out</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Transactions
          </h1>
        </div>

        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
            <Icon name="wallet" size={18} />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] text-slate-400">Net balance</p>
            <p className="text-lg font-semibold text-white">
              {formatCurrency(totals.balance)}
            </p>
          </div>
        </div>
      </header>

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
          label="Net saved"
          value={formatCurrency(totals.savings)}
          icon="target"
          delay={160}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <TransactionForm className="lg:col-span-1" />

        <section
          className="glass animate-fade-up rounded-3xl p-6 lg:col-span-2"
          style={{ animationDelay: "120ms" }}
        >
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">
                All transactions
              </h2>
              <p className="text-xs text-slate-400">
                Showing {filtered.length} of {transactions.length}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
                {filters.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setFilter(item.value)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      filter === item.value
                        ? "bg-brand-400/20 text-brand-200"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                <Icon name="search" size={16} className="text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Search transactions"
                  placeholder="Search"
                  className="w-32 bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-500 sm:w-40"
                />
              </div>
            </div>
          </div>

          <div className="mt-4">
            <TransactionsTable transactions={filtered} loading={!ready} />
          </div>
        </section>
      </div>
    </>
  );
}
