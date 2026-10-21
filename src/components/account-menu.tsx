"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

// The only profile detail we have is the sign-in email, so the display name
// is derived from its local part — nothing is invented or stored.
function displayNameFrom(email: string | null): string | null {
  if (!email) return null;
  const local = email.split("@")[0].trim();
  if (local === "") return null;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export default function AccountMenu({ email }: { email: string | null }) {
  const router = useRouter();
  const [signOutPending, startSignOut] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const initial = email ? email.charAt(0).toUpperCase() : "U";
  const name = displayNameFrom(email);

  useEffect(() => {
    if (!menuOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function handleSignOut() {
    startSignOut(async () => {
      try {
        // Signs out through the shared browser client so the provider
        // receives SIGNED_OUT and clears the previous user's data.
        await createClient().auth.signOut();
      } finally {
        router.push("/login");
        router.refresh();
      }
    });
  }

  return (
    <div ref={rootRef} className="flex items-center gap-2">
      <div className="relative">
        <button
          type="button"
          aria-label={email ? `Account menu for ${email}` : "Account menu"}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((value) => !value)}
          title={email ?? "Signed in"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 font-semibold text-navy-950 transition hover:brightness-110"
        >
          {initial}
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Account"
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-2xl border border-white/10 bg-navy-900/95 shadow-2xl shadow-navy-950/60 backdrop-blur-xl"
          >
            <div className="border-b border-white/10 px-4 py-3">
              <p className="truncate text-sm font-semibold text-white">
                {name ?? "PocketTrack user"}
              </p>
              <p className="truncate text-xs text-slate-400">
                {email ?? "Signed in"}
              </p>
            </div>

            <div className="py-1">
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                <Icon name="sliders" size={17} />
                Settings
              </Link>
              <button
                type="button"
                role="menuitem"
                disabled={signOutPending}
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-300 transition hover:bg-white/5 hover:text-white disabled:opacity-60"
              >
                <Icon name="logout" size={17} />
                {signOutPending ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        aria-label="Sign out"
        title="Sign out"
        disabled={signOutPending}
        onClick={handleSignOut}
        className="glass grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-slate-300 transition hover:text-white disabled:opacity-60"
      >
        <Icon name="logout" size={19} />
      </button>
    </div>
  );
}
