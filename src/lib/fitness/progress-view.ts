// Pure rules of the Progreso screen (42), shared by the page and
// GET /api/fitness/progress. No database access, so they are tested directly.

import { parseDateKey } from "@/lib/date";
import { weekStart } from "./week";

// Any day of a past week selects that week; missing, invalid or future input
// falls back to the current week. Both weeks are Mondays (YYYY-MM-DD).
export function resolveWeek(raw: string | null | undefined, currentWeek: string): string {
  if (!raw || !parseDateKey(raw)) return currentWeek;
  const week = weekStart(raw);
  return week > currentWeek ? currentWeek : week;
}

// Most sessions first, then by Spanish name.
export function sortByActivity<T extends { name: string; sessions: unknown[] }>(
  exercises: T[]
): T[] {
  return [...exercises].sort(
    (a, b) =>
      b.sessions.length - a.sessions.length || a.name.localeCompare(b.name, "es")
  );
}
