import { describe, expect, it } from "vitest";
import {
  checklistItemInput,
  finishSessionInput,
  fitnessSettingsInput,
  restTimerInput,
  sessionUpdateInput,
} from "./fitness";

const notes = (value: unknown) =>
  sessionUpdateInput.safeParse({ exerciseNotes: [{ exerciseId: 3, notes: value }] });

describe("exerciseNotes", () => {
  it("trims the notes", () => {
    const parsed = notes("  Asiento 4, agarre neutro \n");
    expect(parsed.success && parsed.data.exerciseNotes).toEqual([
      { exerciseId: 3, notes: "Asiento 4, agarre neutro" },
    ]);
  });

  it("stores empty or blank notes as null", () => {
    for (const value of ["", "   ", null]) {
      const parsed = notes(value);
      expect(parsed.success && parsed.data.exerciseNotes?.[0].notes).toBeNull();
    }
  });

  it("accepts 500 characters and rejects 501", () => {
    expect(notes("a".repeat(500)).success).toBe(true);
    const tooLong = notes("a".repeat(501));
    expect(tooLong.success).toBe(false);
    expect(tooLong.error?.issues[0].message).toBe("Las notas no pueden superar 500 caracteres");
  });

  it("counts the limit after trimming", () => {
    expect(notes(` ${"a".repeat(500)} `).success).toBe(true);
  });

  it("rejects non-text notes and a missing exercise id", () => {
    expect(notes(42).success).toBe(false);
    expect(sessionUpdateInput.safeParse({ exerciseNotes: [{ notes: "x" }] }).success).toBe(false);
  });
});

const rirSet = (rir?: unknown) =>
  sessionUpdateInput.safeParse({
    exercises: [
      { id: 1, sets: [{ weightKg: 60, reps: 8, completed: true, ...(rir !== undefined && { rir }) }] },
    ],
  });

describe("set rir", () => {
  it("accepts 0..3 and null", () => {
    for (const value of [0, 1, 2, 3, null]) {
      const parsed = rirSet(value);
      expect(parsed.success && parsed.data.exercises?.[0].sets[0].rir).toBe(value);
    }
  });

  it("treats an omitted rir as null", () => {
    const parsed = rirSet();
    expect(parsed.success && parsed.data.exercises?.[0].sets[0].rir).toBeNull();
  });

  it("rejects 4, -1 and 1.5", () => {
    for (const value of [4, -1, 1.5, "2"]) expect(rirSet(value).success).toBe(false);
  });
});

describe("returnAfterDays", () => {
  it("accepts 1..90 whole days", () => {
    for (const v of [1, 10, 90]) expect(fitnessSettingsInput.safeParse({ returnAfterDays: v }).success).toBe(true);
  });
  it("rejects 0, 91 and fractions", () => {
    for (const v of [0, 91, 2.5]) expect(fitnessSettingsInput.safeParse({ returnAfterDays: v }).success).toBe(false);
  });
});

describe("readiness and returnSession", () => {
  const ok = (body: unknown) => sessionUpdateInput.safeParse(body).success;

  it("accepts a full readiness, null and returnSession 1 or null", () => {
    expect(ok({ readiness: { sleep: 1, energy: 5, pain: 3 } })).toBe(true);
    expect(ok({ readiness: null })).toBe(true);
    expect(ok({ returnSession: 1 })).toBe(true);
    expect(ok({ returnSession: null })).toBe(true);
  });

  it("rejects out-of-range or partial readiness", () => {
    expect(ok({ readiness: { sleep: 0, energy: 3, pain: 3 } })).toBe(false);
    expect(ok({ readiness: { sleep: 3, energy: 6, pain: 3 } })).toBe(false);
    expect(ok({ readiness: { sleep: 3, energy: 3 } })).toBe(false);
    expect(ok({ readiness: { sleep: 2.5, energy: 3, pain: 3 } })).toBe(false);
  });

  it("rejects returnSession 2 or 3", () => {
    expect(ok({ returnSession: 2 })).toBe(false);
    expect(ok({ returnSession: 3 })).toBe(false);
  });
});

describe("finishSessionInput", () => {
  it("accepts an empty body as no elbow answer", () => {
    const parsed = finishSessionInput.safeParse({});
    expect(parsed.success && parsed.data.elbowPain).toBeNull();
  });
  it("accepts 0..10 and null", () => {
    for (const v of [0, 7, 10, null]) {
      const parsed = finishSessionInput.safeParse({ elbowPain: v });
      expect(parsed.success && parsed.data.elbowPain).toBe(v);
    }
  });
  it("rejects 11, -1 and 4.5", () => {
    for (const v of [11, -1, 4.5]) expect(finishSessionInput.safeParse({ elbowPain: v }).success).toBe(false);
  });
});

describe("replaceExercise", () => {
  const ok = (v: unknown) => sessionUpdateInput.safeParse({ replaceExercise: v }).success;
  it("needs integer id and exerciseId", () => {
    expect(ok({ id: 3, exerciseId: 7 })).toBe(true);
    expect(ok({ id: 3 })).toBe(false);
    expect(ok({ exerciseId: 7 })).toBe(false);
    expect(ok({ id: 1.5, exerciseId: 7 })).toBe(false);
    expect(ok({ id: "3", exerciseId: 7 })).toBe(false);
  });
});

describe("plate and warning settings", () => {
  const ok = (v: unknown) => fitnessSettingsInput.safeParse(v).success;
  it("bar 1..50 kg in 0.25 steps", () => {
    expect(ok({ barWeightKg: 20 })).toBe(true);
    expect(ok({ barWeightKg: 7.25 })).toBe(true);
    for (const v of [0, 51, 20.1]) expect(ok({ barWeightKg: v })).toBe(false);
  });
  it("plates: 1..10 distinct sizes 0.25..50 in 0.25 steps", () => {
    expect(ok({ plateSizesKg: [25, 20, 2.5, 1.25] })).toBe(true);
    for (const v of [[], [0], [0.3], [60], [5, 5], Array.from({ length: 11 }, (_, i) => i + 1), "25 20"]) {
      expect(ok({ plateSizesKg: v })).toBe(false);
    }
  });
  it("warning 20..240 whole minutes", () => {
    expect(ok({ sessionWarnMin: 75 })).toBe(true);
    for (const v of [19, 241, 75.5]) expect(ok({ sessionWarnMin: v })).toBe(false);
  });
});

describe("walk", () => {
  const walk = (value: Record<string, unknown>) => sessionUpdateInput.safeParse({ walk: value });
  const message = (value: Record<string, unknown>) => walk(value).error?.issues[0].message;

  it("accepts valid values and nulls", () => {
    const parsed = walk({ inclinePct: 10.5, speedKmh: 5.5, distanceKm: 2.15, durationMin: 20 });
    expect(parsed.success && parsed.data.walk).toEqual({
      inclinePct: 10.5,
      speedKmh: 5.5,
      distanceKm: 2.15,
      durationMin: 20,
    });
    expect(walk({ inclinePct: null, speedKmh: null, distanceKm: null, durationMin: null }).success).toBe(true);
  });

  it("keeps omitted keys omitted", () => {
    const parsed = walk({ speedKmh: 6 });
    expect(parsed.success && parsed.data.walk).toEqual({ speedKmh: 6 });
  });

  it("accepts each range edge", () => {
    for (const value of [
      { inclinePct: 0 },
      { inclinePct: 30 },
      { speedKmh: 0.5 },
      { speedKmh: 20 },
      { distanceKm: 0 },
      { distanceKm: 50 },
      { durationMin: 1 },
      { durationMin: 180 },
    ]) {
      expect(walk(value).success).toBe(true);
    }
  });

  it("rejects values out of range", () => {
    expect(message({ inclinePct: 30.5 })).toBe("La inclinación va de 0 a 30 %");
    expect(message({ inclinePct: -0.5 })).toBe("La inclinación va de 0 a 30 %");
    expect(message({ speedKmh: 0.4 })).toBe("La velocidad va de 0.5 a 20 km/h");
    expect(message({ speedKmh: 20.1 })).toBe("La velocidad va de 0.5 a 20 km/h");
    expect(message({ distanceKm: 50.01 })).toBe("La distancia va de 0 a 50 km");
    expect(message({ durationMin: 0 })).toBe("La duración va de 1 a 180 min");
    expect(message({ durationMin: 181 })).toBe("La duración va de 1 a 180 min");
  });

  it("rejects values off the step", () => {
    expect(message({ inclinePct: 10.3 })).toBe("La inclinación va en pasos de 0.5");
    expect(message({ speedKmh: 5.55 })).toBe("La velocidad va en pasos de 0.1");
    expect(message({ distanceKm: 2.125 })).toBe("La distancia va en pasos de 0.01");
    expect(message({ durationMin: 20.5 })).toBe("La duración debe ser un entero");
  });

  it("does not reject floating point steps", () => {
    expect(walk({ speedKmh: 0.1 + 5.2, distanceKm: 0.1 + 0.2 }).success).toBe(true);
  });

  it("rejects non-numbers", () => {
    expect(message({ speedKmh: "5" })).toBe("La velocidad debe ser un número");
  });
});

describe("client times (43)", () => {
  const sets = (set: Record<string, unknown>) =>
    sessionUpdateInput.safeParse({
      exercises: [{ id: 5, sets: [{ weightKg: 60, reps: 8, completed: true, ...set }] }],
    });

  it("parses a set's completedAt to a Date", () => {
    const parsed = sets({ completedAt: "2026-12-10T18:42:05Z" });
    expect(parsed.success && parsed.data.exercises?.[0].sets[0].completedAt).toEqual(
      new Date("2026-12-10T18:42:05Z")
    );
  });

  it("accepts an offset and leaves completedAt out when omitted", () => {
    expect(sets({ completedAt: "2026-12-10T13:42:05.250-05:00" }).success).toBe(true);
    const parsed = sets({});
    expect(parsed.success && parsed.data.exercises?.[0].sets[0].completedAt).toBeUndefined();
  });

  it.each(["2026-12-10", "2026-12-10T18:42:05", "ayer", 1765392125000])(
    "rejects completedAt %j",
    (value) => {
      const parsed = sets({ completedAt: value });
      expect(parsed.success).toBe(false);
      expect(parsed.error?.issues[0].message).toBe("La hora debe ser una fecha ISO 8601");
    }
  );

  it("parses finishedAt and still accepts an empty finish body", () => {
    const parsed = finishSessionInput.safeParse({ finishedAt: "2026-12-10T19:30:00Z" });
    expect(parsed.success && parsed.data.finishedAt).toEqual(new Date("2026-12-10T19:30:00Z"));
    const empty = finishSessionInput.safeParse({});
    expect(empty.success && empty.data).toEqual({ elbowPain: null });
  });

  it("rejects an invalid finishedAt", () => {
    expect(finishSessionInput.safeParse({ finishedAt: "luego" }).success).toBe(false);
  });

  it("accepts notify on every rest operation and rejects a non-boolean", () => {
    for (const op of [
      { op: "done", sessionExerciseId: 1, setNumber: 1 },
      { op: "adjust", deltaSec: 30 },
      { op: "skip" },
    ]) {
      expect(restTimerInput.safeParse({ ...op, notify: false }).success).toBe(true);
    }
    expect(restTimerInput.safeParse({ op: "skip", notify: "no" }).success).toBe(false);
  });
});

describe("checklistItemInput (47b)", () => {
  const item = { list: "entrada", itemId: "tijeras-brazos", checked: true };
  const error = (body: unknown) => checklistItemInput.safeParse(body).error?.issues[0].message;

  it("accepts one item of Entrada or Salida", () => {
    expect(checklistItemInput.safeParse(item).success).toBe(true);
    expect(checklistItemInput.safeParse({ ...item, list: "salida", checked: false }).success).toBe(true);
  });

  it("rejects a bad list, item, mark or an extra field", () => {
    expect(error({ ...item, list: "otra" })).toBe("La lista debe ser entrada o salida");
    expect(error({ ...item, itemId: "" })).toBe("El ítem debe ser un texto");
    expect(error({ ...item, itemId: 3 })).toBe("El ítem debe ser un texto");
    expect(error({ ...item, itemId: "a".repeat(101) })).toBe("El ítem debe ser un texto");
    expect(error({ ...item, checked: "sí" })).toBe("Marcado debe ser verdadero o falso");
    expect(error({ ...item, extra: 1 })).toBe("Campo desconocido");
  });
});

describe("checklist by position (F-24)", () => {
  it("is no longer accepted", () => {
    expect(sessionUpdateInput.safeParse({ warmupChecked: [1] }).success).toBe(false);
    expect(sessionUpdateInput.safeParse({ cooldownChecked: [0] }).success).toBe(false);
    expect(sessionUpdateInput.parse({ warmupChecked: [1], cardioDone: true })).toEqual({ cardioDone: true });
  });
});
