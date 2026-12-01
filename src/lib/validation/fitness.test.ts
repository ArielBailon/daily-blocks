import { describe, expect, it } from "vitest";
import { sessionUpdateInput } from "./fitness";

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
