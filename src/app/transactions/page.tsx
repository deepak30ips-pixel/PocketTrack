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
        <TransactionsView />
      </main>
    </div>
  );
}
