import {
  RANGE_PRESETS,
  filterByRange,
  formatShortDate,
  rangeForPreset,
  type DateRange,
  type RangePreset,
} from "@/lib/analytics";
import type { Transaction } from "@/lib/data";

export type ReportRange = {
  // null means "all time" (no date filter).
  range: DateRange | null;
  label: string;
  detail: string;
};

export type ReportRangeResolution =
  | { ok: true; report: ReportRange }
  | { ok: false; error: string };

// Custom ranges are validated instead of silently swapped, so the report never
// covers a period different from what the user picked. Dates are ISO
// (YYYY-MM-DD) strings, so string comparison is chronological.
export function validateCustomRange(start: string, end: string): string | null {
  if (!start || !end) {
    return "Choose both a start date and an end date.";
  }
  if (start > end) {
    return "The start date can't be after the end date.";
  }
  return null;
}

function spanLabel(dates: string[]): string {
  if (dates.length === 0) return "No transactions";
  const sorted = [...dates].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return first === last
    ? formatShortDate(first)
    : `${formatShortDate(first)} – ${formatShortDate(last)}`;
}

// All boundaries are inclusive: a preset ending today includes today, and a
// custom range includes both the start and end dates.
export function resolveReportRange(
  preset: RangePreset,
  today: string,
  customStart: string,
  customEnd: string,
  transactions: Transaction[],
): ReportRangeResolution {
  if (preset === "custom") {
    const error = validateCustomRange(customStart, customEnd);
    if (error) return { ok: false, error };

    return {
      ok: true,
      report: {
        range: { start: customStart, end: customEnd },
        label: "Custom range",
        detail: `${formatShortDate(customStart)} – ${formatShortDate(customEnd)}`,
      },
    };
  }

  if (preset === "all") {
    return {
      ok: true,
      report: {
        range: null,
        label: "All time",
        detail: spanLabel(transactions.map((transaction) => transaction.date)),
      },
    };
  }

  if (!today) {
    return {
      ok: false,
      error: "Today's date isn't available yet. Please try again.",
    };
  }

  const range = rangeForPreset(preset, today);
  if (!range) {
    return { ok: false, error: "Could not work out the selected date range." };
  }

  const label =
    RANGE_PRESETS.find((item) => item.value === preset)?.full ??
    "Selected range";

  return {
    ok: true,
    report: {
      range,
      label,
      detail: `${formatShortDate(range.start)} – ${formatShortDate(range.end)}`,
    },
  };
}

export function transactionsForReport(
  transactions: Transaction[],
  report: ReportRange,
): Transaction[] {
  return filterByRange(transactions, report.range);
}
