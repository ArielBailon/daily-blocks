import type { ROUTINE_DAY_KEYS } from "@/lib/validation/fitness";

// Gym checklist (47): what to do on the way in (Entrada) and on the way out
// (Salida) of each session type. Edit this file and push; no migration needed.
// - Titles and descriptions can change freely.
// - Sessions store the ids of the checked items, so changing or removing an
//   `id` makes the checks saved under the old id stop counting.

export type ChecklistItem = { id: string; title: string; description: string };

// First day of the trial (YYYY-MM-DD, America/Guayaquil). Sessions dated
// before it show no Entrada/Salida in History and do not count in the weekly
// indicator (47d). Change it here to move the start of the trial.
export const CHECKLIST_SINCE = "2026-12-18";

type RoutineDayKey = (typeof ROUTINE_DAY_KEYS)[number];

type SessionChecklist = { entrada: ChecklistItem[]; salida: ChecklistItem[] };

// One item per exercise: the title names it and the description is the dose.
// Only "Muñecas + codos + antebrazos" groups several drills, every day.
const item = (id: string, title: string, description: string): ChecklistItem => ({
  id,
  title,
  description,
});

// Salida stretches: 1×30 s por lado each.
const hold = (id: string, title: string): ChecklistItem => item(id, title, "1×30 s por lado.");

const MUNECAS = item(
  "munecas-codos-antebrazos",
  "Muñecas + codos + antebrazos",
  "Rotación de muñeca 10 por lado y dirección, flexión y extensión suave de codo sin carga 10 reps, estiramiento de flexores y extensores de antebrazo 20 s cada uno."
);

const HOMBRO = [
  item("tijeras-brazos", "Tijeras de brazos", "2×10."),
  item("rotacion-interna", "Rotación interna", "2×12."),
  item("rotacion-externa-90", "Rotación externa a 90° en abducción", "2×12."),
];

const BALANCEO = item("balanceo-piernas", "Balanceo de piernas", "10 por pierna.");
const PUENTE = item("puente-gluteo", "Puente de glúteo", "2×10.");

const PECTORAL = hold("pectoral", "Pectoral en marco de puerta");
const DELTOIDE = hold("hombro-posterior", "Deltoide posterior cruzado");
const TRICEPS = hold("triceps-nuca", "Tríceps tras nuca suave (sin forzar el codo)");

export const GYM_CHECKLIST: Record<RoutineDayKey, SessionChecklist> = {
  push: {
    entrada: [MUNECAS, ...HOMBRO],
    salida: [PECTORAL, DELTOIDE, TRICEPS],
  },
  pull: {
    entrada: [
      MUNECAS,
      item("estiramiento-dorsal", "Estiramiento de dorsal colgado o en polea", "2×20 s."),
      item("retraccion-escapular", "Retracción escapular en polea", "2×12."),
      item("colgarse-barra", "Colgarse de la barra", "2×15 s."),
    ],
    salida: [
      hold("dorsal", "Dorsal colgado o en rack"),
      hold("biceps-pared", "Bíceps en pared"),
      hold("trapecio-superior", "Trapecio superior (oreja al hombro)"),
    ],
  },
  legsA: {
    entrada: [
      MUNECAS,
      BALANCEO,
      item("sentadilla-aire", "Sentadilla al aire", "2×10."),
      PUENTE,
    ],
    salida: [
      hold("cuadriceps-pie", "Cuádriceps de pie"),
      hold("flexor-cadera", "Flexor de cadera semiarrodillado"),
      hold("aductores", "Aductores en mariposa"),
      hold("gemelo-pared", "Gemelo en pared"),
    ],
  },
  upper: {
    entrada: [MUNECAS, ...HOMBRO],
    salida: [PECTORAL, DELTOIDE, hold("dorsal", "Dorsal en rack"), TRICEPS],
  },
  legsB: {
    entrada: [
      MUNECAS,
      BALANCEO,
      item("buenos-dias", "Buenos días con peso corporal", "2×10."),
      item("bisagra-barra-vacia", "Bisagra con barra vacía", "2×8."),
      PUENTE,
    ],
    salida: [
      hold("isquios", "Isquios supino con banda"),
      hold("gluteo-figura-4", "Glúteo en figura 4"),
      hold("abductores-cruzado", "Abductores de pie cruzado"),
      hold("gemelo-soleo-pared", "Gemelo/sóleo en pared, rodilla flexionada"),
      hold("lumbar-rodillas-pecho", "Lumbar: rodillas al pecho"),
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

export type Progress = { done: number; total: number };

// Checked items over list length, per list. Ids not in the current list, or
// repeated, do not count.
export function checklistProgress(
  key: string | null,
  entryChecked: string[],
  exitChecked: string[]
): { entrada: Progress; salida: Progress } {
  const { entrada, salida } = checklistFor(key);
  const progress = (items: ChecklistItem[], ids: string[]): Progress => ({
    done: items.filter((item) => ids.includes(item.id)).length,
    total: items.length,
  });
  return { entrada: progress(entrada, entryChecked), salida: progress(salida, exitChecked) };
}

// Entrada + Salida of every session, added up (weekly indicator, 47d).
export function weekChecks(
  sessions: { routineDayKey: string | null; entryChecked: string[]; exitChecked: string[] }[]
): Progress {
  return sessions.reduce(
    (sum, s) => {
      const { entrada, salida } = checklistProgress(s.routineDayKey, s.entryChecked, s.exitChecked);
      return {
        done: sum.done + entrada.done + salida.done,
        total: sum.total + entrada.total + salida.total,
      };
    },
    { done: 0, total: 0 }
  );
}
