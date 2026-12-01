import { describe, expect, it } from "vitest";
import { nextReplacedFrom, substituteCandidates, type CatalogEntry } from "./substitutes";

const ex = (id: number, name: string, primaryMuscle: CatalogEntry["primaryMuscle"], active = true): CatalogEntry => ({
  id,
  name,
  primaryMuscle,
  active,
});

const catalog = [
  ex(1, "Prensa", "cuads"),
  ex(2, "Sentadilla hack", "cuads"),
  ex(3, "Extensión de cuádriceps", "cuads"),
  ex(4, "Búlgara", "cuads"),
  ex(5, "Zancada vieja", "cuads", false),
  ex(6, "Curl femoral", "isquios"),
];

describe("substituteCandidates", () => {
  it("explicit substitutes first in stored order, then same muscle by name", () => {
    const out = substituteCandidates({ id: 1, primaryMuscle: "cuads", substituteIds: [3, 6] }, catalog, [1]);
    expect(out).toEqual([3, 6, 4, 2]);
  });

  it("skips inactive exercises, explicit or not", () => {
    const out = substituteCandidates({ id: 1, primaryMuscle: "cuads", substituteIds: [5] }, catalog, [1]);
    expect(out).not.toContain(5);
  });

  it("excludes the original, the current exercise and exercises in the session", () => {
    const out = substituteCandidates({ id: 1, primaryMuscle: "cuads", substituteIds: [] }, catalog, [2, 4]);
    expect(out).toEqual([3]);
  });

  it("no duplicates when an explicit substitute shares the muscle", () => {
    const out = substituteCandidates({ id: 1, primaryMuscle: "cuads", substituteIds: [2, 2] }, catalog, [1]);
    expect(out).toEqual([2, 4, 3]);
  });

  it("empty when nothing fits", () => {
    expect(substituteCandidates({ id: 6, primaryMuscle: "isquios", substituteIds: [] }, catalog, [6])).toEqual([]);
    expect(substituteCandidates({ id: 9, primaryMuscle: null, substituteIds: [] }, catalog, [9])).toEqual([]);
  });
});

describe("nextReplacedFrom", () => {
  it("A → B keeps A, B → C keeps A, C → A clears it", () => {
    expect(nextReplacedFrom(1, null, 2)).toBe(1);
    expect(nextReplacedFrom(2, 1, 3)).toBe(1);
    expect(nextReplacedFrom(3, 1, 1)).toBeNull();
  });
});
