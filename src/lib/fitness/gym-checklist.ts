import type { ROUTINE_DAY_KEYS } from "@/lib/validation/fitness";

// Gym checklist (47): what to do on the way in (Entrada) and on the way out
// (Salida) of each session type. Edit this file and push; no migration needed.
// - Titles and descriptions can change freely.
// - Sessions store the ids of the checked items, so changing or removing an
//   `id` makes the checks saved under the old id stop counting.

export type ChecklistItem = { id: string; title: string; description: string };

type RoutineDayKey = (typeof ROUTINE_DAY_KEYS)[number];

type SessionChecklist = { entrada: ChecklistItem[]; salida: ChecklistItem[] };

const HOLD = "Estático de 30 s por lado.";

const MUNECAS: ChecklistItem = {
  id: "munecas-codos-antebrazos",
  title: "Muñecas + codos + antebrazos",
  description:
    "Rotación de muñeca 10 por lado y dirección, flexión y extensión suave de codo sin carga 10 reps, estiramiento de flexores y extensores de antebrazo 20 s cada uno.",
};

const HOMBRO: ChecklistItem = {
  id: "hombro",
  title: "Hombro: tijeras + rotación interna + rotación externa a 90°",
  description:
    "Tijeras de brazos 2x10, rotación interna 2x12, rotación externa a 90° en abducción 2x12.",
};

const TRICEPS: ChecklistItem = {
  id: "triceps-antebrazos",
  title: "Tríceps y antebrazos",
  description: `Tríceps suave, brazo arriba, sin forzar el codo. ${HOLD}`,
};

const DORSAL: ChecklistItem = { id: "dorsal", title: "Dorsal", description: HOLD };

const hold = (id: string, title: string): ChecklistItem => ({ id, title, description: HOLD });

export const GYM_CHECKLIST: Record<RoutineDayKey, SessionChecklist> = {
  push: {
    entrada: [MUNECAS, HOMBRO],
    salida: [hold("pectoral", "Pectoral"), hold("hombro-posterior", "Hombro posterior"), TRICEPS],
  },
  pull: {
    entrada: [
      MUNECAS,
      {
        id: "dorsal",
        title: "Dorsal: estiramiento + retracción escapular + colgarse",
        description:
          "Estiramiento de dorsal colgado o apoyado en polea 2x20 s, retracción escapular en polea 2x12, colgarse de la barra 2x15 s.",
      },
    ],
    salida: [
      DORSAL,
      hold("biceps-antebrazos", "Bíceps y antebrazos"),
      hold("trapecio-superior", "Trapecio superior"),
    ],
  },
  legsA: {
    entrada: [
      MUNECAS,
      {
        id: "cadera-cuadriceps",
        title: "Cadera y cuádriceps: balanceos + sentadilla al aire + puente",
        description:
          "Balanceo de piernas 10 por pierna, sentadilla al aire 2x10, puente de glúteo 2x10.",
      },
    ],
    salida: [
      hold("cuadriceps-flexor-cadera", "Cuádriceps y flexor de cadera"),
      hold("aductores", "Aductores"),
      hold("pantorrilla", "Pantorrilla"),
    ],
  },
  upper: {
    entrada: [MUNECAS, HOMBRO],
    salida: [hold("pectoral-hombro-posterior", "Pectoral y hombro posterior"), DORSAL, TRICEPS],
  },
  legsB: {
    entrada: [
      MUNECAS,
      {
        id: "bisagra",
        title: "Bisagra: balanceos + buenos días + barra vacía + puente",
        description:
          "Balanceo de piernas 10 por pierna, buenos días con peso corporal 2x10, bisagra de cadera con barra vacía 2x8, puente de glúteo 2x10.",
      },
    ],
    salida: [
      hold("isquios", "Isquios"),
      hold("gluteo-abductores", "Glúteo y abductores"),
      hold("pantorrilla-lumbar", "Pantorrilla y lumbar"),
    ],
  },
};

const NONE: SessionChecklist = { entrada: [], salida: [] };

// Both lists of a session type; empty for a session without a routine day.
export function checklistFor(key: string | null): SessionChecklist {
  return key !== null && Object.hasOwn(GYM_CHECKLIST, key)
    ? GYM_CHECKLIST[key as RoutineDayKey]
    : NONE;
}

// Positions (ascending) of the items whose id is in `ids`; unknown ids are ignored.
export function checkedIndices(items: ChecklistItem[], ids: string[]): number[] {
  return items.flatMap((item, i) => (ids.includes(item.id) ? [i] : []));
}

// Ids at those positions, in list order and without repeats; positions outside
// the list are ignored (a client may still hold an older version of the list).
export function idsAt(items: ChecklistItem[], indices: number[]): string[] {
  return items.filter((_, i) => indices.includes(i)).map((item) => item.id);
}
