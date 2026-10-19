"use client";

import { useSyncExternalStore } from "react";
import { toIsoDate } from "@/lib/data";

let cached: string | null = null;

function getSnapshot(): string {
  if (cached === null) {
    cached = toIsoDate(new Date());
  }
  return cached;
}

function getServerSnapshot(): string {
  return "";
}

function subscribe(): () => void {
  return () => {};
}

export function useToday(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
