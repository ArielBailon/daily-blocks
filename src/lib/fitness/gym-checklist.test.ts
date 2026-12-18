import { describe, expect, it } from "vitest";
import { ROUTINE_DAY_KEYS } from "@/lib/validation/fitness";
import {
  CHECKLIST_SINCE,
  checkedIndices,
  checklistFor,
  checklistProgress,
  GYM_CHECKLIST,
  idsAt,
  weekChecks,
} from "./gym-checklist";

const titles = (key: string, list: "entrada" | "salida") =>
  checklistFor(key)[list].map((item) => item.title);

const doses = (key: string, list: "entrada" | "salida") =>
  checklistFor(key)[list].map((item) => [item.title, item.description]);

describe("GYM_CHECKLIST", () => {
  it("covers every session type and opens Entrada with the daily wrist drill", () => {
    expect(Object.keys(GYM_CHECKLIST).sort()).toEqual([...ROUTINE_DAY_KEYS].sort());
    for (const key of ROUTINE_DAY_KEYS) {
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

  it("has one Entrada checkbox per exercise of the day, with its dose", () => {
    const hombro = [
      ["Tijeras de brazos", "2×10."],
      ["Rotación interna", "2×12."],
      ["Rotación externa a 90° en abducción", "2×12."],
    ];
    expect(doses("push", "entrada").slice(1)).toEqual(hombro);
    expect(doses("upper", "entrada").slice(1)).toEqual(hombro);
    expect(doses("pull", "entrada").slice(1)).toEqual([
      ["Estiramiento de dorsal colgado o en polea", "2×20 s."],
      ["Retracción escapular en polea", "2×12."],
      ["Colgarse de la barra", "2×15 s."],
    ]);
    expect(doses("legsA", "entrada").slice(1)).toEqual([
      ["Balanceo de piernas", "10 por pierna."],
      ["Sentadilla al aire", "2×10."],
      ["Puente de glúteo", "2×10."],
    ]);
    expect(doses("legsB", "entrada").slice(1)).toEqual([
      ["Balanceo de piernas", "10 por pierna."],
      ["Buenos días con peso corporal", "2×10."],
      ["Bisagra con barra vacía", "2×8."],
      ["Puente de glúteo", "2×10."],
    ]);
  });

  it("has one Salida checkbox per stretch, 1×30 s por lado, without forearms", () => {
    expect(titles("push", "salida")).toEqual([
      "Pectoral en marco de puerta",
      "Deltoide posterior cruzado",
      "Tríceps tras nuca suave (sin forzar el codo)",
    ]);
    expect(titles("pull", "salida")).toEqual([
      "Dorsal colgado o en rack",
      "Bíceps en pared",
      "Trapecio superior (oreja al hombro)",
    ]);
    expect(titles("legsA", "salida")).toEqual([
      "Cuádriceps de pie",
      "Flexor de cadera semiarrodillado",
      "Aductores en mariposa",
      "Gemelo en pared",
    ]);
    expect(titles("upper", "salida")).toEqual([
      "Pectoral en marco de puerta",
      "Deltoide posterior cruzado",
      "Dorsal en rack",
      "Tríceps tras nuca suave (sin forzar el codo)",
    ]);
    expect(titles("legsB", "salida")).toEqual([
      "Isquios supino con banda",
      "Glúteo en figura 4",
      "Abductores de pie cruzado",
      "Gemelo/sóleo en pared, rodilla flexionada",
      "Lumbar: rodillas al pecho",
    ]);
    for (const key of ROUTINE_DAY_KEYS) {
      for (const item of GYM_CHECKLIST[key].salida) {
        expect(item.description).toBe("1×30 s por lado.");
        expect(item.title.toLowerCase()).not.toContain("antebrazo");
      }
    }
  });

  it("keeps the ids of the items that did not change, so their checks still count", () => {
    const ids = (key: keyof typeof GYM_CHECKLIST, list: "entrada" | "salida") =>
      GYM_CHECKLIST[key][list].map((item) => item.id);
    expect(ids("push", "entrada")[0]).toBe("munecas-codos-antebrazos");
    expect(ids("push", "salida")).toEqual(expect.arrayContaining(["pectoral", "hombro-posterior"]));
    expect(ids("pull", "salida")).toEqual(expect.arrayContaining(["dorsal", "trapecio-superior"]));
    expect(ids("legsA", "salida")).toContain("aductores");
    expect(ids("legsB", "salida")).toContain("isquios");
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
    expect(checkedIndices(salida, ["triceps-nuca", "viejo", "pectoral"])).toEqual([0, 2]);
    expect(checkedIndices(salida, [])).toEqual([]);
  });

  it("maps positions to ids in list order, ignoring out-of-range and repeated ones", () => {
    expect(idsAt(salida, [2, 0, 9, 2])).toEqual(["pectoral", "triceps-nuca"]);
    expect(idsAt([], [0])).toEqual([]);
  });
});

describe("checklistProgress (47d)", () => {
  it("counts checked items of the current lists only, once each", () => {
    expect(
      checklistProgress(
        "push",
        ["tijeras-brazos", "hombro", "tijeras-brazos"],
        ["pectoral", "hombro-posterior", "triceps-nuca"]
      )
    ).toEqual({ entrada: { done: 1, total: 4 }, salida: { done: 3, total: 3 } });
  });

  it("gives 0/0 without a session type", () => {
    expect(checklistProgress(null, ["tijeras-brazos"], [])).toEqual({
      entrada: { done: 0, total: 0 },
      salida: { done: 0, total: 0 },
    });
  });
});

describe("weekChecks (47d)", () => {
  it("adds up Entrada and Salida of every session", () => {
    expect(
      weekChecks([
        {
          routineDayKey: "push",
          entryChecked: ["munecas-codos-antebrazos", "tijeras-brazos"],
          exitChecked: ["pectoral", "hombro-posterior", "triceps-nuca"],
        },
        { routineDayKey: "pull", entryChecked: [], exitChecked: [] },
      ])
    ).toEqual({ done: 5, total: 14 });
  });

  it("gives 0/0 without sessions", () => {
    expect(weekChecks([])).toEqual({ done: 0, total: 0 });
  });
});

describe("CHECKLIST_SINCE", () => {
  it("is a YYYY-MM-DD date", () => {
    expect(CHECKLIST_SINCE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
