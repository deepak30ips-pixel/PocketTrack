"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { useAppData } from "@/lib/app-data-context";
import {
  RANGE_PRESETS,
  filterByRange,
  rangeForPreset,
  summarize,
  type RangePreset,
} from "@/lib/analytics";
import { formatCurrency } from "@/lib/data";
import { resolveReportRange } from "@/lib/export-report";
import { generateTransactionsPdf } from "@/lib/pdf-report";
import { createClient } from "@/lib/supabase/client";
import { useToday } from "@/lib/use-today";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

const dateFieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition [color-scheme:dark] focus:ring-2 focus:ring-brand-400/60";

const MIN_PASSWORD_LENGTH = 6;

function CardHeader({
  icon,
  title,
  subtitle,
}: {
  icon: "user" | "lock" | "download" | "target";
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-400/15 text-brand-300">
        <Icon name={icon} size={19} />
      </span>
      <div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>
    </div>
  );
}

function AccountCard({
  email,
  className = "",
}: {
  email: string | null;
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const initial = email ? email.charAt(0).toUpperCase() : "U";

  async function handleSignOut() {
    setPending(true);
    try {
      // Signs out through the shared browser client so the provider
      // receives SIGNED_OUT and clears the previous user's data.
      await createClient().auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
    >
      <CardHeader icon="user" title="Account" subtitle="Your PocketTrack profile" />

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-semibold text-navy-950">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400">Signed in as</p>
          <p className="truncate text-sm font-medium text-white">
            {email ?? "Unknown user"}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSignOut}
        disabled={pending}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-rose-400/10 hover:text-rose-200 hover:ring-rose-400/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon name="logout" size={17} />
        {pending ? "Signing out…" : "Sign out"}
      </button>
    </section>
  );
}

function ChangePasswordCard({
  email,
  className = "",
}: {
  email: string | null;
  className?: string;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function resetMessages() {
    setError("");
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetMessages();

    if (!current) {
      setError("Enter your current password.");
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(
        `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (next !== confirm) {
      setError("New passwords do not match.");
      return;
    }
    if (next === current) {
      setError("New password must be different from your current password.");
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email ?? "",
        password: current,
      });
      if (signInError) {
        setError("Your current password is incorrect.");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: next,
      });
      if (updateError) {
        setError(updateError.message);
        return;
      }

      setCurrent("");
      setNext("");
      setConfirm("");
      setSaved(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update your password. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "80ms" }}
    >
      <CardHeader
        icon="lock"
        title="Security"
        subtitle="Change your account password"
      />

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
        <div>
          <label
            htmlFor="current-password"
            className="text-xs font-medium text-slate-400"
          >
            Current password
          </label>
          <input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              resetMessages();
            }}
            placeholder="Enter your current password"
            className={`mt-1.5 ${fieldClass}`}
          />
        </div>

        <div>
          <label
            htmlFor="new-password"
            className="text-xs font-medium text-slate-400"
          >
            New password
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={next}
            onChange={(event) => {
              setNext(event.target.value);
              resetMessages();
            }}
            placeholder="At least 6 characters"
            className={`mt-1.5 ${fieldClass}`}
          />
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="text-xs font-medium text-slate-400"
          >
            Confirm new password
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              resetMessages();
            }}
            placeholder="Repeat the new password"
            className={`mt-1.5 ${fieldClass}`}
          />
        </div>

        {error && (
          <p className="rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
            {error}
          </p>
        )}

        {saved && !error && (
          <p className="flex items-center gap-2 rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm text-brand-200 ring-1 ring-brand-400/20">
            <Icon name="trendUp" size={15} />
            Password updated
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !email}
          className="rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Updating…" : "Update password"}
        </button>
      </form>
    </section>
  );
}

function DataCard({
  email,
  className = "",
}: {
  email: string | null;
  className?: string;
}) {
  const { transactions, transactionsReady } = useAppData();
  const today = useToday();

  const [preset, setPreset] = useState<RangePreset>("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [downloaded, setDownloaded] = useState(false);

  const resolution = useMemo(
    () =>
      resolveReportRange(preset, today, customStart, customEnd, transactions),
    [preset, today, customStart, customEnd, transactions],
  );

  const filtered = useMemo(
    () =>
      resolution.ok
        ? filterByRange(transactions, resolution.report.range)
        : [],
    [resolution, transactions],
  );

  const summary = useMemo(() => summarize(filtered), [filtered]);

  const ready = transactionsReady && today !== "";
  const rangeError = today !== "" && !resolution.ok ? resolution.error : "";
  const empty = ready && resolution.ok && filtered.length === 0;
  const canExport =
    ready && !pending && resolution.ok && filtered.length > 0;

  function clearStatus() {
    setError("");
    setDownloaded(false);
  }

  function handlePresetChange(next: RangePreset) {
    clearStatus();
    if (next === "custom" && (!customStart || !customEnd)) {
      const base =
        preset !== "custom" && today ? rangeForPreset(preset, today) : null;
      setCustomStart(base?.start ?? today);
      setCustomEnd(base?.end ?? today);
    }
    setPreset(next);
  }

  async function handleExport() {
    if (!resolution.ok) {
      setError(resolution.error);
      return;
    }
    if (!ready || filtered.length === 0) return;

    setPending(true);
    clearStatus();
    try {
      await generateTransactionsPdf({
        transactions: filtered,
        range: resolution.report,
        email,
        generatedAt: new Date(),
      });
      setDownloaded(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not create the PDF report. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "160ms" }}
    >
      <CardHeader
        icon="download"
        title="Data"
        subtitle="Export a PDF transaction report"
      />

      <p className="mt-5 text-sm leading-relaxed text-slate-300">
        Download a professional PDF report of your transactions for any period.
        It includes your totals, net balance, and every transaction in the
        selected range.
      </p>

      <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">
            Report period
          </p>
          {ready && resolution.ok && (
            <p className="text-xs text-slate-400">
              {filtered.length}{" "}
              {filtered.length === 1 ? "transaction" : "transactions"}
            </p>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1 rounded-2xl bg-navy-950/40 p-1 ring-1 ring-white/10">
          {RANGE_PRESETS.map((item) => (
            <button
              key={item.value}
              type="button"
              title={item.full}
              onClick={() => handlePresetChange(item.value)}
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
            onClick={() => handlePresetChange("custom")}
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

        {preset === "custom" && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="export-start"
                className="text-xs font-medium text-slate-400"
              >
                From
              </label>
              <input
                id="export-start"
                type="date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(event) => {
                  setCustomStart(event.target.value);
                  clearStatus();
                }}
                className={`mt-1.5 ${dateFieldClass}`}
              />
            </div>
            <div>
              <label
                htmlFor="export-end"
                className="text-xs font-medium text-slate-400"
              >
                To
              </label>
              <input
                id="export-end"
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(event) => {
                  setCustomEnd(event.target.value);
                  clearStatus();
                }}
                className={`mt-1.5 ${dateFieldClass}`}
              />
            </div>
          </div>
        )}

        {resolution.ok && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="shrink-0 text-xs text-slate-400">
              {resolution.report.label}
            </p>
            <p className="truncate text-xs font-medium text-slate-200">
              {resolution.report.detail}
            </p>
          </div>
        )}
      </div>

      {ready && resolution.ok && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">
              Income
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-brand-300 sm:text-sm">
              {formatCurrency(summary.income)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">
              Expenses
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-rose-300 sm:text-sm">
              {formatCurrency(summary.expenses)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">
              Net
            </p>
            <p
              className={`mt-0.5 truncate text-xs font-semibold sm:text-sm ${
                summary.net >= 0 ? "text-white" : "text-rose-300"
              }`}
            >
              {formatCurrency(summary.net)}
            </p>
          </div>
        </div>
      )}

      {!ready && (
        <p className="mt-4 text-sm text-slate-400">Loading your transactions…</p>
      )}

      {rangeError && (
        <p className="mt-4 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {rangeError}
        </p>
      )}

      {empty && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-white/5 px-4 py-2.5 text-sm text-slate-300 ring-1 ring-white/10">
          <Icon name="calendar" size={15} className="shrink-0 text-slate-400" />
          {resolution.ok && resolution.report.range
            ? "No transactions in this date range. Try a different period."
            : "No transactions to export yet. Add one from the dashboard first."}
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
          {error}
        </p>
      )}

      {downloaded && !error && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm text-brand-200 ring-1 ring-brand-400/20">
          <Icon name="trendUp" size={15} />
          PDF report downloaded
        </p>
      )}

      <button
        type="button"
        onClick={handleExport}
        disabled={!canExport}
        aria-busy={pending}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon name="download" size={17} />
        {pending ? "Preparing PDF…" : "Export PDF"}
      </button>
    </section>
  );
}

function BudgetSettingsCard({ className = "" }: { className?: string }) {
  return (
    <section
      className={`glass animate-fade-up rounded-3xl p-6 ${className}`}
      style={{ animationDelay: "240ms" }}
    >
      <CardHeader
        icon="target"
        title="Budget settings"
        subtitle="Monthly limits and category budgets"
      />

      <p className="mt-5 text-sm leading-relaxed text-slate-300">
        Manage your overall monthly budget and per-category limits from the
        Budgets page.
      </p>

      <Link
        href="/budgets"
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
      >
        <Icon name="sliders" size={17} />
        Open budget settings
      </Link>
    </section>
  );
}

export default function SettingsView({ email }: { email: string | null }) {
  return (
    <>
      <header className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-center sm:justify-between lg:pl-0">
        <div>
          <p className="text-sm text-slate-400">Manage your account</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Settings
          </h1>
        </div>

        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-400/15 text-brand-300">
            <Icon name="sliders" size={18} />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] text-slate-400">Signed in as</p>
            <p className="max-w-56 truncate text-sm font-semibold text-white">
              {email ?? "Unknown user"}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AccountCard email={email} />
        <ChangePasswordCard email={email} />
        <DataCard email={email} />
        <BudgetSettingsCard />
      </div>
    </>
  );
}
