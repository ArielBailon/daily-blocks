export type DraftSet = { weight: string; reps: string; completed: boolean };

export type PreviousSetLike = {
  setNumber: number;
  weightKg: number;
  reps: number;
};

// Accepts "62,5" as well as "62.5".
export function parseWeight(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (text === "") return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseReps(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
}

export function toPayload(set: DraftSet) {
  return {
    weightKg: parseWeight(set.weight),
    reps: parseReps(set.reps),
    completed: set.completed,
  };
}

export function fromServer(set: {
  weightKg: number | null;
  reps: number | null;
  completed: boolean;
}): DraftSet {
  return {
    weight: set.weightKg === null ? "" : String(set.weightKg),
    reps: set.reps === null ? "" : String(set.reps),
    completed: set.completed,
  };
}

// Empty inputs take the same-numbered set of the last session; reps are required to complete.
export function toggleComplete(
  set: DraftSet,
  setNumber: number,
  previous: PreviousSetLike[]
): { set: DraftSet; error: string | null } {
  if (set.completed) return { set: { ...set, completed: false }, error: null };

  const prev = previous.find((p) => p.setNumber === setNumber);
  const next = {
    ...set,
    weight: set.weight.trim() === "" && prev ? String(prev.weightKg) : set.weight,
    reps: set.reps.trim() === "" && prev ? String(prev.reps) : set.reps,
  };

  if (parseReps(next.reps) === null || parseReps(next.reps) === 0) {
    return { set: next, error: "Escribe las repeticiones" };
  }
  if (parseWeight(next.weight) === null) {
    return { set: next, error: "Escribe el peso (0 = peso corporal)" };
  }
  return { set: { ...next, completed: true }, error: null };
}

// A new set copies the weight of the last one, not its reps.
export function addSet(sets: DraftSet[]): DraftSet[] {
  const last = sets[sets.length - 1];
  return [...sets, { weight: last?.weight ?? "", reps: "", completed: false }];
}

// Steppers (31c). The same limits as the set validation: 0..1000.
const STEP_MAX = 1000;
const clampStep = (n: number) => Math.min(STEP_MAX, Math.max(0, n));

// ± one load step. An empty input steps from the previous session's value of
// this set (the placeholder), else from 0. Two decimals, no trailing zeros.
export function stepWeight(
  raw: string,
  placeholder: number | null,
  step: number,
  direction: 1 | -1
): string {
  const base = parseWeight(raw) ?? placeholder ?? 0;
  return String(clampStep(Math.round((base + direction * step) * 100) / 100));
}

// ± one rep, with the same base rule as stepWeight.
export function stepReps(raw: string, placeholder: number | null, direction: 1 | -1): string {
  const base = parseReps(raw) ?? placeholder ?? 0;
  return String(clampStep(base + direction));
}

// The set that shows the steppers: the one the user picked (even if
// completed), else the first without ✓; null when all are done.
export function currentSetIndex(sets: DraftSet[], picked: number | null): number | null {
  if (picked !== null && picked >= 0 && picked < sets.length) return picked;
  const first = sets.findIndex((s) => !s.completed);
  return first === -1 ? null : first;
}

export function removeLastSet(sets: DraftSet[]): DraftSet[] {
  return sets.length > 1 ? sets.slice(0, -1) : sets;
}

export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
