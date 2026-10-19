"use client";

import { useSyncExternalStore } from "react";
import { monthKey } from "@/lib/data";

let cached: string | null = null;

function getSnapshot(): string {
  if (cached === null) {
    cached = monthKey(new Date());
  }
  return cached;
}

function getServerSnapshot(): string {
  return "";
}

function subscribe(): () => void {
  return () => {};
}

export function useCurrentMonth(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
