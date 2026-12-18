import { describe, expect, it } from "vitest";
import { ROUTINE_DAY_KEYS } from "@/lib/validation/fitness";
import { checkedIndices, checklistFor, GYM_CHECKLIST, idsAt } from "./gym-checklist";

const titles = (key: string, list: "entrada" | "salida") =>
  checklistFor(key)[list].map((item) => item.title);

describe("GYM_CHECKLIST", () => {
  it("has 2 Entrada and 3 Salida items for each session type", () => {
    expect(Object.keys(GYM_CHECKLIST).sort()).toEqual([...ROUTINE_DAY_KEYS].sort());
    for (const key of ROUTINE_DAY_KEYS) {
      expect(GYM_CHECKLIST[key].entrada).toHaveLength(2);
      expect(GYM_CHECKLIST[key].salida).toHaveLength(3);
      expect(GYM_CHECKLIST[key].entrada[0].title).toBe("Muñecas + codos + antebrazos");
    }
  });

  it("uses stable kebab-case ids, unique in each list, with title and description", () => {
    for (const key of ROUTINE_DAY_KEYS) {
      for (const list of [GYM_CHECKLIST[key].entrada, GYM_CHECKLIST[key].salida]) {
        const ids = list.map((item) => item.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const item of list) {
          expect(item.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
          expect(item.title.trim()).not.toBe("");
          expect(item.description.trim()).not.toBe("");
        }
      }
    }
  });

  it("carries the trial titles", () => {
    expect(titles("push", "entrada")[1]).toBe(
      "Hombro: tijeras + rotación interna + rotación externa a 90°"
    );
    expect(titles("upper", "entrada")[1]).toBe(
      "Hombro: tijeras + rotación interna + rotación externa a 90°"
    );
    expect(titles("pull", "entrada")[1]).toBe(
      "Dorsal: estiramiento + retracción escapular + colgarse"
    );
    expect(titles("legsA", "entrada")[1]).toBe(
      "Cadera y cuádriceps: balanceos + sentadilla al aire + puente"
    );
    expect(titles("legsB", "entrada")[1]).toBe(
      "Bisagra: balanceos + buenos días + barra vacía + puente"
    );
    expect(titles("push", "salida")).toEqual(["Pectoral", "Hombro posterior", "Tríceps y antebrazos"]);
    expect(titles("pull", "salida")).toEqual(["Dorsal", "Bíceps y antebrazos", "Trapecio superior"]);
    expect(titles("legsA", "salida")).toEqual([
      "Cuádriceps y flexor de cadera",
      "Aductores",
      "Pantorrilla",
    ]);
    expect(titles("upper", "salida")).toEqual([
      "Pectoral y hombro posterior",
      "Dorsal",
      "Tríceps y antebrazos",
    ]);
    expect(titles("legsB", "salida")).toEqual([
      "Isquios",
      "Glúteo y abductores",
      "Pantorrilla y lumbar",
    ]);
  });
});

describe("checklistFor", () => {
  it("gives empty lists without a known session type", () => {
    expect(checklistFor(null)).toEqual({ entrada: [], salida: [] });
    expect(checklistFor("otro")).toEqual({ entrada: [], salida: [] });
    expect(checklistFor("toString")).toEqual({ entrada: [], salida: [] });
  });
});

describe("checkedIndices / idsAt", () => {
  const salida = GYM_CHECKLIST.push.salida;

  it("maps ids to ascending positions, ignoring unknown ids", () => {
    expect(checkedIndices(salida, ["triceps-antebrazos", "viejo", "pectoral"])).toEqual([0, 2]);
    expect(checkedIndices(salida, [])).toEqual([]);
  });

  it("maps positions to ids in list order, ignoring out-of-range and repeated ones", () => {
    expect(idsAt(salida, [2, 0, 9, 2])).toEqual(["pectoral", "triceps-antebrazos"]);
    expect(idsAt([], [0])).toEqual([]);
  });
});
