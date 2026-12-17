// Day modifiers on top of the progression engine (33a). Pure and deterministic:
// no Prisma, no clock, no I/O. Only the highest-priority situation that applies
// changes the suggestion: return > protected (elbow) > readiness > normal.

import {
  baseWeight,
  deloadWeight,
  fmtWeight,
  repeatLast,
  round2,
  shape,
  suggestProgression,
  workingSessions,
  type HistorySession,
  type ProgressionParams,
  type Suggestion,
  type SuggestionStatus,
} from "./progression";
import { daysBetween } from "./week";

export type Readiness = { sleep: number; energy: number; pain: number }; // 1..5; pain 5 = worst
export type ModifierContext = {
  // Inside a scheduled deload week (34d): beats every other modifier.
  deload: boolean;
  returnSession: 1 | 2 | 3 | null;
  readiness: Readiness | null;
  elbowPain: number | null; // 0..10
};
export type SuggestionMode = "DELOAD" | "RETURN" | "PROTECTED" | "READINESS" | "NORMAL";
export type ModifiedSuggestion = Suggestion & { mode: SuggestionMode; targetRir: number | null };

const RETURN_PCT = { 1: 0.85, 2: 0.9, 3: 1 } as const;
const EPS = 1e-9;

const PROGRESSING: SuggestionStatus[] = ["UP_WEIGHT", "ADD_REP"];

// Every set of the last session at `weightKg` (undefined keeps each set's
// weight) with `repMin` reps (null keeps each set's reps).
const fromLast = (L: HistorySession, weightKg: number | undefined, repMin: number | null, n: number) =>
  shape(
    L.sets.map((x) => ({ weightKg: weightKg ?? x.weightKg, reps: repMin ?? x.reps })),
    n,
  );

const plusOne = (rir: number | null) => (rir === null ? null : rir + 1);
const rirTail = (rir: number | null) => (rir === null ? "" : ` y deja RIR ${rir}`);

// -10 % deload from the last session, or a HOLD for bodyweight work.
function deload(params: ProgressionParams, L: HistorySession, prefix: string, tail: string): Suggestion {
  const n = Math.max(0, params.plannedSets);
  if (params.loadStep === null) {
    return {
      status: "HOLD",
      sets: repeatLast(L, n),
      reason: `${prefix}: quita reps o usa una variante más fácil${tail}.`,
    };
  }
  const weight = deloadWeight(baseWeight(L), params.loadStep);
  return {
    status: "DELOAD_LOAD",
    sets: fromLast(L, weight, params.repMin, n),
    reason: `${prefix}: baja a ${fmtWeight(weight)}${tail}.`,
  };
}

export function suggestWithModifiers(
  params: ProgressionParams,
  history: HistorySession[],
  context: ModifierContext,
): ModifiedSuggestion {
  const engine = suggestProgression(params, history);
  const sessions = workingSessions(history);
  const L = sessions[0] as HistorySession | undefined;
  const n = Math.max(0, params.plannedSets);
  const { returnSession, readiness, elbowPain } = context;

  // 0. Deload week (34d): -10 % at repMin; the session already has half the sets.
  if (context.deload) {
    if (!L) return { ...engine, mode: "DELOAD", targetRir: params.targetRir };
    if (params.loadStep === null) {
      return {
        status: "HOLD",
        sets: repeatLast(L, n),
        reason: "Semana de descarga: mitad de series.",
        mode: "DELOAD",
        targetRir: params.targetRir,
      };
    }
    const weight = deloadWeight(baseWeight(L), params.loadStep);
    return {
      status: "DELOAD_LOAD",
      sets: fromLast(L, weight, params.repMin, n),
      reason: `Semana de descarga: baja a ${fmtWeight(weight)}, mitad de series.`,
      mode: "DELOAD",
      targetRir: params.targetRir,
    };
  }

  // 1. Return after a break.
  if (returnSession !== null && L) {
    const targetRir = plusOne(params.targetRir);
    const rir = targetRir === null ? "" : `, RIR ${targetRir}`;
    // The percentages apply to the weight before the break, not to the reduced
    // one of an earlier return session with the same exercise.
    const B = sessions.find((s) => !s.returning) ?? L;
    const pct = RETURN_PCT[returnSession];
    const label = `Retorno ${returnSession}/3`;
    if (params.loadStep === null) {
      return {
        status: "HOLD",
        sets: fromLast(B, undefined, params.repMin, n),
        reason: `${label}: mismo peso${rir}.`,
        mode: "RETURN",
        targetRir,
      };
    }
    const last = baseWeight(B);
    const weight = round2(Math.max(0, Math.floor((last * pct) / params.loadStep + EPS) * params.loadStep));
    return {
      status: "HOLD",
      sets: fromLast(B, weight, params.repMin, n),
      reason: `${label}: ${Math.round(pct * 100)} % de ${fmtWeight(last)} → ${fmtWeight(weight)}${rir}.`,
      mode: "RETURN",
      targetRir,
    };
  }

  // 2. Protected exercise with elbow pain.
  if (params.speed === "PROTECTED" && elbowPain !== null && elbowPain >= 4 && L) {
    const prefix = `Codo ${elbowPain}/10`;
    const out =
      elbowPain >= 7
        ? deload(params, L, prefix, "")
        : PROGRESSING.includes(engine.status)
          ? { status: "HOLD" as const, sets: repeatLast(L, n), reason: `${prefix}: no subas hoy.` }
          : engine;
    return { ...out, mode: "PROTECTED", targetRir: params.targetRir };
  }

  // 3. Low readiness check.
  if (readiness) {
    const { sleep, energy, pain } = readiness;
    const low = sleep <= 2 || energy <= 2 || pain >= 4;
    const severe = sleep === 1 || energy === 1 || pain === 5;
    if (low) {
      const targetRir = plusOne(params.targetRir);
      const tail = rirTail(targetRir);
      let out: Suggestion;
      if (!L) {
        // First time: only the target changes.
        out = suggestProgression({ ...params, targetRir }, history);
      } else if (severe) {
        out = deload(params, L, "Estado muy bajo", tail);
      } else if (PROGRESSING.includes(engine.status)) {
        out = { status: "HOLD", sets: repeatLast(L, n), reason: `Estado bajo: mantén${tail}.` };
      } else {
        out = { ...engine, reason: `${engine.reason} Estado bajo${tail.replace(" y", ":")}.` };
      }
      return { ...out, mode: "READINESS", targetRir };
    }
  }

  // 4. Normal progression.
  return { ...engine, mode: "NORMAL", targetRir: params.targetRir };
}

// Return counter for a new session (33b). `last` is the newest COMPLETED
// session. A gap of `afterDays` or more starts a return (even mid-return);
// otherwise 1 -> 2 -> 3 -> back to normal.
export function nextReturnSession(input: {
  today: string; // YYYY-MM-DD
  last: { date: string; returnSession: number | null } | null;
  afterDays: number;
}): 1 | 2 | 3 | null {
  const { today, last, afterDays } = input;
  if (!last) return null;
  if (daysBetween(last.date, today) >= afterDays) return 1;
  if (last.returnSession === 1) return 2;
  if (last.returnSession === 2) return 3;
  return null;
}
