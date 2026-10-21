import { Suspense } from "react";
import type { Metadata } from "next";
import Sidebar from "@/components/sidebar";
import SettingsView from "@/components/settings-view";
import { getCurrentUserEmail } from "@/lib/auth/current-user";

export const metadata: Metadata = {
  title: "Settings — PocketTrack",
  description: "Manage your account, security, and data exports.",
};

function SettingsSkeleton() {
  return (
    <>
      <div className="flex flex-col gap-4 pl-14 sm:flex-row sm:items-center sm:justify-between lg:pl-0">
        <div>
          <div className="h-4 w-32 animate-pulse rounded-full bg-white/5" />
          <div className="mt-2 h-9 w-40 animate-pulse rounded-2xl bg-white/5" />
        </div>
        <div className="glass h-[68px] w-64 animate-pulse rounded-2xl" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[0, 1, 2, 3].map((card) => (
          <div
            key={card}
            className="glass h-72 animate-pulse rounded-3xl p-6"
          />
        ))}
      </div>
    </>
  );
}

async function SettingsUser() {
  const email = await getCurrentUserEmail();

  return <SettingsView email={email} />;
}

export default function SettingsPage() {
  return (
    <div className="min-h-screen lg:pl-72">
      <Sidebar />

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Suspense fallback={<SettingsSkeleton />}>
          <SettingsUser />
        </Suspense>
      </main>
    </div>
  );
}
