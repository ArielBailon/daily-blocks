import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { buildBlockTimes } from "@/lib/blocks";
import { createPresetInput, presetBlocks, updatePresetInput } from "./preset";

function message(schema: z.ZodType, input: unknown): string | null {
  const parsed = schema.safeParse(input);
  return parsed.success ? null : parsed.error.issues[0].message;
}

const block = { startTime: "06:30", activity: "Leer", tag: null };

describe("createPresetInput", () => {
  it("accepts names of 1 and 50 characters, trimmed", () => {
    expect(createPresetInput.parse({ name: " A " })).toEqual({ name: "A" });
    const longest = "a".repeat(50);
    expect(createPresetInput.parse({ name: ` ${longest} `, copyFromId: 1 })).toEqual({
      name: longest,
      copyFromId: 1,
    });
  });

  it("rejects an empty or too long name", () => {
    for (const name of ["", "   "]) {
      expect(message(createPresetInput, { name })).toBe("El nombre no puede estar vacío");
    }
    expect(message(createPresetInput, { name: "a".repeat(51) })).toBe(
      "El nombre no puede superar 50 caracteres"
    );
  });

  it("rejects a copy id that is not a positive integer", () => {
    for (const copyFromId of [0, -1, 1.5]) {
      expect(message(createPresetInput, { name: "A", copyFromId }), String(copyFromId)).not.toBeNull();
    }
  });
});

describe("updatePresetInput", () => {
  it("accepts each field on its own, and an empty block list", () => {
    for (const input of [{ name: "A" }, { blocks: [block] }, { blocks: [] }, { isDefault: true }]) {
      expect(updatePresetInput.parse(input)).toEqual(input);
    }
  });

  it("cannot unmark the default preset", () => {
    expect(message(updatePresetInput, { isDefault: false })).toBe(
      "Solo se puede marcar como predeterminada"
    );
  });

  it("rejects a body without known fields", () => {
    for (const input of [{}, { copyFromId: 1 }]) {
      expect(message(updatePresetInput, input)).toBe("No hay cambios que guardar");
    }
  });
});

describe("presetBlocks", () => {
  const fullDay = buildBlockTimes("00:00", "23:30").map((startTime) => ({ ...block, startTime }));

  it("accepts the 48 blocks of a day and no more", () => {
    expect(fullDay).toHaveLength(48);
    expect(presetBlocks.parse(fullDay)).toEqual(fullDay);
    expect(message(presetBlocks, [...fullDay, block])).toBe("Máximo 48 bloques");
  });

  it("rejects a repeated time", () => {
    expect(message(presetBlocks, [block, { ...block, activity: "Gym" }])).toBe(
      "Hay horas repetidas"
    );
  });

  it("trims the activity before measuring its 200 characters", () => {
    const longest = "a".repeat(200);
    expect(presetBlocks.parse([{ ...block, activity: ` ${longest} ` }])).toEqual([
      { ...block, activity: longest },
    ]);
  });

  it.each([
    ["a time off the half hour", { startTime: "06:15" }, "Las horas deben terminar en :00 o :30"],
    [
      "a too long activity",
      { activity: "a".repeat(201) },
      "La actividad no puede superar 200 caracteres",
    ],
    ["an unknown tag", { tag: "NOPE" }, "Etiqueta inválida"],
    ["a missing tag", { tag: undefined }, "Etiqueta inválida"],
  ])("rejects %s", (_name, change, error) => {
    expect(message(presetBlocks, [{ ...block, ...change }])).toBe(error);
  });
});
