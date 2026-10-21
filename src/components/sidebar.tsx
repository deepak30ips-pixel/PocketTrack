"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";

const nav: { label: string; icon: IconName; href?: string }[] = [
  { label: "Dashboard", icon: "grid", href: "/" },
  { label: "Transactions", icon: "wallet", href: "/transactions" },
  { label: "Expense Sheet", icon: "bag", href: "/todays-expense" },
  { label: "Budgets", icon: "target", href: "/budgets" },
  { label: "Analytics", icon: "chart", href: "/analytics" },
  { label: "Settings", icon: "sliders", href: "/settings" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="glass fixed left-4 top-4 z-30 grid h-11 w-11 place-items-center rounded-2xl text-slate-200 transition hover:text-white lg:hidden"
      >
        <Icon name="menu" />
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-navy-950/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-8 overflow-y-auto border-r border-white/5 bg-navy-900/80 p-6 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-navy-950 shadow-lg shadow-brand-500/30">
              <Icon name="wallet" size={22} />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">
                PocketTrack
              </p>
              <p className="text-xs text-slate-400">Student finance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:text-white lg:hidden"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((item) => {
            const active = item.href ? isActive(pathname, item.href) : false;

            const classes = `group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition ${
              active
                ? "bg-white/10 text-white shadow-inner shadow-white/5"
                : item.href
                  ? "text-slate-400 hover:bg-white/5 hover:text-white"
                  : "cursor-not-allowed text-slate-600"
            }`;

            const content = (
              <>
                {active && (
                  <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand-400" />
                )}
                <Icon name={item.icon} size={19} />
                <span>{item.label}</span>
                {!item.href && (
                  <span className="ml-auto text-[10px] uppercase tracking-wide text-slate-600">
                    Soon
                  </span>
                )}
              </>
            );

            if (!item.href) {
              return (
                <span key={item.label} className={classes} aria-disabled="true">
                  {content}
                </span>
              );
            }

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className={classes}
              >
                {content}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-3xl bg-gradient-to-br from-brand-500/20 to-brand-400/5 p-5 ring-1 ring-brand-400/20">
          <p className="text-sm font-medium text-white">Track smarter</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Connect your accounts to see every expense in one place.
          </p>
          <Link
            href="/connect"
            onClick={() => setOpen(false)}
            className="mt-4 block w-full rounded-xl bg-brand-400 px-3 py-2 text-center text-sm font-semibold text-navy-950 transition hover:bg-brand-300"
          >
            Get started
          </Link>
        </div>
      </aside>
    </>
  );
}
