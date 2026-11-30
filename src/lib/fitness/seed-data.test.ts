import { describe, expect, it } from "vitest";
import { EXERCISES, ROUTINE } from "./seed-data";

describe("seed data", () => {
  const bySlug = new Map(EXERCISES.map((e) => [e.slug, e]));

  it("has unique exercise slugs", () => {
    expect(bySlug.size).toBe(EXERCISES.length);
  });

  it("only uses catalog exercises that are active in the routine", () => {
    for (const day of ROUTINE) {
      for (const x of day.exercises) {
        const exercise = bySlug.get(x.slug);
        expect(exercise, `${day.key}: ${x.slug}`).toBeDefined();
        expect(exercise?.active ?? true, `${day.key}: ${x.slug}`).toBe(true);
      }
    }
  });
});
