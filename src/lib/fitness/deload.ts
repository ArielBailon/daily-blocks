// Deload detector (34d). Pure: dates are YYYY-MM-DD keys, no clock.

import { addDays, daysBetween, weekStart } from "./week";

const MIN_STALLED = 3;
const READINESS_DAYS = 14;
const MIN_CHECKS = 3;
const READINESS_LIMIT = 2;
const QUIET_DAYS_AFTER = 21;
// Elbow pain above this (0..10) in the last READINESS_DAYS suggests a deload.
const ELBOW_LIMIT = 3;
// Weeks with at least MIN_WEEK_SESSIONS completed sessions since the last
// deload (or ever) that suggest one.
const TRAINING_WEEKS = 6;
const MIN_WEEK_SESSIONS = 3;

// One readiness check as a 1..5 score where higher is better: pain is inverted.
export function readinessScore(r: { sleep: number; energy: number; pain: number }): number {
  return (r.sleep + r.energy + (6 - r.pain)) / 3;
}

// Monday of the ISO week after `today`.
export const nextWeekStart = (today: string) => addDays(weekStart(today), 7);

// Whether a date falls in one of the deload weeks (Monday to Sunday). Sessions in
// them are not progression history (F-09): the next weight starts from before.
export const inDeloadWeek = (date: string, weeks: { startDate: string }[]) =>
  weeks.some((w) => w.startDate <= date && date <= addDays(w.startDate, 6));

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-ES");

export type DeloadSignal = { kind: "suggest"; reasons: string[]; startDate: string } | { kind: "none" };

export function deloadSignal(input: {
  today: string;
  stalled: string[]; // names of routine exercises the engine marks STALLED
  checks: { date: string; score: number }[]; // completed sessions with a readiness check
  weeks: { startDate: string }[]; // existing deload weeks (Mondays)
  sessions: { date: string; elbowPain: number | null }[]; // completed sessions
}): DeloadSignal {
  const { today, stalled, checks, weeks, sessions } = input;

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

  const elbow = sessions
    .filter((s) => {
      const age = daysBetween(s.date, today);
      return age >= 0 && age < READINESS_DAYS && s.elbowPain !== null;
    })
    .map((s) => s.elbowPain!);
  const worstElbow = elbow.length > 0 ? Math.max(...elbow) : null;
  if (worstElbow !== null && worstElbow > ELBOW_LIMIT) {
    reasons.push(`Dolor de codo de ${worstElbow}/10 en las últimas 2 semanas`);
  }

  // Training weeks since the last deload ended (all history when there is none).
  const lastEnd = weeks.map((w) => addDays(w.startDate, 6)).sort().at(-1);
  const perWeek = new Map<string, number>();
  for (const s of sessions) {
    if (s.date > today || (lastEnd !== undefined && s.date <= lastEnd)) continue;
    const monday = weekStart(s.date);
    perWeek.set(monday, (perWeek.get(monday) ?? 0) + 1);
  }
  const trainingWeeks = [...perWeek.values()].filter((n) => n >= MIN_WEEK_SESSIONS).length;
  if (trainingWeeks >= TRAINING_WEEKS) {
    reasons.push(`${trainingWeeks} semanas de entrenamiento sin descarga`);
  }

  return reasons.length > 0 ? { kind: "suggest", reasons, startDate: nextWeekStart(today) } : { kind: "none" };
}
