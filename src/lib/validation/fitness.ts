import { z } from "zod";
import { parseDateKey } from "@/lib/date";
import { WALK_FIELDS, walkValueError, type WalkField } from "@/lib/fitness/walk";

export const ROUTINE_DAY_KEYS = ["push", "pull", "legsA", "upper", "legsB"] as const;

const dateKey = z
  .string("La fecha debe ser texto")
  .refine((v) => parseDateKey(v) !== null, "Fecha inválida (usa YYYY-MM-DD)");

export const createSessionInput = z.object({
  routineDayKey: z.enum(ROUTINE_DAY_KEYS, "Día de rutina inválido"),
});

// A time recorded on an offline client (43); the server bounds it with
// acceptClientTime. Parsed to a Date.
const clientTime = z
  .iso.datetime({ offset: true, error: "La hora debe ser una fecha ISO 8601" })
  .transform((v) => new Date(v));

const setInput = z.object({
  weightKg: z
    .number("El peso debe ser un número")
    .min(0, "El peso no puede ser negativo")
    .max(1000, "El peso es demasiado alto")
    .nullable(),
  reps: z
    .number("Las repeticiones deben ser un número")
    .int("Las repeticiones deben ser un entero")
    .min(0, "Las repeticiones no pueden ser negativas")
    .max(1000, "Las repeticiones son demasiadas")
    .nullable(),
  completed: z.boolean("El estado de la serie debe ser verdadero o falso"),
  // Reps in reserve (32b): 0..3, 3 = "3+"; omitted = null.
  rir: z
    .number("El RIR debe ser un número")
    .int("El RIR debe ser un entero")
    .min(0, "El RIR no puede ser negativo")
    .max(3, "El RIR va de 0 a 3")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  // When the ✓ happened on the client (43); omitted = server time.
  completedAt: clientTime.optional(),
});

const checklist = z
  .array(z.number().int().min(0).max(50), "El checklist debe ser una lista")
  .max(50);

// Fixed exercise notes (31c): trimmed, at most 500 characters, "" -> null.
export const NOTES_MAX = 500;
const fixedNotes = z
  .string("Las notas deben ser texto")
  .trim()
  .max(NOTES_MAX, `Las notas no pueden superar ${NOTES_MAX} caracteres`)
  .nullable()
  .transform((v) => (v === "" ? null : v));

// Readiness check (33b): 1..5 each; pain 1 = none, 5 = worst.
const scale = (label: string) =>
  z
    .number(`${label} debe ser un número`)
    .int(`${label} debe ser un entero`)
    .min(1, `${label} va de 1 a 5`)
    .max(5, `${label} va de 1 a 5`);
const readinessInput = z.object(
  { sleep: scale("El sueño"), energy: scale("La energía"), pain: scale("El dolor") },
  "El estado necesita sueño, energía y dolor"
);

// Post-session walk (37): each field optional, null clears it.
const walkValue = (field: WalkField) =>
  z
    .number(`${WALK_FIELDS[field].label} debe ser un número`)
    .superRefine((v, ctx) => {
      const message = walkValueError(field, v);
      if (message) ctx.addIssue({ code: "custom", message });
    })
    .nullable()
    .optional();
const walkInput = z.object(
  {
    inclinePct: walkValue("inclinePct"),
    speedKmh: walkValue("speedKmh"),
    distanceKm: walkValue("distanceKm"),
    durationMin: walkValue("durationMin"),
  },
  "La caminata debe ser un objeto"
);

// `sets` replaces the whole set list of that exercise; setNumber is the position + 1.
export const sessionUpdateInput = z
  .object({
    warmupChecked: checklist.optional(),
    cooldownChecked: checklist.optional(),
    cardioDone: z.boolean("El cardio debe ser verdadero o falso").optional(),
    walk: walkInput.optional(),
    exercises: z
      .array(
        z.object({
          id: z.number().int(),
          sets: z
            .array(setInput)
            .min(1, "Cada ejercicio necesita al menos una serie")
            .max(30, "Máximo 30 series por ejercicio"),
        })
      )
      .max(40)
      .optional(),
    addExercise: z.object({ exerciseId: z.number().int() }).optional(),
    exerciseNotes: z
      .array(z.object({ exerciseId: z.number().int(), notes: fixedNotes }))
      .max(40)
      .optional(),
    removeExercise: z.object({ id: z.number().int() }).optional(),
    // Busy machine (34a): replace the slot `id` with exercise `exerciseId`.
    replaceExercise: z
      .object({ id: z.number().int(), exerciseId: z.number().int() }, "Sustitución inválida")
      .optional(),
    readiness: readinessInput.nullable().optional(),
    // Manual return mode (33b): only session 1 can be started by hand.
    returnSession: z.literal(1, "El retorno manual empieza en 1").nullable().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: "No hay cambios que guardar",
  });

// `notify: false` (43): the client rings the end itself, so no Web Push.
const notify = z.boolean("notify debe ser verdadero o falso").optional();

// Rest timer (31b) operations.
export const restTimerInput = z.discriminatedUnion(
  "op",
  [
    z.object({
      op: z.literal("done"),
      notify,
      sessionExerciseId: z.number("Ejercicio inválido").int("Ejercicio inválido"),
      setNumber: z
        .number("Serie inválida")
        .int("Serie inválida")
        .min(1, "Serie inválida")
        .max(30, "Serie inválida"),
    }),
    z.object({
      op: z.literal("adjust"),
      notify,
      deltaSec: z.union([z.literal(30), z.literal(-30)], "El ajuste debe ser de 30 o -30 s"),
    }),
    z.object({ op: z.literal("skip"), notify }),
  ],
  "Operación de descanso inválida"
);

export const bodyWeightInput = z.object({
  date: dateKey.optional(),
  kg: z
    .number("El peso debe ser un número")
    .min(20, "El peso debe ser de al menos 20 kg")
    .max(300, "El peso no puede superar 300 kg"),
});

export const bodyWeightQuery = z.object({
  from: dateKey.optional(),
  to: dateKey.optional(),
  limit: z.coerce.number("limit debe ser un número").int().min(1, "limit debe ser al menos 1").max(500, "limit no puede superar 500").optional(),
});

const kg = (label: string) =>
  z.number(`${label} debe ser un número`).min(20).max(300);

export const goalUpdateInput = z
  .object({
    startKg: kg("El peso inicial"),
    goalLowKg: kg("La meta baja"),
    goalHighKg: kg("La meta alta"),
    targetRateKgPerWeek: z
      .number("El ritmo debe ser un número")
      .min(0.05, "El ritmo debe ser mayor a 0")
      .max(2, "El ritmo no puede superar 2 kg por semana"),
    phase: z.enum(["CUT", "BULK"], "Fase inválida"),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: "No hay cambios que guardar",
  });

export const historyQuery = z.object({
  limit: z.coerce.number("limit debe ser un número").int().min(1, "limit debe ser al menos 1").max(50, "limit no puede superar 50").optional(),
  cursor: z.coerce.number("cursor inválido").int().positive("cursor inválido").optional(),
});

export const v1RangeQuery = z
  .object({ from: dateKey.optional(), to: dateKey.optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "from no puede ser posterior a to",
  });

export const v1WeekQuery = z.object({ week: dateKey.optional() });

export const v1ProgressionQuery = z.object({
  exercise: z.string("Falta el parámetro exercise").min(1, "Falta el parámetro exercise"),
  limit: z.coerce.number("limit debe ser un número").int().min(1, "limit debe ser al menos 1").max(200, "limit no puede superar 200").optional(),
});

// FitnessSettings (31a): rest in whole seconds, load steps in 0.25 kg steps.
const restSec = z
  .number("El descanso debe ser un número")
  .int("El descanso debe ser un número entero de segundos")
  .min(0, "El descanso no puede ser negativo")
  .max(900, "El descanso no puede superar 900 s");
const loadStepKg = z
  .number("El escalón debe ser un número")
  .min(0.25, "El escalón debe ser de al menos 0.25 kg")
  .max(50, "El escalón no puede superar 50 kg")
  .refine((kg) => Number.isInteger(kg * 4), "El escalón debe ser múltiplo de 0.25 kg");

export const fitnessSettingsFields = {
  restCompoundMainSec: restSec,
  restCompoundSecondarySec: restSec,
  restIsolationSec: restSec,
  restSmallSec: restSec,
  loadStepBarbellKg: loadStepKg,
  loadStepDumbbellKg: loadStepKg,
  loadStepMachineKg: loadStepKg,
  loadStepCableKg: loadStepKg,
  returnAfterDays: z
    .number("Los días deben ser un número")
    .int("Los días deben ser un número entero")
    .min(1, "Al menos 1 día")
    .max(90, "Máximo 90 días"),
  // Plate calculator (34b).
  barWeightKg: z
    .number("La barra debe ser un número")
    .min(1, "La barra debe pesar al menos 1 kg")
    .max(50, "La barra no puede superar 50 kg")
    .refine((kg) => Number.isInteger(kg * 4), "La barra debe ser múltiplo de 0.25 kg"),
  plateSizesKg: z
    .array(
      z
        .number("Cada disco debe ser un número")
        .min(0.25, "Cada disco va de 0.25 a 50 kg")
        .max(50, "Cada disco va de 0.25 a 50 kg")
        .refine((kg) => Number.isInteger(kg * 4), "Cada disco debe ser múltiplo de 0.25 kg"),
      "Los discos deben ser una lista"
    )
    .min(1, "Escribe al menos un disco")
    .max(10, "Máximo 10 tamaños de disco")
    .refine((list) => new Set(list).size === list.length, "Hay discos repetidos"),
  sessionWarnMin: z
    .number("El aviso debe ser un número")
    .int("El aviso debe ser un número entero de minutos")
    .min(20, "El aviso va de 20 a 240 min")
    .max(240, "El aviso va de 20 a 240 min"),
};

export const fitnessSettingsInput = z
  .object(fitnessSettingsFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "No hay cambios");

// Finish body (33b): elbow pain 0..10 when the session has PROTECTED exercises.
export const finishSessionInput = z.object({
  elbowPain: z
    .number("El dolor de codo debe ser un número")
    .int("El dolor de codo debe ser un entero")
    .min(0, "El dolor de codo va de 0 a 10")
    .max(10, "El dolor de codo va de 0 a 10")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  // When the session ended on the client (43); omitted = server time.
  finishedAt: clientTime.optional(),
});

// Mark or unmark one gym checklist item by id (47b).
const CHECKLIST_ITEM_ERROR = "El ítem debe ser un texto";
export const checklistItemInput = z.strictObject(
  {
    list: z.enum(["entrada", "salida"], "La lista debe ser entrada o salida"),
    itemId: z
      .string(CHECKLIST_ITEM_ERROR)
      .min(1, CHECKLIST_ITEM_ERROR)
      .max(100, CHECKLIST_ITEM_ERROR),
    checked: z.boolean("Marcado debe ser verdadero o falso"),
  },
  "Campo desconocido"
);
