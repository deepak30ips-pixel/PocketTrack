import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import ConnectAccountsView from "@/components/connect-accounts-view";

export const metadata: Metadata = {
  title: "Connect accounts — PocketTrack",
  description:
    "See what connecting a bank account would involve, and track smarter with PocketTrack's manual tools today.",
};

export default function ConnectPage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <ConnectAccountsView />
      </main>
    </div>
  );
}
