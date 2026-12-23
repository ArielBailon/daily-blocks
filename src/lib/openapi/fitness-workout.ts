import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import {
  checklistItemInput,
  createSessionInput,
  finishSessionInput,
  restTimerInput,
  sessionUpdateInput,
} from "@/lib/validation/fitness";
import { date, instant, json, jsonBody, operation } from "./common";
import { muscleKey, readiness, slug, suggestionStatus, walk, weightKg } from "./fitness-v1";

const tag = "Fitness: entreno";

const restTimer = z
  .object({
    endsAt: instant("Fin del descanso, en UTC."),
    version: z.number(),
  })
  .nullable()
  .meta({ description: "El descanso activo, o `null`." });

export const sessionResponse = z
  .object({
    id: z.number(),
    name: z.string(),
    date: date("Fecha de la sesión."),
    status: z.enum(["IN_PROGRESS", "COMPLETED", "DISCARDED"]),
    startedAt: instant("Inicio, en UTC."),
    finishedAt: instant("Fin, en UTC.").nullable(),
    durationMin: z.number().nullable(),
    routineDayKey: z.string().nullable().meta({
      description: "`null` si el día de rutina se borró.",
      example: "push",
    }),
    warmup: z.array(z.string()).meta({ description: "Títulos de la checklist de entrada." }),
    cooldown: z.array(z.string()).meta({ description: "Títulos de la checklist de salida." }),
    warmupChecked: z.array(z.number()).meta({ description: "Posiciones marcadas de `warmup`." }),
    cooldownChecked: z
      .array(z.number())
      .meta({ description: "Posiciones marcadas de `cooldown`." }),
    cardioDone: z.boolean().meta({ description: "La caminata post-sesión está hecha." }),
    walk: walk.meta({ description: "Caminata post-sesión; cada campo es `null` si falta." }),
    restTimer,
    returnSession: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().meta({
      description: "Número de sesión en modo retorno; `null` si no.",
    }),
    readiness: readiness.nullable(),
    deload: z.boolean().meta({ description: "La fecha cae en una semana de descarga." }),
    paceSecPerSet: z.number().nullable().meta({
      description: "Segundos por serie en las últimas 10 sesiones.",
    }),
    sessionWarnMin: z.number(),
    plates: z.object({ barKg: z.number(), platesKg: z.array(z.number()) }),
    exercises: z.array(
      z.object({
        id: z.number().meta({
          description: "Id del slot en la sesión: el que usan el `PATCH` y el descanso.",
        }),
        exerciseId: z.number(),
        slug,
        name: z.string(),
        primaryMuscle: muscleKey.nullable(),
        order: z.number(),
        target: z.string().meta({ example: "3 × 8 · RIR 2" }),
        note: z.string().nullable(),
        restSec: z.number(),
        supersetGroup: z.string().nullable(),
        loadStep: z.number().nullable().meta({
          description: "Escalón en kg de los botones +/-; `null` si no hay.",
        }),
        fixedNotes: z.string().nullable(),
        isPR: z.boolean(),
        bestWeight: z.number().nullable(),
        bestReps: z.number().nullable(),
        previous: z
          .array(z.object({ setNumber: z.number(), weightKg, reps: z.number() }))
          .meta({ description: "Series de la última sesión con este ejercicio." }),
        protected: z.boolean().meta({
          description: "Al terminar se pregunta el dolor de codo (`elbowPain`).",
        }),
        replacedFrom: z.object({ id: z.number(), name: z.string() }).nullable().meta({
          description: "El ejercicio original si se sustituyó.",
        }),
        substitutes: z.array(z.number()).meta({
          description: "Ids de ejercicio candidatos, en orden.",
        }),
        barbell: z.boolean(),
        suggestion: z.object({
          status: suggestionStatus,
          sets: z.array(z.object({ weightKg: z.number().nullable(), reps: z.number() })),
          reason: z.string(),
          mode: z.enum(["DELOAD", "RETURN", "PROTECTED", "READINESS", "NORMAL"]),
          targetRir: z.number().nullable(),
        }),
        sets: z.array(
          z.object({
            setNumber: z.number(),
            weightKg: z.number().nullable(),
            reps: z.number().nullable(),
            completed: z.boolean(),
            rir: z.number().nullable().meta({ description: "De 0 a 3 (`3` es \"3+\")." }),
          }),
        ),
      }),
    ),
  })
  .meta({ id: "WorkoutSession" });

export const workoutResponse = z
  .object({
    active: sessionResponse.nullable(),
    todayWeekday: z.number().meta({ description: "1 es lunes y 7 domingo." }),
    catalog: z
      .array(z.object({ id: z.number(), name: z.string(), primaryMuscle: muscleKey.nullable() }))
      .meta({ description: "Ejercicios activos, para añadir o sustituir." }),
    days: z.array(
      z.object({
        key: z.string().meta({ example: "push" }),
        label: z.string(),
        subtitle: z.string(),
        dayOfWeek: z.number(),
        exercises: z.array(
          z.object({
            id: z.number().meta({ description: "Id de la fila de rutina, no del ejercicio." }),
            name: z.string(),
            sets: z.number(),
            reps: z.string().meta({ example: "12–15" }),
            rir: z.number(),
            note: z.string().nullable(),
          }),
        ),
      }),
    ),
  })
  .meta({ id: "WorkoutView" });

const checklistItems = z.array(
  z.object({
    id: z.string().meta({ example: "tijeras-brazos" }),
    title: z.string(),
    description: z.string(),
    checked: z.boolean(),
  }),
);

export const checklistResponse = z
  .object({
    sessionId: z.number(),
    routineDayKey: z.string().nullable(),
    entrada: checklistItems,
    salida: checklistItems,
  })
  .meta({ id: "GymChecklist" });

export const restResponse = z
  .object({
    restTimer,
    version: z.number().meta({
      description: "Sube en cada cambio: ignora una respuesta con una versión menor.",
    }),
    serverNow: instant("Hora del servidor."),
    push: z.boolean().meta({ description: "Si el servidor programó un aviso." }),
  })
  .meta({ id: "RestTimerResult" });

const idParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id de la sesión." }) }),
};
const NOT_FOUND = "Sesión no encontrada";
const CLOSED = "La sesión ya no está en curso";
const OFFLINE = "Las horas llevan zona (`Z` o `-05:00`); cómo las acota el servidor está en «Fitness: entreno offline» de `docs/mobile-api.md`.";

export const workoutPaths: ZodOpenApiPathsObject = {
  "/api/fitness/workout": {
    get: operation({
      tag,
      access: "session",
      summary: "Rutina y entreno activo",
      responses: { "200": json("OK", workoutResponse), "500": "Error inesperado" },
    }),
  },
  "/api/fitness/sessions": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Iniciar una sesión",
      description: "Solo puede haber una en curso.",
      requestBody: jsonBody(createSessionInput, { routineDayKey: "push" }),
      responses: {
        "201": json("Sesión creada", sessionResponse),
        "400": "Día de rutina inválido",
        "404": "Día de rutina no encontrado",
        "409": "Ya hay una sesión en curso",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}": {
    get: operation({
      tag,
      access: "session",
      summary: "Una sesión",
      description: "En cualquier estado.",
      requestParams: idParam,
      responses: {
        "200": json("OK", sessionResponse),
        "404": NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Guardar el entreno",
      description: [
        "Autoguardado de una sesión en curso. Manda al menos un campo; si algo es inválido, no se guarda nada.",
        "",
        "- `exercises[].sets` **reemplaza todas las series** de ese slot; `setNumber` es la posición + 1.",
        "- `exerciseNotes` cambia las notas fijas del ejercicio, no solo las de esta sesión.",
        "- `walk`: `null` borra un campo. `inclinePct` 0-30 en pasos de 0.5, `speedKmh` 0.5-20 en pasos de 0.1, `distanceKm` 0-50 en pasos de 0.01, `durationMin` 1-180 entero.",
        "- `removeExercise` borra el slot con sus series.",
        "- `replaceExercise` se puede repetir sin riesgo: si el slot ya tiene ese ejercicio, responde bien y no toca sus series.",
        `- ${OFFLINE}`,
      ].join("\n"),
      requestParams: idParam,
      requestBody: jsonBody(sessionUpdateInput, { cardioDone: true }),
      responses: {
        "200": json(
          "`{ ok: true }`, o la sesión completa si el cuerpo trae `addExercise`, `replaceExercise`, `readiness` o `returnSession`",
          z.union([z.object({ ok: z.literal(true) }), sessionResponse]),
        ),
        "400": "Cuerpo inválido, sin cambios, o el ejercicio no es de esta sesión",
        "404": NOT_FOUND,
        "409": `${CLOSED}, o el ejercicio a sustituir ya tiene series hechas`,
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Borrar una sesión",
      description: "La borra en cualquier estado, con todas sus series. No se puede deshacer.",
      requestParams: idParam,
      responses: {
        "204": { description: "Sesión borrada, sin cuerpo" },
        "404": NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}/checklist": {
    get: operation({
      tag,
      access: "session",
      summary: "Checklist de la sesión",
      description: "Entrada y Salida de su tipo de sesión, con lo marcado, en cualquier estado.",
      requestParams: idParam,
      responses: {
        "200": json("OK", checklistResponse),
        "404": NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
    put: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Marcar un ítem",
      description: "Marca o desmarca un solo ítem por su id. Repetirlo deja lo mismo.",
      requestParams: idParam,
      requestBody: jsonBody(checklistItemInput, {
        list: "entrada",
        itemId: "tijeras-brazos",
        checked: true,
      }),
      responses: {
        "200": json("La checklist completa", checklistResponse),
        "400": "Cuerpo inválido o el ítem no es de esa lista",
        "404": NOT_FOUND,
        "409": CLOSED,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}/finish": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Terminar la sesión",
      description: `Calcula récords y duración. Necesita al menos una serie completada con repeticiones. El cuerpo es opcional. Repetirlo sobre una sesión terminada responde lo mismo sin cambiar nada. ${OFFLINE}`,
      requestParams: idParam,
      requestBody: jsonBody(finishSessionInput, { elbowPain: 0 }, false),
      responses: {
        "200": json("La sesión terminada", sessionResponse),
        "400": "Cuerpo inválido o ninguna serie completada",
        "404": NOT_FOUND,
        "409": "La sesión se descartó",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}/discard": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Descartar la sesión",
      description: "Sin cuerpo. La sesión en curso queda descartada y sale del historial.",
      requestParams: idParam,
      responses: {
        "200": json("La sesión descartada", sessionResponse),
        "404": NOT_FOUND,
        "409": CLOSED,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}/rest-timer": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Descanso entre series",
      description:
        "`done` guarda el descanso real y empieza el siguiente, `adjust` lo mueve 30 s y `skip` lo termina. Puede programar una **notificación real**, salvo con `notify: false`.",
      requestParams: idParam,
      requestBody: jsonBody(restTimerInput, { op: "skip", notify: false }),
      responses: {
        "200": json("OK", restResponse),
        "400": "Operación inválida o el ejercicio no es de esta sesión",
        "404": NOT_FOUND,
        "409": CLOSED,
        "500": "Error inesperado",
      },
    }),
  },
};
