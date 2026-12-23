// Deload week state (34d): the scheduled or running week, else the detector's
// suggestion. Reads Prisma; the decision itself is the pure deloadSignal.

import { Prisma } from "@/generated/prisma/client";
import { parseDateKey, toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { deloadSignal, nextWeekStart, readinessScore } from "./deload";
import { loadRoutineStatus, type RoutineExerciseStatus } from "./routine-status";
import { addDays, localDateKey } from "./week";

export type DeloadState =
  | { kind: "none" }
  | { kind: "suggest"; reasons: string[]; startDate: string }
  | { kind: "scheduled" | "running"; id: number; startDate: string; endDate: string };

// The week (if any) whose Monday..Sunday contains `dateKey`.
export async function deloadWeekFor(dateKey: string) {
  const date = parseDateKey(dateKey)!;
  return prisma.deloadWeek.findFirst({
    where: { startDate: { lte: date, gte: parseDateKey(addDays(dateKey, -6))! } },
  });
}

// Scheduled (starts later) or running (contains today) week.
async function currentWeek(today: string) {
  return prisma.deloadWeek.findFirst({
    where: { startDate: { gte: parseDateKey(addDays(today, -6))! } },
    orderBy: { startDate: "asc" },
  });
}

// `routineStatus`: pass it when the caller already loads it (progression-status),
// so it is not read twice.
export async function loadDeloadState(
  today = localDateKey(),
  routineStatus?: Promise<RoutineExerciseStatus[]>
): Promise<DeloadState> {
  const week = await currentWeek(today);
  if (week) {
    const startDate = toDateKey(week.startDate);
    return {
      kind: startDate > today ? "scheduled" : "running",
      id: week.id,
      startDate,
      endDate: addDays(startDate, 6),
    };
  }

  const [weeks, routine, checked, completed] = await Promise.all([
    prisma.deloadWeek.findMany({ select: { startDate: true } }),
    routineStatus ?? loadRoutineStatus(),
    prisma.workoutSession.findMany({
      where: {
        status: "COMPLETED",
        date: { gte: parseDateKey(addDays(today, -13))!, lte: parseDateKey(today)! },
        readinessSleep: { not: null },
        readinessEnergy: { not: null },
        readinessPain: { not: null },
      },
      select: { date: true, readinessSleep: true, readinessEnergy: true, readinessPain: true },
    }),
    // Every completed session: training weeks and recent elbow pain.
    prisma.workoutSession.findMany({
      where: { status: "COMPLETED", date: { lte: parseDateKey(today)! } },
      select: { date: true, elbowPain: true },
    }),
  ]);
  return deloadSignal({
    today,
    stalled: routine.filter((x) => x.suggestion.status === "STALLED").map((x) => x.name),
    weeks: weeks.map((w) => ({ startDate: toDateKey(w.startDate) })),
    checks: checked.map((s) => ({
      date: toDateKey(s.date),
      score: readinessScore({ sleep: s.readinessSleep!, energy: s.readinessEnergy!, pain: s.readinessPain! }),
    })),
    sessions: completed.map((s) => ({ date: toDateKey(s.date), elbowPain: s.elbowPain })),
  });
}

export type ScheduleResult =
  | { ok: true; created: boolean; id: number; startDate: string }
  | { ok: false; reason: "conflict" };

// Schedules next week's deload. Idempotent for that Monday; any other
// scheduled or running week is a conflict.
export async function scheduleDeload(today = localDateKey()): Promise<ScheduleResult> {
  const startDate = nextWeekStart(today);
  const existing = await currentWeek(today);
  if (existing) {
    const key = toDateKey(existing.startDate);
    return key === startDate
      ? { ok: true, created: false, id: existing.id, startDate }
      : { ok: false, reason: "conflict" };
  }
  try {
    const row = await prisma.deloadWeek.create({ data: { startDate: parseDateKey(startDate)! } });
    return { ok: true, created: true, id: row.id, startDate };
  } catch (error) {
    // Lost a race to the same Monday: return the row that won.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const row = await prisma.deloadWeek.findUnique({ where: { startDate: parseDateKey(startDate)! } });
      if (row) return { ok: true, created: false, id: row.id, startDate };
    }
    throw error;
  }
}

// Removes a scheduled or running week; one that already ended stays as history.
export async function cancelDeload(
  id: number,
  today = localDateKey()
): Promise<{ ok: true } | { ok: false; reason: "not-found" | "ended" }> {
  const row = await prisma.deloadWeek.findUnique({ where: { id } });
  if (!row) return { ok: false, reason: "not-found" };
  if (addDays(toDateKey(row.startDate), 6) < today) return { ok: false, reason: "ended" };
  await prisma.deloadWeek.delete({ where: { id } });
  return { ok: true };
}
