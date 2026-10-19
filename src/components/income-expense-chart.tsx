import { Icon } from "@/components/icons";
import { formatCurrency } from "@/lib/data";
import type { MonthBucket } from "@/lib/analytics";

type IncomeExpenseChartProps = {
  data: MonthBucket[];
  className?: string;
};

function LegendDot({ tone, label }: { tone: "income" | "expense"; label: string }) {
  return (
    <span className="flex items-center gap-2 text-xs text-slate-400">
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          tone === "income" ? "bg-brand-400" : "bg-rose-400"
        }`}
      />
      {label}
    </span>
  );
}

function Bar({
  value,
  max,
  tone,
}: {
  value: number;
  max: number;
  tone: "income" | "expense";
}) {
  const height = value > 0 ? Math.max(4, Math.round((value / max) * 100)) : 2;
  const background =
    tone === "income"
      ? "linear-gradient(180deg,#5eead4,#0d9488)"
      : "linear-gradient(180deg,#fb7185,#e11d48)";

  return (
    <div className="relative flex h-full w-1/2 max-w-[26px] items-end justify-center">
      {value > 0 && (
        <span className="pointer-events-none absolute -top-6 whitespace-nowrap rounded-md bg-navy-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-100 opacity-0 ring-1 ring-white/10 transition group-hover:opacity-100">
          {formatCurrency(value)}
        </span>
      )}
      <div
        className={`animate-grow w-full rounded-t-lg ${value <= 0 ? "opacity-30" : ""}`}
        style={{ height: `${height}%`, background }}
      />
    </div>
  );
}

export default function IncomeExpenseChart({
  data,
  className = "",
}: IncomeExpenseChartProps) {
  const max = Math.max(1, ...data.flatMap((bucket) => [bucket.income, bucket.expenses]));
  const hasData = data.some(
    (bucket) => bucket.income > 0 || bucket.expenses > 0,
  );

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "120ms" }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Income vs expenses</h2>
          <p className="text-sm text-slate-400">Monthly totals for the selected range</p>
        </div>
        <div className="flex items-center gap-4">
          <LegendDot tone="income" label="Income" />
          <LegendDot tone="expense" label="Expenses" />
        </div>
      </div>

      {!hasData ? (
        <div className="mt-5 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
            <Icon name="chart" size={22} />
          </span>
          <p className="text-sm font-medium text-white">No activity in this range</p>
          <p className="max-w-xs text-xs text-slate-400">
            Add transactions or widen the date range to see income and expenses.
          </p>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto pb-1">
          <div className="flex min-w-full items-end gap-3">
            {data.map((bucket) => (
              <div
                key={bucket.key}
                className="group flex min-w-[34px] flex-1 flex-col items-center gap-3"
                title={bucket.full}
              >
                <div className="flex h-44 w-full items-end justify-center gap-1.5">
                  <Bar value={bucket.income} max={max} tone="income" />
                  <Bar value={bucket.expenses} max={max} tone="expense" />
                </div>
                <span className="text-xs text-slate-500">{bucket.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
