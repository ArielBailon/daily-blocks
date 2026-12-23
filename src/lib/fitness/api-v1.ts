import { parseDateKey, toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { getGoal, listBodyWeight } from "./body";
import { loadTopPRs } from "./dashboard";
import { loadDeloadState, type DeloadState } from "./deload-state";
import { adherence, weeklyPace } from "./pace";
import { loadStepFor, restSecFor } from "./params";
import { loadExerciseProgress, loadWeekVolume } from "./progress";
import { e1rm } from "./records";
import { checklistFor } from "./gym-checklist";
import { loadRoutineStatus } from "./routine-status";
import { MUSCLE_GROUPS, type MuscleMap } from "./seed-data";
import { getFitnessSettings } from "./settings";
import { tonnage } from "./summary";
import { trainingStreak } from "./streak";
import { plannedVolume, volumeStatus } from "./volume";
import { addDays, daysBetween, localDateKey, weekEnd, weekStart } from "./week";
import { goalMidpoint, kgToGoal, projectArrival } from "./weight";
import { walkOf } from "./walk";

const round2 = (n: number) => Math.round(n * 100) / 100;

// Read API shape of the 34d deload state: the internal id stays private.
function publicDeload(state: DeloadState) {
  if (state.kind === "scheduled" || state.kind === "running") {
    return { kind: state.kind, startDate: state.startDate, endDate: state.endDate };
  }
  return state;
}
const MAX_RANGE_DAYS = 366;
const ADHERENCE_WEEKS = 4;

export type DateRange = { from: string; to: string };

export function resolveRange(
  query: { from?: string; to?: string },
  defaultDays: number
): DateRange | { error: string } {
  const to = query.to ?? localDateKey();
  const from = query.from ?? addDays(to, -defaultDays);
  if (from > to) return { error: "from no puede ser posterior a to" };
  if (daysBetween(from, to) > MAX_RANGE_DAYS) {
    return { error: `El rango no puede superar ${MAX_RANGE_DAYS} días` };
  }
  return { from, to };
}

export async function loadSummary() {
  const today = localDateKey();
  const [goal, weights, completed, topPRs, deload] = await Promise.all([
    getGoal(),
    listBodyWeight({ from: addDays(today, -ADHERENCE_WEEKS * 7), limit: 500 }),
    prisma.workoutSession.findMany({
      where: { status: "COMPLETED" },
      select: { date: true },
    }),
    loadTopPRs(5),
    loadDeloadState(today),
  ]);
  const latest = await listBodyWeight({ limit: 1 });
  const current = latest[0] ?? null;

  const dates = completed.map((s) => toDateKey(s.date));
  const dateSet = new Set(dates);
  const pace4 = weeklyPace(weights, today, 4);
  const start = weekStart(today);
  const end = weekEnd(today);

  // Pace is the signed weekly change; the goal direction decides what is progress.
  const towardGoal = (pace: number | null) =>
    pace !== null && (goal.phase === "CUT" ? pace < 0 : pace > 0);
  const midpoint = goalMidpoint(goal);

  return {
    asOf: today,
    bodyWeight: {
      currentKg: current?.kg ?? null,
      lastEntryDate: current?.date ?? null,
    },
    goal,
    remainingKg: current ? kgToGoal(current.kg, goal) : null,
    pace: {
      last2WeeksKgPerWeek: weeklyPace(weights, today, 2),
      last4WeeksKgPerWeek: pace4,
    },
    projection: current
      ? {
          atTargetRate: projectArrival(current.kg, goal, today),
          atCurrentPace:
            pace4 !== null && towardGoal(pace4)
              ? projectArrival(
                  current.kg,
                  { ...goal, targetRateKgPerWeek: Math.abs(pace4) },
                  today
                )
              : null,
          targetKg: midpoint,
        }
      : null,
    streakDays: trainingStreak(dateSet, today),
    sessions: {
      thisWeek: dates.filter((d) => d >= start && d <= end).length,
      total: dates.length,
    },
    topPRs: topPRs.map((pr) => ({
      exercise: pr.slug,
      name: pr.name,
      weightKg: pr.weightKg,
      reps: pr.reps,
      e1rm: round2(e1rm(pr.weightKg, pr.reps)),
      date: pr.date,
    })),
    adherence: { windowWeeks: ADHERENCE_WEEKS, ...adherence(dateSet, today, ADHERENCE_WEEKS) },
    // Deload week (34d).
    deload: publicDeload(deload),
  };
}

export async function loadSessionsRange({ from, to }: DateRange) {
  const deloadWeeks = await prisma.deloadWeek.findMany({ select: { startDate: true } });
  const rows = await prisma.workoutSession.findMany({
    where: {
      status: "COMPLETED",
      date: { gte: parseDateKey(from)!, lte: parseDateKey(to)! },
    },
    orderBy: [{ date: "asc" }, { startedAt: "asc" }],
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: {
          exercise: { select: { slug: true, name: true } },
          sets: { where: { completed: true }, orderBy: { setNumber: "asc" } },
        },
      },
    },
  });

  // 34a: slugs of replaced exercises, one query.
  const replacedIds = [
    ...new Set(
      rows.flatMap((s) =>
        s.exercises.map((e) => e.replacedFromExerciseId).filter((id): id is number => id !== null)
      )
    ),
  ];
  const replaced =
    replacedIds.length > 0
      ? await prisma.exercise.findMany({ where: { id: { in: replacedIds } }, select: { id: true, slug: true } })
      : [];
  const replacedSlugs = new Map(replaced.map((x) => [x.id, x.slug]));
  const deloadStarts = deloadWeeks.map((w) => toDateKey(w.startDate));
  const inDeload = (date: string) => deloadStarts.some((start) => date >= start && date <= addDays(start, 6));

  return rows.map((s) => ({
    id: s.id,
    date: toDateKey(s.date),
    name: s.name,
    startedAt: s.startedAt.toISOString(),
    finishedAt: s.finishedAt?.toISOString() ?? null,
    durationMin: s.durationMin,
    // Post-session walk (37): stored values, also when cardioDone is false.
    cardioDone: s.cardioDone,
    walk: walkOf(s),
    // Day state (33b), deload week (34d) and tonnage (34c).
    readiness:
      s.readinessSleep !== null && s.readinessEnergy !== null && s.readinessPain !== null
        ? { sleep: s.readinessSleep, energy: s.readinessEnergy, pain: s.readinessPain }
        : null,
    returnSession: s.returnSession,
    elbowPain: s.elbowPain,
    deload: inDeload(toDateKey(s.date)),
    tonnageKg: Math.round(
      tonnage(
        s.exercises.flatMap((e) =>
          e.sets.map((x) => ({ weightKg: x.weightKg?.toNumber() ?? 0, reps: x.reps, completed: x.completed }))
        )
      )
    ),
    exercises: s.exercises
      .filter((e) => e.sets.length > 0)
      .map((e) => {
        const bestWeight = e.bestWeight?.toNumber() ?? null;
        return {
          exercise: e.exercise.slug,
          name: e.exercise.name,
          target: e.target,
          // Session snapshot of the day's params (31a) and busy-machine origin (34a).
          params: { repMin: e.repMin, repMax: e.repMax, targetRir: e.targetRir },
          replacedFrom:
            e.replacedFromExerciseId === null ? null : (replacedSlugs.get(e.replacedFromExerciseId) ?? null),
          isPR: e.isPR,
          bestSet:
            bestWeight !== null && e.bestReps !== null
              ? {
                  weightKg: bestWeight,
                  reps: e.bestReps,
                  e1rm: round2(e1rm(bestWeight, e.bestReps)),
                }
              : null,
          sets: e.sets.map((x) => ({
            setNumber: x.setNumber,
            weightKg: x.weightKg?.toNumber() ?? 0,
            reps: x.reps,
            rir: x.rir,
            restSec: x.restSecActual,
          })),
        };
      }),
  }));
}

export async function loadVolumeReport(weekParam: string | undefined) {
  const week = weekStart(weekParam ?? localDateKey());
  const done = await loadWeekVolume(week);
  const planned = plannedVolume();
  return {
    week,
    weekEnd: weekEnd(week),
    muscles: MUSCLE_GROUPS.map((m) => ({
      key: m.key,
      label: m.label,
      done: done[m.key],
      planned: planned[m.key],
      mev: m.mev,
      mavLow: m.mavLow,
      mavHigh: m.mavHigh,
      status: volumeStatus(done[m.key], m),
    })),
  };
}

export async function loadProgression(slug: string, limit: number) {
  const exercise = await prisma.exercise.findUnique({
    where: { slug },
    select: { slug: true, name: true, muscles: true },
  });
  if (!exercise) return null;

  const [progress] = await loadExerciseProgress(slug);
  const sessions = (progress?.sessions ?? []).slice(-limit);
  return {
    exercise: {
      slug: exercise.slug,
      name: exercise.name,
      muscles: exercise.muscles as MuscleMap,
    },
    sessions: sessions.map((s) => ({
      date: s.date,
      bestSet: { weightKg: s.bestWeight, reps: s.bestReps },
      e1rm: s.e1rm,
      maxWeightKg: s.maxWeight,
    })),
  };
}

export async function loadRoutine() {
  const [settings, slugs] = await Promise.all([
    getFitnessSettings(),
    prisma.exercise.findMany({ select: { id: true, slug: true } }),
  ]);
  const slugById = new Map(slugs.map((x) => [x.id, x.slug]));
  const days = await prisma.routineDay.findMany({
    orderBy: { order: "asc" },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: true },
      },
    },
  });

  const planned = plannedVolume();
  return {
    days: days.map((d) => ({
      key: d.key,
      label: d.label,
      subtitle: d.subtitle,
      dayOfWeek: d.dayOfWeek,
      exercises: d.exercises.map((x) => ({
        order: x.order,
        exercise: x.exercise.slug,
        name: x.exercise.name,
        sets: x.sets,
        reps: x.reps,
        rir: x.rir,
        note: x.note,
        muscles: x.exercise.muscles as MuscleMap,
        // Progression and gym settings (31a, 32a), resolved with the /ajustes defaults.
        repMin: x.repMin,
        repMax: x.repMax,
        progressionSpeed: x.exercise.progressionSpeed,
        category: x.exercise.category,
        equipment: x.exercise.equipment,
        restSec: restSecFor(x.exercise, settings),
        loadStepKg: loadStepFor(
          { loadStep: x.exercise.loadStep?.toNumber() ?? null, equipment: x.exercise.equipment },
          settings
        ),
        substitutes: x.exercise.substituteIds
          .map((id) => slugById.get(id))
          .filter((slug): slug is string => slug !== undefined),
      })),
      // Gym checklist titles (47).
      warmup: checklistFor(d.key).entrada.map((item) => item.title),
      cooldown: checklistFor(d.key).salida.map((item) => item.title),
    })),
    restDays: [1, 2, 3, 4, 5, 6, 7].filter(
      (n) => !days.some((d) => d.dayOfWeek === n)
    ),
    landmarks: MUSCLE_GROUPS.map((m) => ({
      key: m.key,
      label: m.label,
      mev: m.mev,
      mavLow: m.mavLow,
      mavHigh: m.mavHigh,
      plannedSetsPerWeek: planned[m.key],
    })),
  };
}

// GET /api/v1/fitness/progression-status (34e): the engine's next suggestion per
// routine exercise, without day modifiers, plus the deload week state.
export async function loadProgressionStatus() {
  const today = localDateKey();
  const routineStatus = loadRoutineStatus();
  const [deload, exercises] = await Promise.all([loadDeloadState(today, routineStatus), routineStatus]);
  return {
    asOf: today,
    deload: publicDeload(deload),
    exercises: exercises.map((x) => ({
      exercise: x.slug,
      name: x.name,
      progressionSpeed: x.progressionSpeed,
      params: x.params,
      lastSession: x.lastSession,
      suggestion: { status: x.suggestion.status, sets: x.suggestion.sets, reason: x.suggestion.reason },
    })),
  };
}
