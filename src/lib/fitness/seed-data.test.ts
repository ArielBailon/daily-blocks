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

  it("protects the triceps with target RIR >= 2 (rope isometric 3)", () => {
    for (const slug of ["triceps-cuerda-isometrico-polea", "jalon-triceps-unilateral-polea"]) {
      expect(EXERCISE_PARAMS[slug].speed).toBe("PROTECTED");
    }
    expect(EXERCISE_PARAMS["jalon-triceps-unilateral-polea"].substitutes).toEqual(["extension-triceps-maquina"]);
    for (const day of ROUTINE) {
      for (const x of day.exercises) {
        if (x.slug === "jalon-triceps-unilateral-polea") expect(x.rir).toBeGreaterThanOrEqual(2);
        if (x.slug === "triceps-cuerda-isometrico-polea") expect(x.rir).toBe(3);
      }
    }
  });

  it("matches the Lun · Push routine", () => {
    const push = ROUTINE.find((d) => d.key === "push")!;
    expect(push.exercises.map(({ slug, sets, reps, rir }) => [slug, sets, reps, rir])).toEqual([
      ["press-inclinado-barra", 3, "8", 2],
      ["fondos-sentado-maquina", 3, "10", 2],
      ["aperturas-maquina", 3, "8", 1],
      ["press-militar-barra-pie", 3, "6–8", 2],
      ["elevaciones-laterales-maquina", 4, "12", 1],
      ["jalon-triceps-unilateral-polea", 3, "10", 2],
      ["triceps-cuerda-isometrico-polea", 2, "10", 3],
      ["encogimientos-barra", 3, "10", 1],
      ["elevaciones-piernas-l", 3, "8–12", 1],
    ]);
    expect(EXERCISE_PARAMS["press-militar-barra-pie"]).toEqual({
      category: "COMPOUND_SECONDARY",
      equipment: "BARBELL",
      speed: "PROTECTED",
      substitutes: ["landmine-press-una-mano"],
    });
    expect(parseRepRange("10")).toEqual({ repMin: 10, repMax: 12 });
    expect(bySlug.get("fondos-sentado-maquina")?.muscles).toEqual({ pecho: 1, triceps: 0.5 });
    expect(EXERCISE_PARAMS["fondos-sentado-maquina"]).toEqual({
      category: "COMPOUND_SECONDARY",
      equipment: "MACHINE",
      speed: "PROTECTED",
      substitutes: ["press-plano-mancuernas"],
    });
  });

  it("plans 4 sets of standing calf raises on both leg days", () => {
    for (const key of ["legsA", "legsB"]) {
      const day = ROUTINE.find((d) => d.key === key)!;
      expect(day.exercises.find((x) => x.slug === "elevacion-talones-de-pie")?.sets, key).toBe(4);
    }
  });

  it("keeps the replaced Push exercises in the catalog as retired", () => {
    for (const slug of ["press-plano-barra", "press-hombro-maquina", "rompecraneos-mancuernas"]) {
      expect(bySlug.get(slug)?.active, slug).toBe(false);
    }
  });

  it("swaps the crunch for a timed plank on Legs A, kept as an alternative", () => {
    const legsA = ROUTINE.find((d) => d.key === "legsA")!;
    const slugs = legsA.exercises.map((x) => x.slug);
    expect(slugs).not.toContain("crunch-polea-arrodillado");
    expect(legsA.exercises.find((x) => x.slug === "plancha")).toMatchObject({ sets: 3, reps: "30–45", rir: 2 });
    expect(parseRepRange("30–45")).toEqual({ repMin: 30, repMax: 45 });
    expect(EXERCISE_PARAMS.plancha).toEqual({ category: "SMALL", equipment: "BODYWEIGHT" });
    expect(bySlug.get("crunch-polea-arrodillado")?.active ?? true).toBe(true);
  });

  it("swaps the pull-through for the barbell Romanian deadlift on Legs B", () => {
    const legsB = ROUTINE.find((d) => d.key === "legsB")!;
    expect(legsB.exercises[0]).toMatchObject({ slug: "peso-muerto-rumano", sets: 3, reps: "8", rir: 2 });
    expect(legsB.exercises.map((x) => x.slug)).not.toContain("pull-through-polea");
    expect(bySlug.get("pull-through-polea")?.active).toBe(false);
    const rdl = bySlug.get("peso-muerto-rumano")!;
    expect(rdl.active ?? true).toBe(true);
    expect(rdl.muscles).toMatchObject({ isquios: 1, gluteo: 0.5 });
    expect(EXERCISE_PARAMS["peso-muerto-rumano"].equipment).toBe("BARBELL");
  });

  it("goes up one step at a time where the steps are 5 kg or more", () => {
    for (const slug of ["jalon-pecho-maquina", "prensa-piernas", "extension-cuadriceps", "curl-femoral-sentado"]) {
      expect(EXERCISE_PARAMS[slug].speed ?? "NORMAL", slug).toBe("NORMAL");
    }
  });

  it("treats the neutral-grip row as the cable station it is", () => {
    expect(EXERCISE_PARAMS["remo-sentado-maquina-neutro"].equipment).toBe("CABLE");
  });
});
