import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import AnalyticsView from "@/components/analytics-view";

export const metadata: Metadata = {
  title: "Analytics — PocketTrack",
  description:
    "Explore income vs expenses, category spending, savings, and monthly trends.",
};

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <AnalyticsView />
      </main>
    </div>
  );
}
