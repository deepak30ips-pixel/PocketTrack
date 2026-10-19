import { Icon } from "@/components/icons";
import { formatCurrency } from "@/lib/data";
import type { MonthBucket } from "@/lib/analytics";

type SavingsTrendChartProps = {
  data: MonthBucket[];
  className?: string;
};

function TrendBar({ value, max }: { value: number; max: number }) {
  const positive = value >= 0;
  const height = Math.max(3, Math.round((Math.abs(value) / max) * 100));
  const background = positive
    ? "linear-gradient(180deg,#5eead4,#0d9488)"
    : "linear-gradient(0deg,#fb7185,#e11d48)";

  return (
    <div
      className={`relative flex w-1/2 max-w-[28px] justify-center ${
        positive ? "items-end" : "items-start"
      }`}
      style={{ height: `${height}%` }}
    >
      <span
        className={`pointer-events-none absolute whitespace-nowrap rounded-md bg-navy-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-100 opacity-0 ring-1 ring-white/10 transition group-hover:opacity-100 ${
          positive ? "-top-6" : "-bottom-6"
        }`}
      >
        {formatCurrency(value)}
      </span>
      <div
        className={`animate-grow w-full ${positive ? "rounded-t-lg" : "rounded-b-lg"}`}
        style={{ height: "100%", background }}
      />
    </div>
  );
}

export default function SavingsTrendChart({
  data,
  className = "",
}: SavingsTrendChartProps) {
  const max = Math.max(1, ...data.map((bucket) => Math.abs(bucket.net)));
  const hasData = data.some((bucket) => bucket.net !== 0);
  const totalNet = data.reduce((sum, bucket) => sum + bucket.net, 0);

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "240ms" }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Savings trend</h2>
          <p className="text-sm text-slate-400">
            Net savings each month ({formatCurrency(totalNet)} total)
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
            Surplus
          </span>
          <span className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            Deficit
          </span>
        </div>
      </div>

      {!hasData ? (
        <div className="mt-5 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
            <Icon name="target" size={22} />
          </span>
          <p className="text-sm font-medium text-white">No savings to show</p>
          <p className="max-w-xs text-xs text-slate-400">
            Once you add income and expenses, your monthly net savings appear here.
          </p>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto pb-1">
          <div className="flex min-w-full items-stretch gap-3">
            {data.map((bucket) => (
              <div
                key={bucket.key}
                className="group flex min-w-[34px] flex-1 flex-col items-center gap-3"
                title={bucket.full}
              >
                <div className="flex h-56 w-full flex-col">
                  <div className="flex h-1/2 w-full items-end justify-center bg-white/[0.02]">
                    {bucket.net >= 0 && (
                      <TrendBar value={bucket.net} max={max} />
                    )}
                  </div>
                  <div className="h-px w-full bg-white/10" />
                  <div className="flex h-1/2 w-full items-start justify-center bg-white/[0.02]">
                    {bucket.net < 0 && (
                      <TrendBar value={bucket.net} max={max} />
                    )}
                  </div>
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
