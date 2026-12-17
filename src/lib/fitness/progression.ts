// Double-progression engine. Pure and deterministic: no Prisma, no clock, no I/O.
// Same params and history give a deeply equal suggestion.

import type { ProgressionSpeed } from "./params";

export type ProgressionParams = {
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  loadStep: number | null; // null = bodyweight or no equipment
  speed: ProgressionSpeed;
  plannedSets: number;
};

export type HistorySet = { weightKg: number; reps: number; rir: number | null };
// Newest first. `returning`: done in return mode (33b), at a reduced weight.
export type HistorySession = { sets: HistorySet[]; returning?: boolean };

export type SuggestionStatus = "UP_WEIGHT" | "ADD_REP" | "HOLD" | "DELOAD_LOAD" | "STALLED";
export type SuggestedSet = { weightKg: number | null; reps: number };
export type Suggestion = { status: SuggestionStatus; sets: SuggestedSet[]; reason: string };

const MAX_SESSIONS = 5;
const STALL_SESSIONS = 5;
const DELOAD_FACTOR = 0.9;
const EPS = 1e-9;

// Two decimals at most, no floating-point residue.
export const round2 = (n: number) => Math.round(n * 100) / 100;

// "60 kg", "52.5 kg", "PC" for 0 kg (same convention as formatSet).
export const fmtWeight = (kg: number) => (kg === 0 ? "PC" : `${round2(kg)} kg`);

export const baseWeight = (s: HistorySession) => Math.max(...s.sets.map((x) => x.weightKg));
export const setE1rm = (x: HistorySet) => x.weightKg * (1 + x.reps / 30);
export const sessionE1rm = (s: HistorySession) => Math.max(...s.sets.map(setE1rm));

const allAtTop = (s: HistorySession, repMax: number) => s.sets.every((x) => x.reps >= repMax);
const belowFloor = (s: HistorySession, repMin: number) => s.sets.some((x) => x.reps < repMin);
const sameBase = (a: HistorySession, b: HistorySession) => Math.abs(baseWeight(a) - baseWeight(b)) < EPS;

// Exactly `n` sets: set i comes from source i, extra sets copy the last one.
export function shape(source: SuggestedSet[], n: number): SuggestedSet[] {
  const out: SuggestedSet[] = [];
  for (let i = 0; i < n; i++) {
    const s = source[Math.min(i, source.length - 1)];
    out.push({ weightKg: s.weightKg === null ? null : round2(s.weightKg), reps: s.reps });
  }
  return out;
}

export const repeatLast = (last: HistorySession, n: number) =>
  shape(
    last.sets.map((x) => ({ weightKg: x.weightKg, reps: x.reps })),
    n,
  );

export const uniform = (weightKg: number | null, reps: number, n: number) => shape([{ weightKg, reps }], n);

// Sessions the engine reads: working sets only (reps > 0), empty sessions
// dropped, newest first, at most MAX_SESSIONS.
export const workingSessions = (history: HistorySession[]): HistorySession[] =>
  history
    .map((s) => ({ ...s, sets: s.sets.filter((x) => x.reps > 0) }))
    .filter((s) => s.sets.length > 0)
    .slice(0, MAX_SESSIONS);

// -10 % rounded down to the load step, at least one step below base, never below 0.
export function deloadWeight(base: number, loadStep: number): number {
  const target = Math.floor((base * DELOAD_FACTOR) / loadStep + EPS) * loadStep;
  return round2(Math.max(0, Math.min(target, base - loadStep)));
}

export function suggestProgression(params: ProgressionParams, history: HistorySession[]): Suggestion {
  const { repMin, repMax, targetRir, loadStep, speed, plannedSets } = params;
  const n = Math.max(0, plannedSets);

  const sessions = workingSessions(history);

  // 1. No history.
  if (sessions.length === 0) {
    return {
      status: "HOLD",
      sets: uniform(null, repMin ?? 0, n),
      reason:
        targetRir === null
          ? "Primera vez: elige un peso con el que completes todas las series."
          : `Primera vez: elige un peso que te deje RIR ${targetRir}.`,
    };
  }

  const L = sessions[0];
  const P = sessions[1] as HistorySession | undefined;
  const base = baseWeight(L);
  const lastRir = L.sets[L.sets.length - 1].rir;
  const rirBelowTarget = lastRir !== null && targetRir !== null && lastRir < targetRir;

  // 1b. A single session is not enough to progress from: repeat it.
  if (!P) {
    return {
      status: "HOLD",
      sets: repeatLast(L, n),
      reason: `Primera sesión registrada: repite ${fmtWeight(base)}; la progresión empieza con 2 sesiones.`,
    };
  }

  // 2. No range.
  if (repMin === null || repMax === null) {
    return { status: "HOLD", sets: repeatLast(L, n), reason: "Sin rango de reps definido: repite la última sesión." };
  }

  // 3. Protected and the last set was harder than the target.
  if (speed === "PROTECTED" && rirBelowTarget) {
    return {
      status: "HOLD",
      sets: repeatLast(L, n),
      reason: `Protegido: RIR ${lastRir} por debajo de ${targetRir}; repite ${fmtWeight(base)}.`,
    };
  }

  // 4. Two sessions in a row below the floor at the same weight.
  if (P && belowFloor(L, repMin) && belowFloor(P, repMin) && sameBase(L, P)) {
    if (loadStep === null) {
      return {
        status: "HOLD",
        sets: repeatLast(L, n),
        reason: `Dos sesiones por debajo de ${repMin} reps: quita reps o usa una variante más fácil.`,
      };
    }
    const weight = deloadWeight(base, loadStep);
    return {
      status: "DELOAD_LOAD",
      sets: uniform(weight, repMin, n),
      reason: `Dos sesiones por debajo de ${repMin} reps con ${fmtWeight(base)}: baja a ${fmtWeight(weight)} y vuelve a ${repMin} reps.`,
    };
  }

  // 5. At the top of the range.
  if (allAtTop(L, repMax) && !rirBelowTarget) {
    const needsTwo = speed === "SLOW" || speed === "PROTECTED";
    if (needsTwo && !(P && allAtTop(P, repMax) && sameBase(L, P))) {
      return {
        status: "HOLD",
        sets: repeatLast(L, n),
        reason: `Una sesión más en el tope del rango (${repMax} reps con ${fmtWeight(base)}) antes de subir.`,
      };
    }
    if (loadStep === null) {
      return {
        status: "HOLD",
        sets: repeatLast(L, n),
        reason: `En el tope del rango (${repMax} reps): añade lastre.`,
      };
    }
    const steps = speed === "FAST" ? 2 : 1;
    const weight = round2(Math.round((base + steps * loadStep) / loadStep) * loadStep);
    return {
      status: "UP_WEIGHT",
      sets: uniform(weight, repMin, n),
      reason: `Tope del rango con ${fmtWeight(base)}: sube a ${fmtWeight(weight)} y vuelve a ${repMin} reps.`,
    };
  }

  // 6. No e1RM gain over the last 5 sessions. Paused while a return session
  // (33, lighter on purpose) is among them (F-21).
  if (sessions.length >= STALL_SESSIONS && base > 0 && !sessions.some((s) => s.returning)) {
    const reference = sessionE1rm(sessions[STALL_SESSIONS - 1]);
    const best = Math.max(...sessions.slice(0, STALL_SESSIONS - 1).map(sessionE1rm));
    if (best <= reference + EPS) {
      return {
        status: "STALLED",
        sets: repeatLast(L, n),
        reason: `Estancado: el e1RM no supera ${round2(reference)} kg en ${STALL_SESSIONS} sesiones.`,
      };
    }
  }

  // At the top but harder than the target: no rep left to add, so hold.
  if (allAtTop(L, repMax)) {
    return {
      status: "HOLD",
      sets: repeatLast(L, n),
      reason: `En el tope del rango pero con RIR ${lastRir} (objetivo ${targetRir}): consolida ${fmtWeight(base)}.`,
    };
  }

  // 7. Below the floor for the first time.
  if (belowFloor(L, repMin)) {
    return {
      status: "HOLD",
      sets: repeatLast(L, n),
      reason: `Por debajo de ${repMin} reps: repite ${fmtWeight(base)} y completa el rango.`,
    };
  }

  // 8. Inside the range: one more rep per set.
  return {
    status: "ADD_REP",
    sets: shape(
      L.sets.map((x) => ({ weightKg: base, reps: Math.min(x.reps + 1, repMax) })),
      n,
    ),
    reason: `Suma una rep por serie con ${fmtWeight(base)} (hasta ${repMax}).`,
  };
}

// Row-to-input mapping for the Workout DTO (32b). Session params fall back per
// field to the exercise defaults; only completed sets with reps > 0 count.
type HistoryRowSet = { weightKg: number | null; reps: number | null; completed: boolean; rir: number | null };
type ParamsSource = { repMin: number | null; repMax: number | null; targetRir: number | null };

export function progressionInputs(input: {
  session: ParamsSource;
  exercise: ParamsSource & { progressionSpeed: ProgressionSpeed };
  loadStep: number | null;
  plannedSets: number;
  history: { sets: HistoryRowSet[]; returning?: boolean }[];
}): { params: ProgressionParams; history: HistorySession[] } {
  const { session, exercise } = input;
  return {
    params: {
      repMin: session.repMin ?? exercise.repMin,
      repMax: session.repMax ?? exercise.repMax,
      targetRir: session.targetRir ?? exercise.targetRir,
      loadStep: input.loadStep,
      speed: exercise.progressionSpeed,
      plannedSets: input.plannedSets,
    },
    history: input.history.map((h) => ({
      ...(h.returning && { returning: true }),
      sets: h.sets
        .filter((s) => s.completed && s.reps !== null && s.reps > 0)
        .map((s) => ({ weightKg: s.weightKg ?? 0, reps: s.reps ?? 0, rir: s.rir })),
    })),
  };
}
