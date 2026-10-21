"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import {
  CONNECTABLE_PROVIDERS,
  NEVER_COLLECTED,
  NEXT_STEPS,
  connectionHeadline,
  getConnectionStatus,
} from "@/lib/connect-status";

export default function ConnectAccountsView() {
  const status = getConnectionStatus();
  const headline = connectionHeadline(status);

  return (
    <>
      <div className="pl-14 lg:pl-0">
        <p className="text-sm text-slate-400">Track smarter</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {headline}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          PocketTrack imports your data only with your permission. A bank
          connection would let you review and import transactions from your
          bank through a regulated third-party aggregator — the bank itself
          never shares your credentials with PocketTrack.
        </p>
      </div>

      {/* Honest current status — never a fake connected account. */}
      <section
        aria-labelledby="connection-status-heading"
        className="glass mt-8 rounded-3xl p-6"
      >
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/20">
            <Icon name="wallet" size={22} />
          </div>
          <div className="min-w-0">
            <h2
              id="connection-status-heading"
              className="text-base font-semibold text-white"
            >
              Current status
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              {status.status === "no-provider-available"
                ? "No bank or financial-data provider is integrated with PocketTrack right now, so there are no connected accounts to show. We will not display simulated balances or pretend an account was linked."
                : "Choose a provider below to begin a consent-based connection."}
            </p>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-slate-500">Providers available</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {status.availableCount}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Accounts connected</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {status.connectedCount}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Manual tracking</dt>
                <dd className="mt-0.5 font-medium text-emerald-300">
                  Fully working
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {CONNECTABLE_PROVIDERS.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-5">
            <p className="text-sm font-medium text-white">
              Supported providers: none yet
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Connecting an account requires a licensed open-banking or
              account-aggregator integration (for example Plaid, TrueLayer, or
              an India Account Aggregator such as Finvu or Setu) with issued
              API credentials and a user-consent flow. PocketTrack has none of
              these installed, so there is nothing real to connect to today.
              This page will offer genuine providers only once one is
              integrated — we will never invent one.
            </p>
          </div>
        )}
      </section>

      {/* What connecting would mean, and what it never means. */}
      <section
        aria-labelledby="security-heading"
        className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <div className="glass rounded-3xl p-6">
          <h2
            id="security-heading"
            className="text-base font-semibold text-white"
          >
            How a real connection would work
          </h2>
          <ol className="mt-4 space-y-4 text-sm leading-relaxed text-slate-300">
            <li className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/5 text-[11px] font-semibold text-brand-300">
                1
              </span>
              <span>
                You pick your bank inside a consent screen hosted by a
                regulated aggregator, not by PocketTrack.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/5 text-[11px] font-semibold text-brand-300">
                2
              </span>
              <span>
                The aggregator requests <em>read-only</em> access to your
                transaction history. No provider would ever be able to move
                money.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/5 text-[11px] font-semibold text-brand-300">
                3
              </span>
              <span>
                Imported transactions would land in your PocketTrack list for
                review, and you could disconnect at any time.
              </span>
            </li>
          </ol>
        </div>

        <div className="glass rounded-3xl p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Icon name="lock" size={18} className="text-brand-300" />
            What PocketTrack never asks for
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Even when a provider integration exists, you would authenticate
            with the provider or your bank directly. PocketTrack must never
            receive:
          </p>
          <ul className="mt-4 space-y-2.5">
            {NEVER_COLLECTED.map((item) => (
              <li
                key={item}
                className="flex items-center gap-3 text-sm text-slate-300"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400"
                />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            If any screen ever asked you for one of these in the name of
            PocketTrack, it would be fraudulent — close it and tell us.
          </p>
        </div>
      </section>

      {/* Real things the user can do right now. */}
      <section aria-labelledby="next-steps-heading" className="mt-10">
        <h2
          id="next-steps-heading"
          className="text-base font-semibold text-white"
        >
          Track smarter today
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Manual tracking is a full feature, not a placeholder — everything
          below works with zero connected accounts.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {NEXT_STEPS.map((step) => (
            <Link
              key={step.id}
              href={step.href}
              className="glass group rounded-3xl p-5 transition hover:bg-white/[0.06] hover:ring-brand-400/30"
            >
              <div className="flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/20">
                  <Icon name={step.icon} size={19} />
                </div>
                <Icon
                  name="arrowUpRight"
                  size={17}
                  className="text-slate-600 transition group-hover:text-brand-300"
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-white">
                {step.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {step.description}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
