"use client";

import { Icon } from "@/components/icons";
import { RANGE_PRESETS, type RangePreset } from "@/lib/analytics";

type DateRangeFilterProps = {
  preset: RangePreset;
  rangeLabel: string;
  customStart: string;
  customEnd: string;
  onPresetChange: (preset: RangePreset) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  className?: string;
};

const dateFieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition focus:ring-2 focus:ring-brand-400/60 [color-scheme:dark]";

export default function DateRangeFilter({
  preset,
  rangeLabel,
  customStart,
  customEnd,
  onPresetChange,
  onCustomStartChange,
  onCustomEndChange,
  className = "",
}: DateRangeFilterProps) {
  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-4 sm:p-5 ${className}`}
      style={{ animationDelay: "60ms" }}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
            <Icon name="calendar" size={19} />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Date range
            </p>
            <p className="text-sm font-semibold text-white">{rangeLabel}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
          {RANGE_PRESETS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onPresetChange(item.value)}
              title={item.full}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                preset === item.value
                  ? "bg-brand-400/20 text-brand-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onPresetChange("custom")}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              preset === "custom"
                ? "bg-brand-400/20 text-brand-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Icon name="calendar" size={13} />
            Custom
          </button>
        </div>
      </div>

      {preset === "custom" && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="analytics-start"
              className="text-xs font-medium text-slate-400"
            >
              From
            </label>
            <input
              id="analytics-start"
              type="date"
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => onCustomStartChange(event.target.value)}
              className={`mt-1.5 ${dateFieldClass}`}
            />
          </div>
          <div>
            <label
              htmlFor="analytics-end"
              className="text-xs font-medium text-slate-400"
            >
              To
            </label>
            <input
              id="analytics-end"
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => onCustomEndChange(event.target.value)}
              className={`mt-1.5 ${dateFieldClass}`}
            />
          </div>
        </div>
      )}
    </section>
  );
}
