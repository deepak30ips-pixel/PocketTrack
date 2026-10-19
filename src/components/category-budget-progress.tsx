import { Icon } from "@/components/icons";
import {
  categoryIcon,
  formatCurrency,
  type BudgetProgress,
} from "@/lib/data";

type CategoryBudgetProgressProps = {
  items: BudgetProgress[];
  unbudgeted: { category: string; spent: number }[];
  className?: string;
};

export default function CategoryBudgetProgress({
  items,
  unbudgeted,
  className = "",
}: CategoryBudgetProgressProps) {
  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "180ms" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Category budgets</h2>
        <span className="text-xs text-slate-400">
          {items.length} {items.length === 1 ? "category" : "categories"}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
            <Icon name="target" size={22} />
          </span>
          <p className="text-sm font-medium text-white">No category budgets yet</p>
          <p className="max-w-xs text-xs text-slate-400">
            Add limits in the settings panel to track spending per category.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          {items.map((item) => {
            const over = item.spent > item.limit;
            const barWidth = Math.max(0, Math.min(100, item.percent));

            return (
              <div key={item.category}>
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/5 ring-1 ring-white/10"
                    style={{ color: item.color }}
                  >
                    <Icon name={categoryIcon(item.category)} size={18} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-white">
                        {item.category}
                      </p>
                      <p className="shrink-0 text-xs text-slate-400">
                        {formatCurrency(item.spent)} /{" "}
                        {formatCurrency(item.limit)}
                      </p>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${barWidth}%`,
                          background: over
                            ? "linear-gradient(90deg,#fda4af,#e11d48)"
                            : item.color,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <p
                  className={`mt-1.5 pl-13 text-xs ${
                    over ? "text-rose-300" : "text-slate-400"
                  }`}
                >
                  {over
                    ? `${formatCurrency(item.spent - item.limit)} over budget`
                    : `${formatCurrency(item.remaining)} left`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {unbudgeted.length > 0 && (
        <div className="mt-5 rounded-2xl border border-dashed border-white/10 px-4 py-3">
          <p className="text-xs text-slate-400">
            Unbudgeted spending:{" "}
            <span className="text-slate-200">
              {formatCurrency(
                unbudgeted.reduce((sum, item) => sum + item.spent, 0),
              )}
            </span>{" "}
            across {unbudgeted.length}{" "}
            {unbudgeted.length === 1 ? "category" : "categories"}
          </p>
        </div>
      )}
    </section>
  );
}
