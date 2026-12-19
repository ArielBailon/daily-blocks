import { createHash } from "node:crypto";
import type { CategorizeRule } from "@/lib/activitywatch/categories";
import { APP_RULES } from "@/lib/activitywatch/kairos-rules";
import type { PeriodSummary } from "@/lib/activitywatch/summary";
import type { UsageApp, UsageCategory, UsageRule } from "@/lib/validation/usage";

// The PC upload (46b): pure pieces of scripts/usage-upload.ts. Totals only:
// a PeriodSummary's appDetails (window titles) never reach a body.

const MAX_ITEMS = 500;
const MAX_APP_NAME = 200;
const MAX_PATH_PARTS = 10;
const MAX_PATH_PART = 100;

export type PcDayBody = {
  measuredAt: string;
  totalSeconds: number;
  unlocks: null;
  apps: UsageApp[];
  categories: UsageCategory[];
};

export type RulesBody = { rules: UsageRule[] };

const isValidPath = (path: string[]) =>
  path.length >= 1 &&
  path.length <= MAX_PATH_PARTS &&
  path.every((part) => part.length >= 1 && part.length <= MAX_PATH_PART);

// One day from summarizePeriod, cut to the 46a limits so one odd ActivityWatch
// entry never fails the whole upload. The summary is already longest first.
export function buildDayBody(summary: PeriodSummary, measuredAt: Date): PcDayBody {
  return {
    measuredAt: measuredAt.toISOString(),
    totalSeconds: Math.round(summary.activeSeconds),
    unlocks: null,
    apps: summary.apps
      .filter(({ app }) => app.length > 0)
      .slice(0, MAX_ITEMS)
      .map(({ app, seconds }) => ({ name: app.slice(0, MAX_APP_NAME), seconds: Math.round(seconds) })),
    categories: summary.categories
      .filter(({ path }) => isValidPath(path))
      .slice(0, MAX_ITEMS)
      .map(({ path, seconds }) => ({ path: [...path], seconds: Math.round(seconds) })),
  };
}

// ActivityWatch's rules plus Kairos' app rules, for the phone. Kairos' go last:
// among rules of the same depth the phone takes the later one.
export function buildRulesBody(rules: CategorizeRule[]): RulesBody {
  return {
    rules: [...rules, ...APP_RULES].map(([path, rule]) => ({
      path: [...path],
      regex: rule.regex,
      ignoreCase: rule.ignore_case ?? false,
    })),
  };
}

// What changed, not when it was measured: measuredAt is left out.
export function fingerprint(body: PcDayBody | RulesBody): string {
  const content = "measuredAt" in body ? { ...body, measuredAt: undefined } : body;
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export type UploadState = {
  url: string;
  days: Record<string, string>;
  rules: string | null;
};

export function emptyState(url: string): UploadState {
  return { url, days: {}, rules: null };
}

// A saved file for another server, or one that is unreadable, starts empty:
// at worst everything is uploaded again.
export function readState(raw: unknown, url: string): UploadState {
  if (typeof raw !== "object" || raw === null) return emptyState(url);
  const { url: savedUrl, days, rules } = raw as Record<string, unknown>;
  if (savedUrl !== url) return emptyState(url);
  const cleanDays: Record<string, string> = {};
  if (typeof days === "object" && days !== null) {
    for (const [key, value] of Object.entries(days)) {
      if (typeof value === "string") cleanDays[key] = value;
    }
  }
  return { url, days: cleanDays, rules: typeof rules === "string" ? rules : null };
}

export function shouldUpload(saved: string | null | undefined, hash: string): boolean {
  return saved !== hash;
}

// Only the days a run can still upload (today and yesterday) are kept.
export function pruneDays(state: UploadState, keep: string[]): UploadState {
  const days: Record<string, string> = {};
  for (const key of keep) {
    if (state.days[key] !== undefined) days[key] = state.days[key];
  }
  return { ...state, days };
}
