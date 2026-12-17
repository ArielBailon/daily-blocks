// Fitness catalog and routine. Pure data (type-only imports): prisma/seed.ts
// upserts it and the weekly-volume logic reads the planned sets from ROUTINE.

import type { Equipment, ExerciseCategory, ProgressionSpeed } from "./params";

export type MuscleKey =
  | "pecho"
  | "espalda"
  | "deltLat"
  | "deltPost"
  | "deltFront"
  | "biceps"
  | "triceps"
  | "cuads"
  | "isquios"
  | "gluteo"
  | "aductores"
  | "pantorrilla"
  | "abdomen"
  | "trapecio"
  | "antebrazo";

export type MuscleMap = Partial<Record<MuscleKey, 1 | 0.5>>;

export const MUSCLE_GROUPS: {
  key: MuscleKey;
  label: string;
  mev: number;
  mavLow: number;
  mavHigh: number;
}[] = [
  { key: "pecho", label: "Pecho", mev: 8, mavLow: 12, mavHigh: 20 },
  { key: "espalda", label: "Espalda", mev: 10, mavLow: 14, mavHigh: 22 },
  { key: "deltLat", label: "Deltoide lateral", mev: 8, mavLow: 16, mavHigh: 22 },
  { key: "deltPost", label: "Deltoide posterior", mev: 6, mavLow: 10, mavHigh: 16 },
  { key: "deltFront", label: "Deltoide frontal", mev: 0, mavLow: 6, mavHigh: 8 },
  { key: "biceps", label: "Bíceps", mev: 8, mavLow: 14, mavHigh: 20 },
  { key: "triceps", label: "Tríceps", mev: 6, mavLow: 10, mavHigh: 14 },
  { key: "cuads", label: "Cuádriceps", mev: 8, mavLow: 12, mavHigh: 18 },
  { key: "isquios", label: "Isquios", mev: 6, mavLow: 10, mavHigh: 16 },
  { key: "gluteo", label: "Glúteo", mev: 0, mavLow: 4, mavHigh: 12 },
  { key: "aductores", label: "Aductores", mev: 0, mavLow: 4, mavHigh: 10 },
  { key: "pantorrilla", label: "Pantorrilla", mev: 8, mavLow: 12, mavHigh: 16 },
  { key: "abdomen", label: "Abdomen", mev: 0, mavLow: 16, mavHigh: 20 },
  { key: "trapecio", label: "Trapecio", mev: 0, mavLow: 12, mavHigh: 20 },
  { key: "antebrazo", label: "Antebrazo", mev: 0, mavLow: 4, mavHigh: 8 },
];

export type ExerciseSeed = {
  slug: string;
  name: string;
  muscles: MuscleMap;
  isElbowFriendly?: boolean;
  // false = retired: hidden from "Añadir ejercicio", kept for past sessions.
  active?: boolean;
  // Fixed notes: written on create, or only while the row has none (user-owned).
  notes?: string;
};

// Routine exercises first, then the alternatives offered only in "Añadir ejercicio".
export const EXERCISES: ExerciseSeed[] = [
  { slug: "press-inclinado-barra", name: "Press inclinado con barra", muscles: { pecho: 1, deltFront: 0.5, triceps: 0.5 } },
  {
    slug: "press-pecho-maquina-palancas",
    name: "Press de pecho horizontal en máquina de palancas",
    muscles: { pecho: 1, deltFront: 0.5, triceps: 0.5 },
    notes:
      "Asiento: agarres a la altura de los pezones; empujar recto al frente; codos a 45–60°; no bloquear de golpe. Altura del asiento: __",
  },
  { slug: "aperturas-maquina", name: "Aperturas en máquina", muscles: { pecho: 1 } },
  {
    slug: "press-militar-barra-pie",
    name: "Press militar con barra de pie",
    muscles: { deltFront: 1, deltLat: 0.5, triceps: 0.5 },
    notes:
      "Glúteos y abdomen apretados, sin arquear la zona lumbar; barra en línea recta junto a la cara; no bloquear el codo de golpe; parar si el codo pasa de 3/10",
  },
  { slug: "elevaciones-laterales-maquina", name: "Elevaciones laterales en máquina", muscles: { deltLat: 1 } },
  { slug: "antebrazo-polea-alta-neutro", name: "Antebrazo en polea alta, agarre neutro", muscles: { antebrazo: 1 } },
  { slug: "curl-inverso-extension-muneca", name: "Curl inverso / extensión de muñeca", muscles: { antebrazo: 1 } },
  { slug: "jalon-triceps-unilateral-polea", name: "Jalón de tríceps unilateral en polea", muscles: { triceps: 1 } },
  {
    slug: "triceps-cuerda-isometrico-polea",
    name: "Jalón de tríceps en polea con cuerda e isométrico",
    muscles: { triceps: 1 },
  },
  { slug: "elevaciones-piernas-l", name: "Elevaciones de piernas en L", muscles: { abdomen: 1 } },
  { slug: "dominadas", name: "Dominadas", muscles: { espalda: 1, biceps: 0.5 } },
  { slug: "jalon-pecho-maquina", name: "Jalón al pecho en máquina", muscles: { espalda: 1, biceps: 0.5 } },
  { slug: "remo-sentado-maquina-neutro", name: "Remo sentado en máquina, agarre neutro", muscles: { espalda: 1, deltPost: 0.5, biceps: 0.5 } },
  { slug: "pullover-polea-de-pie", name: "Pullover en polea de pie", muscles: { espalda: 1 } },
  { slug: "pec-deck-inverso", name: "Pec deck inverso", muscles: { deltPost: 1 } },
  { slug: "curl-bayesiano-polea", name: "Curl bayesiano en polea", muscles: { biceps: 1 } },
  { slug: "curl-martillo-mancuernas", name: "Curl martillo con mancuernas", muscles: { biceps: 1 } },
  { slug: "encogimientos-barra", name: "Encogimientos con barra", muscles: { trapecio: 1 } },
  { slug: "prensa-piernas", name: "Prensa de piernas", muscles: { cuads: 1, gluteo: 0.5 } },
  { slug: "extension-cuadriceps", name: "Extensión de cuádriceps", muscles: { cuads: 1 } },
  { slug: "curl-femoral-sentado", name: "Curl femoral sentado", muscles: { isquios: 1 } },
  { slug: "aduccion-cadera-maquina", name: "Aducción de cadera en máquina", muscles: { aductores: 1 } },
  {
    slug: "elevacion-talones-de-pie",
    name: "Elevación de talones de pie",
    muscles: { pantorrilla: 1 },
    notes: "En la máquina de sentadillas",
  },
  { slug: "hiperextensiones-banco-45", name: "Hiperextensiones en banco 45°", muscles: { gluteo: 0.5, isquios: 0.5 } },
  { slug: "plancha", name: "Plancha", muscles: { abdomen: 1 } },
  { slug: "remo-sentado-polea-barra-ancha", name: "Remo sentado en polea, barra ancha", muscles: { espalda: 1, deltPost: 0.5, biceps: 0.5 } },
  { slug: "jalon-unilateral-arrodillado-polea", name: "Jalón unilateral arrodillado en polea", muscles: { espalda: 1 } },
  { slug: "face-pull-polea", name: "Face pull en polea", muscles: { deltPost: 1, trapecio: 0.5 } },
  { slug: "peso-muerto-rumano", name: "Peso muerto rumano con barra", muscles: { isquios: 1, gluteo: 0.5 } },
  { slug: "prensa-pies-altos-separados", name: "Prensa con pies altos y separados", muscles: { gluteo: 1, cuads: 0.5 } },
  { slug: "abduccion-cadera-maquina", name: "Abducción de cadera en máquina", muscles: { gluteo: 1 } },
  // Alternatives. Former routine exercises stay (past sessions reference them)
  // but are marked inactive.
  // Busy-machine substitute of press-pecho-maquina-palancas (active again).
  { slug: "press-plano-mancuernas", name: "Press plano con mancuernas", muscles: { pecho: 1, deltFront: 0.5, triceps: 0.5 }, notes: "Agarre semineutro" },
  { slug: "landmine-press-una-mano", name: "Landmine press de pie a una mano", muscles: { deltFront: 1, pecho: 0.5, triceps: 0.5 } },
  // Retired from Lun · Push (fix "Cambio de rutina Lunes · Push").
  { slug: "press-plano-barra", name: "Press plano con barra", muscles: { pecho: 1, deltFront: 0.5, triceps: 0.5 }, active: false },
  { slug: "press-hombro-maquina", name: "Press de hombro en máquina", muscles: { deltFront: 1, deltLat: 0.5, triceps: 0.5 }, active: false },
  { slug: "extension-triceps-tras-nuca-polea", name: "Extensión de tríceps tras nuca en polea (cuerda)", muscles: { triceps: 1 }, active: false },
  { slug: "remo-en-t", name: "Remo en T", muscles: { espalda: 1, deltPost: 0.5, biceps: 0.5 }, active: false },
  // Reconfiguración de diciembre 2026: rompecráneos fuera por el codo,
  // pull-through sustituido por el peso muerto rumano con barra.
  { slug: "rompecraneos-mancuernas", name: "Rompecráneos con mancuernas", muscles: { triceps: 1 }, active: false },
  { slug: "pull-through-polea", name: "Pull-through en polea", muscles: { gluteo: 1, isquios: 0.5 }, active: false },
  // Former Legs A slot, replaced by the plank; still offered as an alternative.
  { slug: "crunch-polea-arrodillado", name: "Crunch en polea arrodillado", muscles: { abdomen: 1 } },
  { slug: "peso-muerto-rumano-mancuernas", name: "Peso muerto rumano con mancuernas", muscles: { isquios: 1, gluteo: 0.5 } },
  { slug: "hiperextensiones-45-gluteo", name: "Hiperextensiones 45° con énfasis en glúteo", muscles: { gluteo: 1, isquios: 0.5 } },
  { slug: "elevacion-talones-sentado", name: "Elevación de talones sentado", muscles: { pantorrilla: 1 }, active: false },
  { slug: "extension-triceps-maquina", name: "Extensión de tríceps en máquina", muscles: { triceps: 1 } },
  { slug: "press-pecho-maquina", name: "Press de pecho en máquina", muscles: { pecho: 1, deltFront: 0.5, triceps: 0.5 } },
  { slug: "elevaciones-laterales-mancuernas", name: "Elevaciones laterales con mancuernas", muscles: { deltLat: 1 } },
  { slug: "elevacion-lateral-polea", name: "Elevación lateral en polea", muscles: { deltLat: 1 } },
  { slug: "remo-mancuerna-una-mano", name: "Remo con mancuerna a una mano", muscles: { espalda: 1, deltPost: 0.5, biceps: 0.5 } },
  { slug: "curl-inclinado-mancuernas", name: "Curl inclinado con mancuernas", muscles: { biceps: 1 } },
  { slug: "sentadilla-hack", name: "Sentadilla hack", muscles: { cuads: 1, gluteo: 0.5 } },
  { slug: "sentadilla-bulgara", name: "Sentadilla búlgara", muscles: { cuads: 1, gluteo: 1 } },
  { slug: "curl-femoral-acostado", name: "Curl femoral acostado", muscles: { isquios: 1 } },
  { slug: "press-pallof", name: "Press Pallof", muscles: { abdomen: 1 } },
];

// Workout Engine parameters per exercise (feature 31a). Category picks the
// default rest, equipment the default load step (FitnessSettings). Routine
// exercises follow the master plan; alternatives are inferred from the name.
export type ExerciseParamsSeed = {
  category: ExerciseCategory;
  equipment: Equipment;
  speed?: ProgressionSpeed; // default NORMAL
  substitutes?: string[]; // slugs
};

export const EXERCISE_PARAMS: Record<string, ExerciseParamsSeed> = {
  // Routine
  "press-inclinado-barra": { category: "COMPOUND_MAIN", equipment: "BARBELL" },
  "press-pecho-maquina-palancas": {
    category: "COMPOUND_MAIN",
    equipment: "MACHINE",
    substitutes: ["press-plano-mancuernas"],
  },
  dominadas: { category: "COMPOUND_MAIN", equipment: "BODYWEIGHT" },
  "prensa-piernas": { category: "COMPOUND_MAIN", equipment: "MACHINE", speed: "FAST" },
  "jalon-pecho-maquina": { category: "COMPOUND_SECONDARY", equipment: "MACHINE", speed: "FAST" },
  // A cable station (Long Pull), not a machine: same selector as the wide-bar row.
  "remo-sentado-maquina-neutro": { category: "COMPOUND_SECONDARY", equipment: "CABLE", speed: "FAST" },
  "remo-sentado-polea-barra-ancha": { category: "COMPOUND_SECONDARY", equipment: "CABLE", speed: "FAST" },
  "jalon-unilateral-arrodillado-polea": { category: "COMPOUND_SECONDARY", equipment: "CABLE", speed: "FAST" },
  "press-militar-barra-pie": {
    category: "COMPOUND_SECONDARY",
    equipment: "BARBELL",
    speed: "PROTECTED",
    substitutes: ["landmine-press-una-mano"],
  },
  "prensa-pies-altos-separados": { category: "COMPOUND_SECONDARY", equipment: "MACHINE" },
  "peso-muerto-rumano": {
    category: "COMPOUND_SECONDARY",
    equipment: "BARBELL",
    substitutes: ["peso-muerto-rumano-mancuernas"],
  },
  "hiperextensiones-banco-45": { category: "COMPOUND_SECONDARY", equipment: "BODYWEIGHT" },
  "aperturas-maquina": { category: "ISOLATION", equipment: "MACHINE" },
  "elevaciones-laterales-maquina": { category: "ISOLATION", equipment: "MACHINE", speed: "SLOW" },
  "pullover-polea-de-pie": { category: "ISOLATION", equipment: "CABLE" },
  "pec-deck-inverso": { category: "ISOLATION", equipment: "MACHINE", speed: "SLOW" },
  "face-pull-polea": { category: "ISOLATION", equipment: "CABLE", speed: "SLOW" },
  "curl-bayesiano-polea": { category: "ISOLATION", equipment: "CABLE" },
  "curl-martillo-mancuernas": { category: "ISOLATION", equipment: "DUMBBELL" },
  "encogimientos-barra": { category: "ISOLATION", equipment: "BARBELL" },
  "extension-cuadriceps": { category: "ISOLATION", equipment: "MACHINE", speed: "FAST" },
  "curl-femoral-sentado": { category: "ISOLATION", equipment: "MACHINE", speed: "FAST" },
  "aduccion-cadera-maquina": { category: "ISOLATION", equipment: "MACHINE" },
  "abduccion-cadera-maquina": { category: "ISOLATION", equipment: "MACHINE" },
  "jalon-triceps-unilateral-polea": {
    category: "ISOLATION",
    equipment: "CABLE",
    speed: "PROTECTED",
    substitutes: ["extension-triceps-maquina"],
  },
  // Elbow therapy, not load work.
  "triceps-cuerda-isometrico-polea": { category: "ISOLATION", equipment: "CABLE", speed: "PROTECTED" },
  "elevacion-talones-de-pie": { category: "SMALL", equipment: "MACHINE" },
  "elevaciones-piernas-l": { category: "SMALL", equipment: "BODYWEIGHT" },
  // Timed: the seconds go in the reps field.
  plancha: { category: "SMALL", equipment: "BODYWEIGHT" },
  "antebrazo-polea-alta-neutro": { category: "SMALL", equipment: "CABLE", speed: "SLOW" },
  "curl-inverso-extension-muneca": { category: "SMALL", equipment: "DUMBBELL", speed: "SLOW" },
  // Alternatives (inferred from the name)
  "extension-triceps-maquina": { category: "ISOLATION", equipment: "MACHINE" },
  "peso-muerto-rumano-mancuernas": { category: "COMPOUND_SECONDARY", equipment: "DUMBBELL" },
  "hiperextensiones-45-gluteo": { category: "COMPOUND_SECONDARY", equipment: "BODYWEIGHT" },
  "press-pecho-maquina": { category: "COMPOUND_SECONDARY", equipment: "MACHINE" },
  "elevaciones-laterales-mancuernas": { category: "ISOLATION", equipment: "DUMBBELL", speed: "SLOW" },
  "elevacion-lateral-polea": { category: "ISOLATION", equipment: "CABLE", speed: "SLOW" },
  "remo-mancuerna-una-mano": { category: "COMPOUND_SECONDARY", equipment: "DUMBBELL", speed: "FAST" },
  "curl-inclinado-mancuernas": { category: "ISOLATION", equipment: "DUMBBELL" },
  "sentadilla-hack": { category: "COMPOUND_MAIN", equipment: "MACHINE" },
  "sentadilla-bulgara": { category: "COMPOUND_SECONDARY", equipment: "DUMBBELL" },
  "curl-femoral-acostado": { category: "ISOLATION", equipment: "MACHINE", speed: "FAST" },
  "press-pallof": { category: "SMALL", equipment: "CABLE" },
  "press-plano-mancuernas": { category: "COMPOUND_MAIN", equipment: "DUMBBELL" },
  "landmine-press-una-mano": { category: "COMPOUND_SECONDARY", equipment: "BARBELL" },
  // Retired (inactive), kept for past sessions
  "press-plano-barra": { category: "COMPOUND_MAIN", equipment: "BARBELL" },
  "press-hombro-maquina": { category: "COMPOUND_SECONDARY", equipment: "MACHINE" },
  "extension-triceps-tras-nuca-polea": { category: "ISOLATION", equipment: "CABLE" },
  "remo-en-t": { category: "COMPOUND_SECONDARY", equipment: "BARBELL", speed: "FAST" },
  "rompecraneos-mancuernas": {
    category: "ISOLATION",
    equipment: "DUMBBELL",
    speed: "PROTECTED",
    substitutes: ["extension-triceps-maquina"],
  },
  "pull-through-polea": { category: "COMPOUND_SECONDARY", equipment: "CABLE" },
  "crunch-polea-arrodillado": { category: "SMALL", equipment: "CABLE" },
  "elevacion-talones-sentado": { category: "SMALL", equipment: "MACHINE" },
};

export type RoutineExerciseSeed = {
  slug: string;
  sets: number;
  reps: string;
  rir: number;
  note?: string;
  // Superset group; slots sharing it are done back to back, in order.
  superset?: string;
};

export type RoutineDaySeed = {
  key: "push" | "pull" | "legsA" | "upper" | "legsB";
  label: string;
  subtitle: string;
  // 1 = Monday ... 7 = Sunday
  dayOfWeek: number;
  exercises: RoutineExerciseSeed[];
  warmup: string[];
  cooldown: string[];
};

export const DRILL_9090 =
  "90/90 supino con pies en banco · 3–5 min de respiración diafragmática (inhala 4 s, exhala 6 s, lumbar apoyada)";

export const ROUTINE: RoutineDaySeed[] = [
  {
    key: "push",
    label: "Lun · Push",
    subtitle: "Pecho · hombro · tríceps",
    dayOfWeek: 1,
    exercises: [
      { slug: "press-inclinado-barra", sets: 3, reps: "8", rir: 2 },
      { slug: "press-pecho-maquina-palancas", sets: 3, reps: "8–10", rir: 2, note: "Alternativa: press plano con mancuernas, agarre semineutro, 3×8–10" },
      { slug: "aperturas-maquina", sets: 3, reps: "8", rir: 1 },
      { slug: "press-militar-barra-pie", sets: 3, reps: "6–8", rir: 2, note: "Alternativa: landmine press de pie a una mano, 3×10, RIR 2" },
      { slug: "elevaciones-laterales-maquina", sets: 4, reps: "12", rir: 1 },
      { slug: "jalon-triceps-unilateral-polea", sets: 3, reps: "10", rir: 2, note: "+ isométrico de 30 s al final de cada serie" },
      {
        slug: "triceps-cuerda-isometrico-polea",
        sets: 2,
        reps: "10",
        rir: 3,
        note: "Terapia del codo, no de carga: 10 reps controladas con una pausa de ~30 s a mitad del recorrido (codo a ~90°). Si el codo pasa de 3/10, baja carga y rango; nunca empujes a través del dolor",
      },
      { slug: "encogimientos-barra", sets: 3, reps: "10", rir: 1, note: "Pausa de 1 s arriba" },
      { slug: "elevaciones-piernas-l", sets: 3, reps: "10", rir: 1 },
    ],
    warmup: [
      "5 min bici o elíptica suave",
      "Rotación externa con banda 2×12",
      "Band pull-aparts 2×15",
      "Flexiones escapulares 1×10",
      "Aproximación press inclinado 50 % × 8 y 70 % × 4",
    ],
    cooldown: [
      "Pectoral en marco de puerta 2×30 s/lado",
      "Deltoide anterior en pared 30 s/lado",
      "Tríceps suave tras nuca 30 s, sin dolor en el codo",
      DRILL_9090,
    ],
  },
  {
    key: "pull",
    label: "Mar · Pull",
    subtitle: "Espalda · bíceps · antebrazo",
    dayOfWeek: 2,
    exercises: [
      { slug: "dominadas", sets: 3, reps: "6–8", rir: 2, note: "Si logras 3×8 limpias, añade lastre" },
      { slug: "jalon-pecho-maquina", sets: 3, reps: "10", rir: 2 },
      { slug: "remo-sentado-maquina-neutro", sets: 3, reps: "10", rir: 2 },
      { slug: "pullover-polea-de-pie", sets: 3, reps: "12", rir: 1 },
      { slug: "pec-deck-inverso", sets: 4, reps: "12–15", rir: 1 },
      { slug: "curl-bayesiano-polea", sets: 3, reps: "10", rir: 1 },
      { slug: "curl-martillo-mancuernas", sets: 3, reps: "10", rir: 1, note: "También trabaja antebrazo" },
      { slug: "antebrazo-polea-alta-neutro", sets: 3, reps: "12–15", rir: 2, note: "Excéntrica de 2–3 s; carga ligera" },
      { slug: "curl-inverso-extension-muneca", sets: 3, reps: "12–15", rir: 2, note: "Excéntrica de 2–3 s; carga ligera" },
    ],
    warmup: [
      "5 min remo ergómetro o elíptica",
      "Colgado pasivo 2×20 s",
      "Dislocaciones con banda 1×10",
      "Gato-camello 1×8",
      "Face pull ligero 1×15",
      "Aproximación dominadas 1×3 asistidas",
    ],
    cooldown: [
      "Dorsal colgado o en rack 2×30 s",
      "Bíceps en pared 30 s/lado",
      "Trapecio superior 30 s/lado",
      DRILL_9090,
    ],
  },
  {
    key: "legsA",
    label: "Mié · Legs A",
    subtitle: "Cuádriceps",
    dayOfWeek: 3,
    exercises: [
      { slug: "prensa-piernas", sets: 4, reps: "12", rir: 2 },
      { slug: "extension-cuadriceps", sets: 4, reps: "12", rir: 1 },
      { slug: "curl-femoral-sentado", sets: 3, reps: "12", rir: 1 },
      { slug: "aduccion-cadera-maquina", sets: 4, reps: "10", rir: 1 },
      { slug: "elevacion-talones-de-pie", sets: 6, reps: "12", rir: 1, note: "Pausa de 1 s abajo, en estiramiento" },
      { slug: "elevaciones-laterales-maquina", sets: 4, reps: "12", rir: 1 },
      { slug: "hiperextensiones-banco-45", sets: 3, reps: "8", rir: 2 },
      { slug: "elevaciones-piernas-l", sets: 3, reps: "10", rir: 1 },
      { slug: "plancha", sets: 3, reps: "30–45", rir: 2, note: "Por tiempo: anota los segundos en el campo de reps, con peso 0" },
    ],
    warmup: [
      "5 min bici estática",
      "Balanceo de pierna frontal y lateral 10/lado",
      "Movilidad 90/90 dinámica 6/lado",
      "Rodilla a la pared 10/lado",
      "Sentadilla goblet ligera 1×10",
      "Aproximación prensa 50 % × 10 y 70 % × 5",
    ],
    cooldown: [
      "Cuádriceps de pie 30 s/lado",
      "Flexor de cadera semiarrodillado 30 s/lado",
      "Aductores en mariposa 45 s",
      "Gemelo en pared 30 s/lado",
      DRILL_9090,
    ],
  },
  {
    key: "upper",
    label: "Vie · Upper",
    subtitle: "Torso completo",
    dayOfWeek: 5,
    exercises: [
      { slug: "press-inclinado-barra", sets: 3, reps: "8–10", rir: 2 },
      { slug: "remo-sentado-polea-barra-ancha", sets: 3, reps: "8", rir: 2, note: "Torso fijo, codos a ~45°" },
      { slug: "aperturas-maquina", sets: 3, reps: "10–12", rir: 1 },
      { slug: "jalon-unilateral-arrodillado-polea", sets: 3, reps: "10", rir: 1 },
      { slug: "elevaciones-laterales-maquina", sets: 4, reps: "12–15", rir: 1 },
      { slug: "face-pull-polea", sets: 3, reps: "12–15", rir: 1 },
      { slug: "encogimientos-barra", sets: 3, reps: "10", rir: 1 },
      { slug: "curl-bayesiano-polea", sets: 3, reps: "10", rir: 1, note: "Superserie A1 con el tríceps", superset: "A" },
      { slug: "jalon-triceps-unilateral-polea", sets: 3, reps: "10", rir: 2, note: "Superserie A2 · + isométrico de 30 s", superset: "A" },
    ],
    warmup: [
      "5 min elíptica",
      "Rotación externa con banda 2×12",
      "Band pull-aparts 2×15",
      "Colgado pasivo 1×20 s",
      "Aproximación press inclinado 50 % × 8 y 70 % × 4",
    ],
    cooldown: [
      "Pectoral en marco de puerta 30 s/lado",
      "Dorsal en rack 30 s/lado",
      "Deltoide posterior cruzado 30 s/lado",
      DRILL_9090,
    ],
  },
  {
    key: "legsB",
    label: "Sáb · Legs B",
    subtitle: "Posterior",
    dayOfWeek: 6,
    exercises: [
      { slug: "peso-muerto-rumano", sets: 3, reps: "8", rir: 2, note: "Carga total con la barra de 20 kg. Cadera atrás, espalda neutra. Alternativa: peso muerto rumano con mancuernas 3×10" },
      { slug: "curl-femoral-sentado", sets: 4, reps: "10–12", rir: 1 },
      { slug: "prensa-pies-altos-separados", sets: 4, reps: "10–12", rir: 2 },
      { slug: "extension-cuadriceps", sets: 3, reps: "12–15", rir: 1 },
      { slug: "abduccion-cadera-maquina", sets: 4, reps: "12", rir: 1 },
      { slug: "elevacion-talones-de-pie", sets: 6, reps: "12–15", rir: 1, note: "Pausa de 1 s abajo, en estiramiento" },
      { slug: "elevaciones-laterales-maquina", sets: 4, reps: "12", rir: 1 },
      { slug: "elevaciones-piernas-l", sets: 3, reps: "10", rir: 1 },
    ],
    warmup: [
      "5 min caminadora inclinada",
      "Bisagra de cadera con palo 1×10",
      "Puente de glúteo 1×15",
      "Inchworm 1×5",
      "Balanceo de pierna 10/lado",
      "Aproximación peso muerto rumano ligero 1×10",
    ],
    cooldown: [
      "Isquios supino con banda 45 s/lado",
      "Glúteo en figura 4 45 s/lado",
      "Flexor de cadera semiarrodillado 30 s/lado",
      "Sóleo en pared, rodilla flexionada, 30 s/lado",
      DRILL_9090,
    ],
  },
];

export const DEFAULT_GOAL = {
  startKg: 80,
  goalLowKg: 69,
  goalHighKg: 70,
  targetRateKgPerWeek: 0.5,
  phase: "CUT" as const,
};
