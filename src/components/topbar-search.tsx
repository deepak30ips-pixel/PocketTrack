"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import {
  categoryIcon,
  formatCurrency,
  formatDateLabel,
  signedAmount,
} from "@/lib/data";
import { searchTransactions } from "@/lib/header-controls";
import { useTransactions } from "@/lib/transactions-store";

export default function TopbarSearch() {
  const { transactions, ready } = useTransactions();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const results = useMemo(
    () => searchTransactions(transactions, query),
    [transactions, query],
  );

  // Close when clicking anywhere outside the search box.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const trimmed = query.trim();

  function clearSearch() {
    setQuery("");
    setOpen(false);
  }

  function goToResults() {
    if (!trimmed) return;
    setOpen(false);
    router.push(`/transactions?q=${encodeURIComponent(trimmed)}`);
  }

  function openResult() {
    // Carry the query to the Transactions page so the full list is filtered
    // the same way the dropdown was.
    goToResults();
  }

  return (
    <div
      ref={rootRef}
      className="relative w-full sm:w-64"
      onFocusCapture={() => setOpen(true)}
    >
      <div className="glass flex w-full items-center gap-2 rounded-2xl px-4 py-2.5">
        <Icon name="search" size={18} className="shrink-0 text-slate-400" />
        <input
          type="search"
          aria-label="Search transactions"
          aria-expanded={open && trimmed !== ""}
          aria-controls="topbar-search-results"
          role="combobox"
          placeholder="Search transactions"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              goToResults();
            }
            if (event.key === "Escape" && query !== "") {
              event.preventDefault();
              clearSearch();
            }
          }}
          className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-500"
        />
        {query !== "" && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={clearSearch}
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="close" size={15} />
          </button>
        )}
      </div>

      {open && trimmed !== "" && (
        <div
          id="topbar-search-results"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-white/10 bg-navy-900/95 shadow-2xl shadow-navy-950/60 backdrop-blur-xl"
        >
          {!ready ? (
            <p className="px-4 py-3 text-sm text-slate-400">
              Loading transactions…
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-400">
              No transactions match “{trimmed}”.
            </p>
          ) : (
            <ul
              role="listbox"
              aria-label="Search results"
              className="max-h-80 overflow-y-auto py-1"
            >
              {results.map((transaction) => {
                const signed = signedAmount(transaction);
                return (
                  <li key={transaction.id}>
                    <button
                      type="button"
                      // Select with mousedown so it registers before the
                      // input loses focus and closes the panel.
                      onMouseDown={(event) => {
                        event.preventDefault();
                        openResult();
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white/5"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/5 text-brand-300">
                        <Icon
                          name={categoryIcon(transaction.category)}
                          size={15}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-white">
                          {transaction.title}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {transaction.category} ·{" "}
                          {formatDateLabel(transaction.date)}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-sm font-semibold ${
                          signed >= 0 ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {signed >= 0 ? "+" : "-"}
                        {formatCurrency(Math.abs(signed))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
              goToResults();
            }}
            className="flex w-full items-center justify-center gap-2 border-t border-white/10 px-4 py-2.5 text-xs font-semibold text-brand-300 transition hover:bg-white/5 hover:text-brand-200"
          >
            <Icon name="arrowUpRight" size={14} />
            View all results in Transactions
          </button>
        </div>
      )}
    </div>
  );
}
