// Post-session summary loader (34c): one COMPLETED session, the earlier
// session of the same routine day and the next targets.

import { toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { inDeloadWeek } from "./deload";
import { formatSet } from "./format";
import { loadStepFor, restSecFor } from "./params";
import { progressionInputs, suggestProgression, type SuggestionStatus } from "./progression";
import { getFitnessSettings } from "./settings";
import { walkOf, type Walk } from "./walk";
import { compareTonnage, formatSuggested, restSummary, tonnage, type TonnageComparison } from "./summary";

export type SessionSummary = {
  id: number;
  name: string;
  date: string;
  durationMin: number | null;
  // Post-session walk (37); null when the walk was not checked as done.
  walk: Walk | null;
  sets: number;
  reps: number;
  prs: { name: string; best: string }[];
  tonnage: { kg: number } & TonnageComparison;
  rest: { avgSec: number; targetSec: number } | null;
  next: { name: string; status: SuggestionStatus; sets: string; reason: string }[];
};

const num = (d: { toNumber(): number } | null) => (d === null ? null : d.toNumber());
const isWorking = (s: { completed: boolean; reps: number | null }) =>
  s.completed && s.reps !== null && s.reps > 0;

export async function loadSessionSummary(
  id: number
): Promise<{ kind: "ok"; summary: SessionSummary } | { kind: "in-progress" } | null> {
  const row = await prisma.workoutSession.findUnique({
    where: { id },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
      },
    },
  });
  if (!row || row.status === "DISCARDED") return null;
  if (row.status === "IN_PROGRESS") return { kind: "in-progress" };

  const settings = await getFitnessSettings();
  const allSets = row.exercises.flatMap((e) =>
    e.sets.map((s) => ({
      weightKg: num(s.weightKg),
      reps: s.reps,
      completed: s.completed,
      restSecActual: s.restSecActual,
      targetSec: restSecFor(e.exercise, settings),
    }))
  );
  const working = allSets.filter(isWorking);
  const kg = tonnage(allSets);

  // Newest COMPLETED session of the same routine day that started before this one.
  const previous = row.routineDayId
    ? await prisma.workoutSession.findFirst({
        where: {
          status: "COMPLETED",
          routineDayId: row.routineDayId,
          id: { not: row.id },
          startedAt: { lt: row.startedAt },
        },
        orderBy: { startedAt: "desc" },
        select: {
          exercises: { select: { sets: { select: { weightKg: true, reps: true, completed: true } } } },
        },
      })
    : null;
  const previousKg = previous
    ? tonnage(previous.exercises.flatMap((e) => e.sets.map((s) => ({ ...s, weightKg: num(s.weightKg) }))))
    : null;

  // Next targets: the engine with this session as the newest history entry
  // (after a deload session, they continue from the weight before that week).
  // One query for all exercises: their 5 newest completed entries up to this
  // session, without the ones in a deload week.
  const exerciseIds = [...new Set(row.exercises.map((e) => e.exerciseId))];
  const [weeks, entries] = await Promise.all([
    prisma.deloadWeek.findMany({ select: { startDate: true } }),
    prisma.sessionExercise.findMany({
      where: {
        exerciseId: { in: exerciseIds },
        session: { status: "COMPLETED", startedAt: { lte: row.startedAt } },
        sets: { some: { completed: true, reps: { gt: 0 } } },
      },
      orderBy: [{ session: { date: "desc" } }, { session: { startedAt: "desc" } }],
      select: {
        exerciseId: true,
        session: { select: { date: true, returnSession: true } },
        sets: { where: { completed: true, reps: { gt: 0 } }, orderBy: { setNumber: "asc" } },
      },
    }),
  ]);
  const deloadWeeks = weeks.map((w) => ({ startDate: toDateKey(w.startDate) }));
  const historyByExercise = new Map<
    number,
    { sets: { weightKg: number | null; reps: number | null; completed: boolean; rir: number | null }[]; returning?: boolean }[]
  >();
  for (const entry of entries) {
    const list = historyByExercise.get(entry.exerciseId) ?? [];
    if (list.length < 5 && !inDeloadWeek(toDateKey(entry.session.date), deloadWeeks)) {
      list.push({
        sets: entry.sets.map((s) => ({ weightKg: num(s.weightKg), reps: s.reps, completed: s.completed, rir: s.rir })),
        // Return sessions (33) pause the stall rule (F-21).
        ...(entry.session.returnSession !== null && { returning: true }),
      });
    }
    historyByExercise.set(entry.exerciseId, list);
  }

  const next = row.exercises.map((e) => {
    const inputs = progressionInputs({
      session: e,
      exercise: e.exercise,
      loadStep: loadStepFor({ loadStep: num(e.exercise.loadStep), equipment: e.exercise.equipment }, settings),
      plannedSets: e.sets.length,
      history: historyByExercise.get(e.exerciseId) ?? [],
    });
    const s = suggestProgression(inputs.params, inputs.history);
    return { name: e.exercise.name, status: s.status, sets: formatSuggested(s.sets), reason: s.reason };
  });

  return {
    kind: "ok",
    summary: {
      id: row.id,
      name: row.name,
      date: toDateKey(row.date),
      durationMin: row.durationMin,
      walk: row.cardioDone ? walkOf(row) : null,
      sets: working.length,
      reps: working.reduce((n, s) => n + (s.reps ?? 0), 0),
      prs: row.exercises
        .filter((e) => e.isPR && e.bestWeight !== null && e.bestReps !== null)
        .map((e) => ({ name: e.exercise.name, best: formatSet(num(e.bestWeight)!, e.bestReps!) })),
      tonnage: { kg: Math.round(kg), ...compareTonnage(kg, previousKg) },
      rest: restSummary(working),
      next,
    },
  };
}
