// Busy-machine substitutes (34a). Pure: no Prisma, no I/O.

import type { MuscleKey } from "./seed-data";

export type CatalogEntry = {
  id: number;
  name: string;
  primaryMuscle: MuscleKey | null;
  active: boolean;
};

// Candidates for a slot whose original exercise is `original`: its explicit
// substitutes first (active ones, stored order), then every other active
// exercise with the same primary muscle by name. `exclude` holds the current
// exercise and the exercises already in the session.
export function substituteCandidates(
  original: { id: number; primaryMuscle: MuscleKey | null; substituteIds: number[] },
  catalog: CatalogEntry[],
  exclude: number[]
): number[] {
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const skip = new Set([original.id, ...exclude]);
  const out: number[] = [];
  const take = (id: number) => {
    if (skip.has(id) || !byId.get(id)?.active) return;
    skip.add(id);
    out.push(id);
  };

  for (const id of original.substituteIds) take(id);
  if (original.primaryMuscle !== null) {
    catalog
      .filter((e) => e.primaryMuscle === original.primaryMuscle)
      .sort((a, b) => a.name.localeCompare(b.name, "es"))
      .forEach((e) => take(e.id));
  }
  return out;
}

// replacedFromExerciseId after replacing `current` with `target`: the slot's
// original is kept across chained replacements; going back to it clears it.
export function nextReplacedFrom(current: number, replacedFrom: number | null, target: number): number | null {
  const original = replacedFrom ?? current;
  return target === original ? null : original;
}
