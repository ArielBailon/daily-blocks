"use client";

import { useEffect, useState } from "react";
import { SUMMARY_POLL_MS } from "@/lib/activitywatch/config";
import { dayRange } from "@/lib/activitywatch/day";
import type { PeriodSummary } from "@/lib/activitywatch/summary";
import { useActivityWatch } from "./ActivityWatchProvider";

// Finished days can no longer change: query them once per tab.
const finishedDays = new Map<string, PeriodSummary>();

// The PC's day from ActivityWatch, refreshed every minute while it is today.
// Null while loading or when ActivityWatch is not connected.
export function useDaySummary(dateKey: string): PeriodSummary | null {
  const { status, query } = useActivityWatch();
  const [state, setState] = useState<{ dateKey: string; summary: PeriodSummary | null }>({
    dateKey,
    summary: null,
  });

  useEffect(() => {
    if (status !== "connected") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let running = false;
    let cancelled = false;

    async function run() {
      timer = null;
      if (cancelled || running || document.hidden) return;
      running = true;
      let finished = false;
      try {
        const range = dayRange(dateKey, Date.now());
        if (!range) {
          finished = true;
          setState({ dateKey, summary: null });
          return;
        }
        finished = range.finished;
        const cached = finishedDays.get(range.period);
        if (cached) {
          setState({ dateKey, summary: cached });
          return;
        }
        const results = await query([range.period]);
        // On failure the provider turns unavailable, which hides the panel.
        if (cancelled || !results) return;
        if (range.finished) finishedDays.set(range.period, results[0]);
        setState({ dateKey, summary: results[0] });
      } finally {
        running = false;
        if (!cancelled && !finished && !document.hidden) {
          timer = setTimeout(run, SUMMARY_POLL_MS);
        }
      }
    }

    const onVisibility = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!document.hidden) void run();
    };

    const first = setTimeout(onVisibility, 0);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(first);
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [status, dateKey, query]);

  return status === "connected" && state.dateKey === dateKey ? state.summary : null;
}
