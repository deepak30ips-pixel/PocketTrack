"use client";

import { useRef, type MouseEvent } from "react";
import { Icon, type IconName } from "@/components/icons";

type StatCardProps = {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down";
  icon: IconName;
  delay?: number;
  className?: string;
};

export default function StatCard({
  label,
  value,
  change,
  trend,
  icon,
  delay = 0,
  className = "",
}: StatCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(event: MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    el.style.setProperty("--ry", `${((x / rect.width) - 0.5) * 12}deg`);
    el.style.setProperty("--rx", `${(0.5 - y / rect.height) * 12}deg`);
    el.style.setProperty("--mx", `${(x / rect.width) * 100}%`);
    el.style.setProperty("--my", `${(y / rect.height) * 100}%`);
  }

  function handleLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }

  const positive = trend !== "down";

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ animationDelay: `${delay}ms` }}
      className={`tilt shine glass animate-fade-up relative rounded-3xl p-5 ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/5 text-brand-300 ring-1 ring-white/10">
          <Icon name={icon} />
        </span>
        {change ? (
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              positive
                ? "bg-brand-400/15 text-brand-300"
                : "bg-rose-400/15 text-rose-300"
            }`}
          >
            <Icon name={positive ? "trendUp" : "trendDown"} size={14} />
            {change}
          </span>
        ) : null}
      </div>

      <p className="mt-5 text-2xl font-semibold tracking-tight text-white">
        {value}
      </p>
      <p className="mt-1 text-sm text-slate-400">{label}</p>
    </div>
  );
}
