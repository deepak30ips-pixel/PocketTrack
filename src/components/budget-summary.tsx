import BudgetRing from "@/components/budget-ring";
import { formatCurrency } from "@/lib/data";

type BudgetSummaryProps = {
  monthLabel: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  percent: number;
  className?: string;
};

function SummaryStat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
      <p className="text-[11px] uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-base font-semibold ${accent ?? "text-white"}`}>
        {value}
      </p>
    </div>
  );
}

export default function BudgetSummary({
  monthLabel,
  monthlyLimit,
  spent,
  remaining,
  percent,
  className = "",
}: BudgetSummaryProps) {
  const hasBudget = monthlyLimit > 0;
  const over = hasBudget && spent > monthlyLimit;
  const displayPercent = Math.round(percent);
  const barWidth = Math.max(0, Math.min(100, percent));

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "120ms" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Monthly overview</h2>
        <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
          {monthLabel}
        </span>
      </div>

      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
        <div className="relative grid shrink-0 place-items-center">
          <BudgetRing
            percent={percent}
            from={over ? "#fda4af" : "#5eead4"}
            to={over ? "#e11d48" : "#0d9488"}
          />
          <div className="absolute text-center">
            <p
              className={`text-3xl font-semibold ${
                over ? "text-rose-300" : "text-white"
              }`}
            >
              {displayPercent}%
            </p>
            <p className="text-xs text-slate-400">of budget used</p>
          </div>
        </div>

        <div className="w-full flex-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryStat
              label="Budget"
              value={hasBudget ? formatCurrency(monthlyLimit) : "Not set"}
            />
            <SummaryStat
              label="Spent"
              value={formatCurrency(spent)}
              accent={over ? "text-rose-300" : undefined}
            />
            <SummaryStat
              label={over ? "Over by" : "Remaining"}
              value={formatCurrency(Math.abs(remaining))}
              accent={over ? "text-rose-300" : "text-brand-300"}
            />
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${barWidth}%`,
                background: over
                  ? "linear-gradient(90deg,#fda4af,#e11d48)"
                  : "linear-gradient(90deg,#5eead4,#0d9488)",
              }}
            />
          </div>

          <p className="mt-3 text-xs text-slate-400">
            {!hasBudget
              ? "Set a monthly budget to track your spending against it."
              : over
                ? `You have spent ${formatCurrency(spent - monthlyLimit)} over your monthly budget.`
                : `You have ${formatCurrency(remaining)} left to spend this month.`}
          </p>
        </div>
      </div>
    </section>
  );
}
