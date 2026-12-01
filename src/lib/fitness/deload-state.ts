// Deload week state (34d): the scheduled or running week, else the detector's
// suggestion. Reads Prisma; the decision itself is the pure deloadSignal.

import { Prisma } from "@/generated/prisma/client";
import { parseDateKey, toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { deloadSignal, nextWeekStart, readinessScore } from "./deload";
import { loadStepFor, sessionParamsFromRoutine } from "./params";
import { progressionInputs, suggestProgression } from "./progression";
import { getFitnessSettings } from "./settings";
import { addDays, localDateKey } from "./week";

export type DeloadState =
  | { kind: "none" }
  | { kind: "suggest"; reasons: string[]; startDate: string }
  | { kind: "scheduled" | "running"; id: number; startDate: string; endDate: string };

const num = (d: Prisma.Decimal | null) => (d === null ? null : d.toNumber());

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

// Routine exercises the engine marks STALLED, with their routine params.
async function stalledRoutineExercises(): Promise<string[]> {
  const [slots, settings] = await Promise.all([
    prisma.routineExercise.findMany({ include: { exercise: true }, orderBy: [{ routineDayId: "asc" }, { order: "asc" }] }),
    getFitnessSettings(),
  ]);
  const firstSlot = new Map<number, (typeof slots)[number]>();
  for (const slot of slots) if (!firstSlot.has(slot.exerciseId)) firstSlot.set(slot.exerciseId, slot);
  if (firstSlot.size === 0) return [];

  // One query: every completed entry with working sets, newest first; 5 per exercise.
  const entries = await prisma.sessionExercise.findMany({
    where: {
      exerciseId: { in: [...firstSlot.keys()] },
      session: { status: "COMPLETED" },
      sets: { some: { completed: true, reps: { gt: 0 } } },
    },
    orderBy: [{ session: { date: "desc" } }, { session: { startedAt: "desc" } }],
    select: {
      exerciseId: true,
      sets: { where: { completed: true, reps: { gt: 0 } }, orderBy: { setNumber: "asc" } },
    },
  });
  const history = new Map<number, { sets: { weightKg: number | null; reps: number | null; completed: boolean; rir: number | null }[] }[]>();
  for (const e of entries) {
    const list = history.get(e.exerciseId) ?? [];
    if (list.length < 5) {
      list.push({ sets: e.sets.map((s) => ({ weightKg: num(s.weightKg), reps: s.reps, completed: s.completed, rir: s.rir })) });
    }
    history.set(e.exerciseId, list);
  }

  const stalled: string[] = [];
  for (const slot of firstSlot.values()) {
    const params = sessionParamsFromRoutine(slot);
    const inputs = progressionInputs({
      session: params,
      exercise: slot.exercise,
      loadStep: loadStepFor({ loadStep: num(slot.exercise.loadStep), equipment: slot.exercise.equipment }, settings),
      plannedSets: slot.sets,
      history: history.get(slot.exerciseId) ?? [],
    });
    if (suggestProgression(inputs.params, inputs.history).status === "STALLED") stalled.push(slot.exercise.name);
  }
  return stalled;
}

export async function loadDeloadState(today = localDateKey()): Promise<DeloadState> {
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

  const [weeks, stalled, checked] = await Promise.all([
    prisma.deloadWeek.findMany({ select: { startDate: true } }),
    stalledRoutineExercises(),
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
  ]);
  return deloadSignal({
    today,
    stalled,
    weeks: weeks.map((w) => ({ startDate: toDateKey(w.startDate) })),
    checks: checked.map((s) => ({
      date: toDateKey(s.date),
      score: readinessScore({ sleep: s.readinessSleep!, energy: s.readinessEnergy!, pain: s.readinessPain! }),
    })),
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
