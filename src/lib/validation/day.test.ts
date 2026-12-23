import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { blockUpdateInput, generateDayInput } from "./day";

function message(schema: z.ZodType, input: unknown): string | null {
  const parsed = schema.safeParse(input);
  return parsed.success ? null : parsed.error.issues[0].message;
}

describe("generateDayInput", () => {
  const range = { startTime: "06:30", endTime: "23:00" };

  it("accepts :00 and :30 times, with and without the optional fields", () => {
    expect(generateDayInput.parse(range)).toEqual(range);
    const full = { ...range, presetId: 1, confirmRemoval: true };
    expect(generateDayInput.parse(full)).toEqual(full);
  });

  it("rejects times off the half hour or not in HH:MM", () => {
    for (const time of ["06:15", "24:00", "6:30"]) {
      for (const field of ["startTime", "endTime"]) {
        expect(message(generateDayInput, { ...range, [field]: time }), `${field} ${time}`).toBe(
          "Las horas deben terminar en :00 o :30"
        );
      }
    }
  });

  it("requires both times", () => {
    expect(message(generateDayInput, { endTime: "23:00" })).toBe("La hora es obligatoria");
    expect(message(generateDayInput, { startTime: "06:30" })).toBe("La hora es obligatoria");
  });

  it("requires the start to be before the end", () => {
    for (const startTime of ["23:00", "23:30"]) {
      expect(message(generateDayInput, { ...range, startTime }), startTime).toBe(
        "La hora de inicio debe ser menor que la de fin"
      );
    }
  });

  it("rejects a preset id that is not a positive integer", () => {
    for (const presetId of [0, -1, 1.5]) {
      expect(message(generateDayInput, { ...range, presetId }), String(presetId)).not.toBeNull();
    }
  });
});

describe("blockUpdateInput", () => {
  it("accepts each field on its own", () => {
    for (const input of [{ activity: "Leer" }, { completed: false }, { tag: "DEEP" }]) {
      expect(blockUpdateInput.parse(input)).toEqual(input);
    }
  });

  it("takes an empty activity and a null tag as changes, to clear them", () => {
    for (const input of [{ activity: "" }, { tag: null }]) {
      expect(blockUpdateInput.parse(input)).toEqual(input);
    }
  });

  it("trims the activity before measuring its 200 characters", () => {
    expect(blockUpdateInput.parse({ activity: "  Leer " })).toEqual({ activity: "Leer" });
    const longest = "a".repeat(200);
    expect(blockUpdateInput.parse({ activity: ` ${longest} ` })).toEqual({ activity: longest });
    expect(message(blockUpdateInput, { activity: `${longest}a` })).toBe(
      "La actividad no puede superar 200 caracteres"
    );
  });

  it("rejects an unknown tag", () => {
    expect(message(blockUpdateInput, { tag: "NOPE" })).toBe("Etiqueta inválida");
  });

  it("rejects a body without known fields", () => {
    for (const input of [{}, { startTime: "06:30" }]) {
      expect(message(blockUpdateInput, input)).toBe("No hay cambios que guardar");
    }
  });
});
