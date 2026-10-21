import { Suspense } from "react";
import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import TodaysExpenseView from "@/components/todays-expense-view";
import { getCurrentUserEmail } from "@/lib/auth/current-user";

export const metadata: Metadata = {
  title: "Expense Sheet — PocketTrack",
  description: "Track spending for each outing and export its report.",
};

function TodaysExpenseSkeleton() {
  return (
    <>
      <div className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-end sm:justify-between lg:pl-0">
        <div>
          <div className="h-4 w-48 animate-pulse rounded-full bg-white/5" />
          <div className="mt-2 h-9 w-56 animate-pulse rounded-2xl bg-white/5" />
        </div>
        <div className="glass h-[68px] w-40 animate-pulse rounded-2xl" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass h-96 animate-pulse rounded-3xl p-6" />
        <div className="glass h-96 animate-pulse rounded-3xl p-6" />
      </div>

      <div className="glass mt-6 h-72 animate-pulse rounded-3xl p-6" />
    </>
  );
}

async function TodaysExpenseUser() {
  const email = await getCurrentUserEmail();

  return <TodaysExpenseView email={email} />;
}

export default function TodaysExpensePage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Suspense fallback={<TodaysExpenseSkeleton />}>
          <TodaysExpenseUser />
        </Suspense>
      </main>
    </div>
  );
}
