import { Icon } from "@/components/icons";
import { categoryIcon, formatCurrency } from "@/lib/data";
import type { CategoryBreakdownItem } from "@/lib/analytics";

type CategoryBreakdownProps = {
  items: CategoryBreakdownItem[];
  className?: string;
};

export default function CategoryBreakdown({
  items,
  className = "",
}: CategoryBreakdownProps) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "180ms" }}
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Category spending</h2>
          <p className="text-sm text-slate-400">
            {items.length > 0
              ? `${formatCurrency(total)} across ${items.length} ${
                  items.length === 1 ? "category" : "categories"
                }`
              : "Where your money goes"}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-400">
            <Icon name="wallet" size={22} />
          </span>
          <p className="text-sm font-medium text-white">No expenses in this range</p>
          <p className="max-w-xs text-xs text-slate-400">
            Add an expense or widen the date range to see the breakdown.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          {items.map((item) => (
            <div key={item.category}>
              <div className="flex items-center gap-3">
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-white/5 ring-1 ring-white/10"
                  style={{ color: item.color }}
                >
                  <Icon name={categoryIcon(item.category)} size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-white">
                      {item.category}
                    </p>
                    <p className="shrink-0 text-sm font-semibold text-slate-200">
                      {formatCurrency(item.amount)}
                    </p>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(0, Math.min(100, item.percent))}%`,
                        background: item.color,
                      }}
                    />
                  </div>
                </div>
              </div>
              <p className="mt-1.5 pl-12 text-xs text-slate-400">
                {item.percent.toFixed(1)}% of expenses
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
