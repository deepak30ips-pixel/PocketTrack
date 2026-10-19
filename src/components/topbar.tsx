import { Suspense } from "react";
import AccountMenuServer from "@/components/account-menu-server";
import { Icon } from "@/components/icons";

export default function Topbar() {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="pl-14 lg:pl-0">
        <p className="text-sm text-slate-400">Welcome back</p>
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Hi Alex, here&apos;s your money at a glance
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="glass flex flex-1 items-center gap-2 rounded-2xl px-4 py-2.5 sm:flex-none">
          <Icon name="search" size={18} className="text-slate-400" />
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search transactions"
            className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-500 sm:w-56"
          />
        </div>

        <button
          type="button"
          aria-label="Notifications"
          className="glass relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-slate-300 transition hover:text-white"
        >
          <Icon name="bell" size={19} />
          <span className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-brand-400" />
        </button>

        <Suspense
          fallback={
            <div className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-white/5" />
          }
        >
          <AccountMenuServer />
        </Suspense>
      </div>
    </header>
  );
}
