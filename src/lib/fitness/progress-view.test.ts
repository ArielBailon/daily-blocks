import { describe, expect, it } from "vitest";
import { resolveWeek, sortByActivity } from "./progress-view";

const current = "2026-12-07"; // Monday

describe("resolveWeek", () => {
  it.each([undefined, null, ""])("uses the current week without a value (%j)", (raw) => {
    expect(resolveWeek(raw, current)).toBe(current);
  });

  it("keeps a Monday", () => {
    expect(resolveWeek("2026-11-30", current)).toBe("2026-11-30");
  });

  it("moves a mid-week day to its Monday", () => {
    expect(resolveWeek("2026-11-26", current)).toBe("2026-11-23");
    expect(resolveWeek("2026-12-06", current)).toBe("2026-11-30");
  });

  it("keeps a later day of the current week in the current week", () => {
    expect(resolveWeek("2026-12-10", current)).toBe(current);
  });

  it("clamps a future week to the current one", () => {
    expect(resolveWeek("2026-12-14", current)).toBe(current);
  });

  it.each(["semana", "2026-02-30", "2026-12-7"])("ignores invalid %j", (raw) => {
    expect(resolveWeek(raw, current)).toBe(current);
  });
});

describe("sortByActivity", () => {
  const ex = (name: string, sessions: number) => ({
    name,
    sessions: Array.from({ length: sessions }, () => ({})),
  });

  it("puts more sessions first", () => {
    const sorted = sortByActivity([ex("A", 1), ex("B", 3), ex("C", 2)]);
    expect(sorted.map((e) => e.name)).toEqual(["B", "C", "A"]);
  });

  it("breaks ties by Spanish name order", () => {
    const sorted = sortByActivity([ex("Remo", 2), ex("Ñandú", 2), ex("Elevación", 2), ex("Nórdico", 2)]);
    expect(sorted.map((e) => e.name)).toEqual(["Elevación", "Nórdico", "Ñandú", "Remo"]);
  });

  it("does not mutate the input", () => {
    const input = [ex("A", 1), ex("B", 2)];
    sortByActivity(input);
    expect(input.map((e) => e.name)).toEqual(["A", "B"]);
  });
});
