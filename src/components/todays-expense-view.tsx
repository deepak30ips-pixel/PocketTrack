"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import OutingDetail from "@/components/outing-detail";
import OutingForm from "@/components/outing-form";
import OutingList from "@/components/outing-list";
import OutingsProvider, { useOutings } from "@/lib/outings-store";
import { outingTotal, expensesForOuting } from "@/lib/outing-report";
import { formatCurrency } from "@/lib/data";
import { useToday } from "@/lib/use-today";

function TodaysExpenseContent({ email }: { email: string | null }) {
  const { outings, expenses, ready, error, retry } = useOutings();
  const today = useToday();
  const router = useRouter();
  const searchParams = useSearchParams();

  const selectedId = searchParams.get("outing");

  // Every outing is listed — past, present, and future — sorted newest first
  // by the store. Nothing is filtered to "today".
  const selected = useMemo(
    () => outings.find((outing) => outing.id === selectedId) ?? null,
    [outings, selectedId],
  );

  const totalSpent = useMemo(
    () =>
      outingTotal(
        outings.flatMap((outing) => expensesForOuting(expenses, outing.id)),
      ),
    [outings, expenses],
  );

  const selectOuting = useCallback(
    (id: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("outing", id);
      router.replace(`/todays-expense?${params.toString()}`, {
        scroll: false,
      });
    },
    [router, searchParams],
  );

  const handleCreated = useCallback(
    (outing: { id: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("outing", outing.id);
      router.replace(`/todays-expense?${params.toString()}`, {
        scroll: false,
      });
    },
    [router, searchParams],
  );

  return (
    <>
      <header className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-end sm:justify-between lg:pl-0">
        <div>
          <p className="text-sm text-slate-400">
            Trips, events, and day outs — any date
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Expense Sheet
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
              <Icon name="calendar" size={18} />
            </span>
            <div className="leading-tight">
              <p className="text-[11px] text-slate-400">Outings</p>
              <p className="text-sm font-semibold text-white">
                {ready ? outings.length : "…"}
              </p>
            </div>
          </div>

          {ready && outings.length > 0 && (
            <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-400/15 text-rose-300">
                <Icon name="trendDown" size={18} />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] text-slate-400">Total spent</p>
                <p className="text-sm font-semibold text-white">
                  {formatCurrency(totalSpent)}
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">
          <Icon name="trendDown" size={17} className="shrink-0" />
          <span className="flex-1">Could not load your outings. {error}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Retry
          </button>
        </div>
      )}

      {!today && !error && (
        <div className="mt-6 h-4 w-40 animate-pulse rounded-full bg-white/5" />
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {today ? (
          <OutingForm defaultDate={today} onCreated={handleCreated} />
        ) : (
          <div className="glass h-96 animate-pulse rounded-3xl p-6" />
        )}

        <OutingList
          outings={outings}
          selectedId={selected ? selected.id : null}
          onSelect={selectOuting}
          emptyMessage="No outings yet. Create one — today, yesterday, or any day — to start tracking its spending."
        />
      </div>

      <div className="mt-6">
        <OutingDetail outing={selected} email={email} />
      </div>
    </>
  );
}

export default function TodaysExpenseView({ email }: { email: string | null }) {
  return (
    <OutingsProvider>
      <TodaysExpenseContent email={email} />
    </OutingsProvider>
  );
}
