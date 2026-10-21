import { Suspense } from "react";
import AccountMenuServer from "@/components/account-menu-server";
import NotificationsBellServer from "@/components/notifications-bell-server";
import TopbarGreetingServer from "@/components/topbar-greeting-server";
import TopbarSearch from "@/components/topbar-search";

// Placeholder shown while the signed-in user's name is being read.
function GreetingSkeleton() {
  return (
    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
      <span className="inline-block h-7 w-40 animate-pulse rounded-xl bg-white/5 align-middle" />
    </h1>
  );
}

export default function Topbar() {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="pl-14 lg:pl-0">
        <p className="text-sm text-slate-400">Welcome back</p>
        <Suspense fallback={<GreetingSkeleton />}>
          <TopbarGreetingServer />
        </Suspense>
      </div>

      <div className="flex items-center gap-3">
        <TopbarSearch />

        <Suspense
          fallback={
            <div className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-white/5" />
          }
        >
          <NotificationsBellServer />
        </Suspense>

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
