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
