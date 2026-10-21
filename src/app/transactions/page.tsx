import { Suspense } from "react";
import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import TransactionsView from "@/components/transactions-view";

export const metadata: Metadata = {
  title: "Transactions — PocketTrack",
  description: "Add, review, and manage your student income and expenses.",
};

export default function TransactionsPage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Suspense
          fallback={
            <>
              <div className="h-4 w-32 animate-pulse rounded-full bg-white/5" />
              <div className="mt-2 h-9 w-48 animate-pulse rounded-2xl bg-white/5" />
              <div className="mt-6 h-64 animate-pulse rounded-3xl bg-white/5" />
            </>
          }
        >
          <TransactionsView />
        </Suspense>
      </main>
    </div>
  );
}
