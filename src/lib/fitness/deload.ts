// Deload detector (34d). Pure: dates are YYYY-MM-DD keys, no clock.

import { addDays, daysBetween, weekStart } from "./week";

const MIN_STALLED = 3;
const READINESS_DAYS = 14;
const MIN_CHECKS = 3;
const READINESS_LIMIT = 2;
const QUIET_DAYS_AFTER = 21;

// One readiness check as a 1..5 score where higher is better: pain is inverted.
export function readinessScore(r: { sleep: number; energy: number; pain: number }): number {
  return (r.sleep + r.energy + (6 - r.pain)) / 3;
}

// Monday of the ISO week after `today`.
export const nextWeekStart = (today: string) => addDays(weekStart(today), 7);

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-ES");

export type DeloadSignal = { kind: "suggest"; reasons: string[]; startDate: string } | { kind: "none" };

export function deloadSignal(input: {
  today: string;
  stalled: string[]; // names of routine exercises the engine marks STALLED
  checks: { date: string; score: number }[]; // completed sessions with a readiness check
  weeks: { startDate: string }[]; // existing deload weeks (Mondays)
}): DeloadSignal {
  const { today, stalled, checks, weeks } = input;

  // Quiet while one is scheduled or running, and for 21 days after it ends.
  const quiet = weeks.some((w) => daysBetween(addDays(w.startDate, 6), today) <= QUIET_DAYS_AFTER);
  if (quiet) return { kind: "none" };

  const reasons: string[] = [];
  if (stalled.length >= MIN_STALLED) {
    reasons.push(`${stalled.length} ejercicios estancados: ${stalled.join(", ")}`);
  }

  const recent = checks.filter((c) => {
    const age = daysBetween(c.date, today);
    return age >= 0 && age < READINESS_DAYS;
  });
  if (recent.length >= MIN_CHECKS) {
    const avg = recent.reduce((sum, c) => sum + c.score, 0) / recent.length;
    if (avg <= READINESS_LIMIT + 1e-9) {
      reasons.push(`Estado medio ${oneDecimal(avg)} en las últimas 2 semanas (${recent.length} checks)`);
    }
  }

  return reasons.length > 0 ? { kind: "suggest", reasons, startDate: nextWeekStart(today) } : { kind: "none" };
}
