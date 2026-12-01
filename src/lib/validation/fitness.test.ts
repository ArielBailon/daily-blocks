import { describe, expect, it } from "vitest";
import { finishSessionInput, fitnessSettingsInput, sessionUpdateInput } from "./fitness";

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
