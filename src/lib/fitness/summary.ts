// Post-session summary (34c): pure parts. The loader is session-summary.ts.

type SetLike = { weightKg: number | null; reps: number | null; completed: boolean };

// Σ kg × reps over completed sets with reps > 0 (0 kg adds nothing).
export function tonnage(sets: SetLike[]): number {
  return sets.reduce(
    (sum, s) => (s.completed && s.reps !== null && s.reps > 0 ? sum + (s.weightKg ?? 0) * s.reps : sum),
    0
  );
}

export type TonnageComparison =
  | { previous: null }
  | { previous: number; diffKg: number; diffPct: number | null };

export function compareTonnage(current: number, previous: number | null): TonnageComparison {
  if (previous === null) return { previous: null };
  const diffKg = Math.round(current - previous);
  return {
    previous: Math.round(previous),
    diffKg,
    diffPct: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
  };
}

// Average actual rest vs the average target of the same sets; sets without a
// measured rest are ignored.
export function restSummary(
  sets: { restSecActual: number | null; targetSec: number }[]
): { avgSec: number; targetSec: number } | null {
  const measured = sets.filter((s) => s.restSecActual !== null);
  if (measured.length === 0) return null;
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  return {
    avgSec: avg(measured.map((s) => s.restSecActual!)),
    targetSec: avg(measured.map((s) => s.targetSec)),
  };
}

// "62.5×8 · 8 · 8" when every set shares the weight (PC for 0 kg, "8 · 8 reps"
// without a weight); otherwise each set as formatSet does.
export function formatSuggested(sets: { weightKg: number | null; reps: number }[]): string {
  if (sets.length === 0) return "";
  const label = (w: number) => (w === 0 ? "PC" : String(Number(w.toFixed(2))));
  const reps = sets.map((s) => s.reps).join(" · ");
  const weights = new Set(sets.map((s) => s.weightKg));
  if (weights.size === 1) {
    const w = sets[0].weightKg;
    return w === null ? `${reps} reps` : `${label(w)}×${reps}`;
  }
  return sets.map((s) => (s.weightKg === null ? `${s.reps} reps` : `${label(s.weightKg)}×${s.reps}`)).join(" · ");
}
