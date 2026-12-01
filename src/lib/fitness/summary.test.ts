import { describe, expect, it } from "vitest";
import { compareTonnage, formatSuggested, restSummary, tonnage } from "./summary";

describe("tonnage", () => {
  it("sums kg × reps of completed sets with reps > 0", () => {
    expect(
      tonnage([
        { weightKg: 60, reps: 8, completed: true },
        { weightKg: 62.5, reps: 6, completed: true },
        { weightKg: 0, reps: 12, completed: true },
        { weightKg: 100, reps: 5, completed: false },
        { weightKg: 50, reps: 0, completed: true },
        { weightKg: null, reps: 10, completed: true },
        { weightKg: 40, reps: null, completed: true },
      ])
    ).toBe(855);
  });
});

describe("compareTonnage", () => {
  it("up, down and equal", () => {
    expect(compareTonnage(4230, 3920)).toEqual({ previous: 3920, diffKg: 310, diffPct: 8 });
    expect(compareTonnage(3000, 4000)).toEqual({ previous: 4000, diffKg: -1000, diffPct: -25 });
    expect(compareTonnage(1000, 1000)).toEqual({ previous: 1000, diffKg: 0, diffPct: 0 });
  });

  it("earlier 0 has no percent; no earlier session has no comparison", () => {
    expect(compareTonnage(500, 0)).toEqual({ previous: 0, diffKg: 500, diffPct: null });
    expect(compareTonnage(500, null)).toEqual({ previous: null });
  });
});

describe("restSummary", () => {
  it("averages actual rest against the targets of the same sets", () => {
    expect(
      restSummary([
        { restSecActual: 150, targetSec: 180 },
        { restSecActual: 160, targetSec: 120 },
        { restSecActual: null, targetSec: 60 },
      ])
    ).toEqual({ avgSec: 155, targetSec: 150 });
  });

  it("null without rest data", () => {
    expect(restSummary([])).toBeNull();
    expect(restSummary([{ restSecActual: null, targetSec: 90 }])).toBeNull();
  });
});

describe("formatSuggested", () => {
  it("shares the weight, PC for 0 kg, reps only without weight, mixed sets", () => {
    expect(formatSuggested([{ weightKg: 62.5, reps: 8 }, { weightKg: 62.5, reps: 8 }])).toBe("62.5×8 · 8");
    expect(formatSuggested([{ weightKg: 0, reps: 12 }])).toBe("PC×12");
    expect(formatSuggested([{ weightKg: null, reps: 8 }, { weightKg: null, reps: 8 }])).toBe("8 · 8 reps");
    expect(formatSuggested([{ weightKg: 60, reps: 10 }, { weightKg: 55, reps: 9 }])).toBe("60×10 · 55×9");
    expect(formatSuggested([])).toBe("");
  });
});
