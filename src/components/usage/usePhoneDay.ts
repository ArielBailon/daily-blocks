"use client";

import { useCallback, useEffect, useState } from "react";
import type { UsageDayDto } from "@/lib/usage/days";
import type { UsageRulesDto } from "@/lib/usage/rules";
import type { UsageRule } from "@/lib/validation/usage";

const POLL_MS = 60_000;
const TIMEOUT_MS = 15_000;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${path} responded ${res.status}`);
  return (await res.json()) as T;
}

type State = {
  dateKey: string;
  // The server's answer and, by this browser's clock, when it came.
  loaded: { day: UsageDayDto; at: number } | null;
  // The last time it was read, also when that failed: the age grows with it.
  now: number;
  failed: boolean;
};

// The phone's day as the server has it, read while `enabled`: today every
// minute while the page is visible, a past day once.
export function usePhoneDay(dateKey: string, isToday: boolean, enabled: boolean) {
  const [state, setState] = useState<State>({ dateKey, loaded: null, now: 0, failed: false });
  // Null until they are read; they only give each app its color.
  const [rules, setRules] = useState<UsageRule[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  const current = state.dateKey === dateKey ? state : null;
  const active = enabled && (isToday || !current?.loaded);

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let running = false;
    let cancelled = false;

    async function run() {
      timer = null;
      if (cancelled || running || document.hidden) return;
      running = true;
      try {
        const day = await getJson<UsageDayDto>(`/api/usage/days/${dateKey}`);
        const at = Date.now();
        if (!cancelled) setState({ dateKey, loaded: { day, at }, now: at, failed: false });
      } catch {
        if (cancelled) return;
        setState((s) => ({
          dateKey,
          loaded: s.dateKey === dateKey ? s.loaded : null,
          now: Date.now(),
          failed: true,
        }));
      } finally {
        running = false;
        if (!cancelled && !document.hidden) timer = setTimeout(run, POLL_MS);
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
  }, [active, dateKey, attempt]);

  const needsRules = enabled && rules === null;
  useEffect(() => {
    if (!needsRules) return;
    let cancelled = false;
    getJson<UsageRulesDto>("/api/usage/rules").then(
      (dto) => {
        if (!cancelled) setRules(dto.rules);
      },
      // Without rules the apps show without a color.
      () => {}
    );
    return () => {
      cancelled = true;
    };
  }, [needsRules]);

  const retry = useCallback(() => {
    setState((s) => ({ ...s, failed: false }));
    setAttempt((n) => n + 1);
  }, []);

  const phone = current?.loaded?.day.phone ?? null;
  return {
    loaded: current?.loaded != null,
    failed: current?.failed ?? false,
    phone,
    // Server times among themselves, plus the time passed here since the answer.
    ageMs:
      current?.loaded && phone
        ? Date.parse(current.loaded.day.serverNow) -
          Date.parse(phone.measuredAt) +
          (current.now - current.loaded.at)
        : 0,
    rules,
    retry,
  };
}
