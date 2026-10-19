"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

export default function AccountMenu({ email }: { email: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const initial = email ? email.charAt(0).toUpperCase() : "U";

  return (
    <div className="flex items-center gap-2">
      <div
        title={email ?? "Signed in"}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 font-semibold text-navy-950"
      >
        {initial}
      </div>
      <button
        type="button"
        aria-label="Sign out"
        title="Sign out"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            try {
              // Signs out through the shared browser client so the provider
              // receives SIGNED_OUT and clears the previous user's data.
              await createClient().auth.signOut();
            } finally {
              router.push("/login");
              router.refresh();
            }
          })
        }
        className="glass grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-slate-300 transition hover:text-white disabled:opacity-60"
      >
        <Icon name="logout" size={19} />
      </button>
    </div>
  );
}
