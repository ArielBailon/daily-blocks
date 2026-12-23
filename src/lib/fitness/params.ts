// Exercise parameters: rep ranges, rest and load step. Pure, no Prisma.

export type ExerciseCategory = "COMPOUND_MAIN" | "COMPOUND_SECONDARY" | "ISOLATION" | "SMALL";
export type Equipment = "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "BODYWEIGHT";
export type ProgressionSpeed = "FAST" | "NORMAL" | "SLOW" | "PROTECTED";

export type FitnessSettingsValues = {
  restCompoundMainSec: number;
  restCompoundSecondarySec: number;
  restIsolationSec: number;
  restSmallSec: number;
  loadStepBarbellKg: number;
  loadStepDumbbellKg: number;
  loadStepMachineKg: number;
  loadStepCableKg: number;
  returnAfterDays: number;
  // Plate calculator and session warning (34b).
  barWeightKg: number;
  plateSizesKg: number[];
  sessionWarnMin: number;
};

// Same values as the FitnessSettings column defaults.
export const DEFAULT_FITNESS_SETTINGS: FitnessSettingsValues = {
  restCompoundMainSec: 180,
  restCompoundSecondarySec: 150,
  restIsolationSec: 90,
  restSmallSec: 60,
  loadStepBarbellKg: 2.5,
  loadStepDumbbellKg: 2,
  loadStepMachineKg: 5,
  loadStepCableKg: 2.5,
  returnAfterDays: 10,
  barWeightKg: 20,
  plateSizesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  sessionWarnMin: 75,
};

export type RepRange = { repMin: number; repMax: number };

// "8" -> 8..10 (double progression needs room to add reps); "12–15" or
// "12-15" -> 12..15. Anything else is null.
export function parseRepRange(reps: string): RepRange | null {
  const text = reps.trim();
  const single = text.match(/^(\d+)$/);
  if (single) {
    const n = Number(single[1]);
    return n > 0 ? { repMin: n, repMax: n + 2 } : null;
  }
  const range = text.match(/^(\d+)\s*[–-]\s*(\d+)$/);
  if (range) {
    const [a, b] = [Number(range[1]), Number(range[2])];
    return a > 0 && b >= a ? { repMin: a, repMax: b } : null;
  }
  return null;
}

type RestInput = { restSec: number | null; category: ExerciseCategory | null };

// Exercise override, else the category default; no category rests like ISOLATION.
export function restSecFor(exercise: RestInput, settings: FitnessSettingsValues): number {
  if (exercise.restSec !== null) return exercise.restSec;
  switch (exercise.category ?? "ISOLATION") {
    case "COMPOUND_MAIN":
      return settings.restCompoundMainSec;
    case "COMPOUND_SECONDARY":
      return settings.restCompoundSecondarySec;
    case "ISOLATION":
      return settings.restIsolationSec;
    case "SMALL":
      return settings.restSmallSec;
  }
}

type LoadInput = { loadStep: number | null; equipment: Equipment | null };

// Exercise override, else the equipment default. Bodyweight (or no equipment)
// has no load step: it progresses by reps.
export function loadStepFor(exercise: LoadInput, settings: FitnessSettingsValues): number | null {
  if (exercise.loadStep !== null) return exercise.loadStep;
  switch (exercise.equipment) {
    case "BARBELL":
      return settings.loadStepBarbellKg;
    case "DUMBBELL":
      return settings.loadStepDumbbellKg;
    case "MACHINE":
      return settings.loadStepMachineKg;
    case "CABLE":
      return settings.loadStepCableKg;
    default:
      return null;
  }
}

type RoutineSlot = { reps: string; rir: number; supersetGroup: string | null };
type ExerciseDefaults = { repMin: number | null; repMax: number | null; targetRir: number | null };

export type SessionParams = {
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  supersetGroup: string | null;
};

// What a session exercise copies when the session starts from the routine.
export function sessionParamsFromRoutine(slot: RoutineSlot): SessionParams {
  const range = parseRepRange(slot.reps);
  return {
    repMin: range?.repMin ?? null,
    repMax: range?.repMax ?? null,
    targetRir: slot.rir,
    supersetGroup: slot.supersetGroup,
  };
}

// What an exercise added mid-session copies: its own defaults, no superset.
// Field by field: callers pass a row, and its id must not become the slot's.
export function sessionParamsFromExercise(exercise: ExerciseDefaults): SessionParams {
  return {
    repMin: exercise.repMin,
    repMax: exercise.repMax,
    targetRir: exercise.targetRir,
    supersetGroup: null,
  };
}
