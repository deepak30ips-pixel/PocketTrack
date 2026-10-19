import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import BudgetsView from "@/components/budgets-view";

export const metadata: Metadata = {
  title: "Budgets — PocketTrack",
  description: "Set a monthly budget, configure category limits, and track progress.",
};

export default function BudgetsPage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <BudgetsView />
      </main>
    </div>
  );
}
