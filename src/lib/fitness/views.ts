// Screen loaders (42) shared by the Fitness pages and their GET routes, so the
// web and the Android client read the same data.

import { prisma } from "@/lib/prisma";
import { loadDashboard, type DashboardData } from "./dashboard";
import { loadDeloadState, type DeloadState } from "./deload-state";
import { loadExerciseProgress, loadWeekVolume, type ExerciseProgress } from "./progress";
import { resolveWeek, sortByActivity } from "./progress-view";
import { loadActiveSessionDto, primaryMuscle, type SessionDto } from "./sessions";
import { MUSCLE_GROUPS, type MuscleKey, type MuscleMap } from "./seed-data";
import { plannedVolume, type MuscleVolume } from "./volume";
import { addDays, isoWeekday, localDateKey, weekStart } from "./week";

export type WorkoutView = {
  active: SessionDto | null;
  todayWeekday: number;
  catalog: { id: number; name: string; primaryMuscle: MuscleKey | null }[];
  days: {
    key: string;
    label: string;
    subtitle: string;
    dayOfWeek: number;
    exercises: {
      id: number;
      name: string;
      sets: number;
      reps: string;
      rir: number;
      note: string | null;
    }[];
  }[];
};

// Rutina: the active session with the catalog it needs, and the routine days.
export async function loadWorkoutView(): Promise<WorkoutView> {
  const [active, exercises, days] = await Promise.all([
    loadActiveSessionDto(),
    prisma.exercise.findMany({
      where: { active: true },
      select: { id: true, name: true, muscles: true },
    }),
    prisma.routineDay.findMany({
      orderBy: { order: "asc" },
      include: {
        exercises: {
          orderBy: { order: "asc" },
          include: { exercise: { select: { name: true } } },
        },
      },
    }),
  ]);

  return {
    active,
    todayWeekday: isoWeekday(localDateKey()),
    catalog: exercises.map((e) => ({
      id: e.id,
      name: e.name,
      primaryMuscle: primaryMuscle(e.muscles as MuscleMap),
    })),
    days: days.map((day) => ({
      key: day.key,
      label: day.label,
      subtitle: day.subtitle,
      dayOfWeek: day.dayOfWeek,
      exercises: day.exercises.map((x) => ({
        id: x.id,
        name: x.exercise.name,
        sets: x.sets,
        reps: x.reps,
        rir: x.rir,
        note: x.note,
      })),
    })),
  };
}

export type DashboardView = DashboardData & { deload: DeloadState };

// Resumen: the dashboard plus the deload card's state.
export async function loadDashboardView(): Promise<DashboardView> {
  const [data, deload] = await Promise.all([loadDashboard(), loadDeloadState()]);
  return { ...data, deload };
}

export type ProgressView = {
  week: string;
  currentWeek: string;
  isCurrent: boolean;
  previousWeek: string;
  nextWeek: string | null;
  muscles: typeof MUSCLE_GROUPS;
  done: MuscleVolume;
  planned: MuscleVolume;
  exercises: ExerciseProgress[];
};

// Progreso: weekly sets per muscle group and per-exercise progress.
export async function loadProgressView(semana?: string | null): Promise<ProgressView> {
  const currentWeek = weekStart(localDateKey());
  const week = resolveWeek(semana, currentWeek);
  const [done, exercises] = await Promise.all([
    loadWeekVolume(week),
    loadExerciseProgress(),
  ]);
  const isCurrent = week === currentWeek;
  return {
    week,
    currentWeek,
    isCurrent,
    previousWeek: addDays(week, -7),
    nextWeek: isCurrent ? null : addDays(week, 7),
    muscles: MUSCLE_GROUPS,
    done,
    planned: plannedVolume(),
    exercises: sortByActivity(exercises),
  };
}
