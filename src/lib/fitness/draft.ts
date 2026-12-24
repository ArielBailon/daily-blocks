// rir (32b): reps in reserve after the set, 0..3 (3 = "3+"); null = not recorded.
export type DraftSet = { weight: string; reps: string; completed: boolean; rir: number | null };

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
    rir: set.completed ? set.rir : null,
  };
}

export function fromServer(set: {
  weightKg: number | null;
  reps: number | null;
  completed: boolean;
  rir: number | null;
}): DraftSet {
  return {
    weight: set.weightKg === null ? "" : String(set.weightKg),
    reps: set.reps === null ? "" : String(set.reps),
    completed: set.completed,
    rir: set.rir,
  };
}

// Empty inputs take the same-numbered set of the last session; reps are required to complete.
export function toggleComplete(
  set: DraftSet,
  setNumber: number,
  previous: PreviousSetLike[]
): { set: DraftSet; error: string | null } {
  if (set.completed) return { set: { ...set, completed: false, rir: null }, error: null };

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
  return [...sets, { weight: last?.weight ?? "", reps: "", completed: false, rir: null }];
}

// RIR chips (32b) appear once the last set of the list is completed.
export function showRirChips(sets: DraftSet[]): boolean {
  return sets.length > 0 && sets[sets.length - 1].completed;
}

// Tapping the selected chip clears it; any other chip selects it.
export function setLastRir(sets: DraftSet[], rir: number): DraftSet[] {
  if (!showRirChips(sets)) return sets;
  const last = sets.length - 1;
  return sets.map((s, i) => (i === last ? { ...s, rir: s.rir === rir ? null : rir } : s));
}

type SuggestedSetLike = { weightKg: number | null; reps: number };

// Prefill (32b): every set not completed with both inputs empty takes the
// suggestion's set i. Anything typed or saved is kept; a null weight stays empty.
export function prefillSets(sets: DraftSet[], suggested: SuggestedSetLike[]): DraftSet[] {
  return sets.map((s, i) => {
    const sug = suggested[i];
    if (!sug || s.completed || s.weight.trim() !== "" || s.reps.trim() !== "") return s;
    return {
      ...s,
      weight: sug.weightKg === null ? "" : String(sug.weightKg),
      reps: String(sug.reps),
    };
  });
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

// Every card of an exercise shows the same fixed note. The one on screen may be newer
// than the answer that brings another card of it, and so may one that was confirmed
// while that answer was awaited (by exerciseId).
export function withShownNote<T extends { id: number; exerciseId: number; fixedNotes: string | null }>(
  card: T,
  shown: T[],
  confirmed: Map<number, string | null> = new Map()
): T {
  const same = shown.find((c) => c.id !== card.id && c.exerciseId === card.exerciseId);
  const newer = same ? same.fixedNotes : confirmed.get(card.exerciseId);
  return newer === undefined ? card : { ...card, fixedNotes: newer };
}

export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

const prefillText = (s: SuggestedSetLike) => ({
  weight: s.weightKg === null ? "" : String(s.weightKg),
  reps: String(s.reps),
});

// Day state change (33b): the suggestion was recomputed. A set not completed
// whose inputs are empty or still hold the old suggestion takes the new one;
// anything the user typed or completed is kept.
export function reprefillSets(
  sets: DraftSet[],
  oldSuggested: SuggestedSetLike[],
  newSuggested: SuggestedSetLike[]
): DraftSet[] {
  return sets.map((s, i) => {
    const next = newSuggested[i];
    if (!next || s.completed) return s;
    const old = oldSuggested[i] ? prefillText(oldSuggested[i]) : null;
    const empty = s.weight.trim() === "" && s.reps.trim() === "";
    const untouched = old !== null && s.weight === old.weight && s.reps === old.reps;
    return empty || untouched ? { ...s, ...prefillText(next) } : s;
  });
}
