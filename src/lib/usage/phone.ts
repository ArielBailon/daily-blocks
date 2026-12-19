import type { UsageRule } from "@/lib/validation/usage";

// The phone's usage as the web shows it (49). No server imports: the browser
// uses it.

// The usage API serves today and this many days before.
export const USAGE_WINDOW_DAYS = 7;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

// `YYYY-MM-DD` keys, both of the server's calendar.
export function isUsageDay(dateKey: string, todayKey: string): boolean {
  const days = (Date.parse(todayKey) - Date.parse(dateKey)) / DAY_MS;
  return days >= 0 && days <= USAGE_WINDOW_DAYS;
}

// The same texts as the Android app: the age in its largest whole unit.
export function updatedLabel(ageMs: number): string {
  const minutes = Math.floor(ageMs / MINUTE_MS);
  if (minutes < 1) return "Actualizado ahora";
  if (minutes < 60) return `Actualizado hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Actualizado hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Actualizado hace ${days} ${days === 1 ? "día" : "días"}`;
}

export function unlocksLabel(count: number): string {
  return `${count} ${count === 1 ? "desbloqueo" : "desbloqueos"}`;
}

const UNCATEGORIZED = ["Uncategorized"];

function matches(rule: UsageRule, name: string): boolean {
  try {
    return new RegExp(rule.regex, rule.ignoreCase ? "i" : "").test(name);
  } catch {
    return false;
  }
}

// An app's category by its name, as the Android app does it: the deepest rule
// wins and, among equals, the later one.
export function categorizeName(name: string, rules: UsageRule[]): string[] {
  let best: UsageRule | null = null;
  for (const rule of rules) {
    if (rule.path.length >= (best?.path.length ?? 0) && matches(rule, name)) best = rule;
  }
  return best?.path ?? UNCATEGORIZED;
}
