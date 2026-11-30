import { describe, expect, it } from "vitest";
import { parseRepRange } from "./params";
import { EXERCISE_PARAMS, EXERCISES, ROUTINE } from "./seed-data";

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

  it("gives every exercise a category and equipment, and nothing else", () => {
    for (const e of EXERCISES) {
      expect(EXERCISE_PARAMS[e.slug], e.slug).toBeDefined();
    }
    expect(Object.keys(EXERCISE_PARAMS).sort()).toEqual(EXERCISES.map((e) => e.slug).sort());
  });

  it("points substitutes at existing, active exercises", () => {
    for (const [slug, params] of Object.entries(EXERCISE_PARAMS)) {
      for (const sub of params.substitutes ?? []) {
        expect(bySlug.get(sub)?.active ?? true, `${slug} -> ${sub}`).toBe(true);
        expect(bySlug.has(sub), `${slug} -> ${sub}`).toBe(true);
        expect(sub).not.toBe(slug);
      }
    }
  });

  it("parses every routine rep text into a range", () => {
    for (const day of ROUTINE) {
      for (const x of day.exercises) {
        expect(parseRepRange(x.reps), `${day.key}: ${x.slug} "${x.reps}"`).not.toBeNull();
      }
    }
  });

  it("pairs each superset group as two consecutive slots on the same day", () => {
    for (const day of ROUTINE) {
      const groups = new Map<string, number[]>();
      day.exercises.forEach((x, i) => {
        if (x.superset) groups.set(x.superset, [...(groups.get(x.superset) ?? []), i]);
      });
      for (const [group, idx] of groups) {
        expect(idx.length, `${day.key} ${group}`).toBe(2);
        expect(idx[1] - idx[0], `${day.key} ${group}`).toBe(1);
      }
    }
    const upper = ROUTINE.find((d) => d.key === "upper")!;
    expect(upper.exercises.filter((x) => x.superset === "A").map((x) => x.slug)).toEqual([
      "curl-bayesiano-polea",
      "jalon-triceps-unilateral-polea",
    ]);
  });

  it("protects the triceps with target RIR >= 2 (rompecráneos 3)", () => {
    for (const slug of ["rompecraneos-mancuernas", "jalon-triceps-unilateral-polea"]) {
      expect(EXERCISE_PARAMS[slug].speed).toBe("PROTECTED");
      expect(EXERCISE_PARAMS[slug].substitutes).toEqual(["extension-triceps-maquina"]);
    }
    for (const day of ROUTINE) {
      for (const x of day.exercises) {
        if (x.slug === "jalon-triceps-unilateral-polea") expect(x.rir).toBeGreaterThanOrEqual(2);
        if (x.slug === "rompecraneos-mancuernas") expect(x.rir).toBe(3);
      }
    }
  });
});
