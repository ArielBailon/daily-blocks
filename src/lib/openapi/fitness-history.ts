import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { historyQuery } from "@/lib/validation/fitness";
import { date, json, operation } from "./common";
import {
  goal,
  landmarks,
  muscleKey,
  slug,
  suggestionStatus,
  walk,
  weightEntry,
  weightKg,
} from "./fitness-v1";

const tag = "Fitness: historial y progreso";

// Unlike the v1 API, it carries the `id` needed to cancel the week.
const deloadWithId = z
  .union([
    z.object({ kind: z.literal("none") }),
    z.object({
      kind: z.literal("suggest"),
      reasons: z.array(z.string()),
      startDate: date("Lunes de la semana sugerida."),
    }),
    z.object({
      kind: z.enum(["scheduled", "running"]),
      id: z.number().meta({ description: "Sirve para cancelarla." }),
      startDate: date("Lunes de la semana."),
      endDate: date("Domingo de la semana."),
    }),
  ])
  .meta({ id: "DeloadState", description: "Semana de descarga (lunes a domingo)." });

export const dashboardResponse = z
  .object({
    todayKey: date("Hoy, según el servidor."),
    todayWeekday: z.number().meta({ description: "1 es lunes y 7 domingo." }),
    goal,
    weights: z.array(weightEntry).meta({ description: "Pesos recientes, en orden cronológico." }),
    stats: z.object({
      streak: z.number().meta({ description: "Racha, en días de entreno." }),
      thisWeek: z.number(),
      total: z.number(),
    }),
    active: z.object({ id: z.number(), name: z.string() }).nullable().meta({
      description: "La sesión en curso.",
    }),
    days: z.array(
      z.object({
        key: z.string(),
        label: z.string(),
        subtitle: z.string(),
        dayOfWeek: z.number(),
      }),
    ),
    topPRs: z
      .array(
        z.object({
          exerciseId: z.number(),
          name: z.string(),
          slug,
          weightKg,
          reps: z.number(),
          date: date("Fecha del récord."),
        }),
      )
      .meta({ description: "Mejores marcas por 1RM estimado." }),
    deload: deloadWithId,
  })
  .meta({ id: "FitnessDashboard" });

export const historyResponse = z
  .object({
    sessions: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        date: date("Fecha de la sesión."),
        durationMin: z.number().nullable(),
        totalSets: z.number(),
        exercises: z.array(
          z.object({
            name: z.string(),
            isPR: z.boolean(),
            bestWeight: z.number().nullable(),
            bestReps: z.number().nullable(),
            sets: z.array(z.object({ weightKg, reps: z.number() })),
          }),
        ),
      }),
    ),
    nextCursor: z.number().nullable().meta({ description: "`null` en la última página." }),
  })
  .meta({ id: "FitnessHistoryPage" });

const tonnageKg = z.number().meta({ description: "Kg por reps, sumados." });

export const sessionSummaryResponse = z
  .object({
    id: z.number(),
    name: z.string(),
    date: date("Fecha de la sesión."),
    durationMin: z.number().nullable(),
    walk: walk.nullable().meta({ description: "`null` si la caminata no se marcó." }),
    sets: z.number(),
    reps: z.number(),
    prs: z.array(z.object({ name: z.string(), best: z.string().meta({ example: "100×12" }) })),
    tonnage: z
      .union([
        z.object({ kg: tonnageKg, previous: z.null() }),
        z.object({
          kg: tonnageKg,
          previous: z.number(),
          diffKg: z.number(),
          diffPct: z.number().nullable(),
        }),
      ])
      .meta({
        description:
          "Comparado con la sesión anterior del mismo día de rutina; sin ella, `previous` es `null`.",
      }),
    rest: z.object({ avgSec: z.number(), targetSec: z.number() }).nullable().meta({
      description: "`null` sin descansos medidos.",
    }),
    next: z.array(
      z.object({
        name: z.string(),
        status: suggestionStatus,
        sets: z.string().meta({ example: "102.5×10 · 10 · 10" }),
        reason: z.string(),
      }),
    ),
  })
  .meta({ id: "SessionSummary" });

const volume = z.record(muscleKey, z.number()).meta({
  description: "Series por grupo: la directa cuenta 1 y la indirecta 0.5.",
});

export const progressResponse = z
  .object({
    week: date("Lunes de la semana mostrada."),
    currentWeek: date("Lunes de la semana actual."),
    isCurrent: z.boolean(),
    previousWeek: date("Lunes de la semana anterior."),
    nextWeek: date("Lunes de la semana siguiente.").nullable().meta({
      description: "`null` en la semana actual.",
    }),
    muscles: z.array(z.object({ key: muscleKey, label: z.string(), ...landmarks })),
    done: volume,
    planned: volume,
    exercises: z
      .array(
        z.object({
          exerciseId: z.number(),
          slug,
          name: z.string(),
          sessions: z.array(
            z.object({
              sessionId: z.number(),
              date: date("Fecha de la sesión."),
              bestWeight: z.number(),
              bestReps: z.number(),
              e1rm: z.number(),
              maxWeight: z.number(),
            }),
          ),
          pr: z.object({ weightKg, reps: z.number(), date: date("Fecha del récord.") }),
        }),
      )
      .meta({ description: "Más sesiones primero, luego por nombre." }),
  })
  .meta({ id: "FitnessProgress" });

export const historyPaths: ZodOpenApiPathsObject = {
  "/api/fitness/dashboard": {
    get: operation({
      tag,
      access: "session",
      summary: "Resumen de Fitness",
      description: "Lo que muestra la pantalla Fitness: meta, pesos, racha, récords y descarga.",
      responses: { "200": json("OK", dashboardResponse), "500": "Error inesperado" },
    }),
  },
  "/api/fitness/sessions": {
    get: operation({
      tag,
      access: "session",
      summary: "Historial de sesiones",
      description: "Sesiones terminadas, de la más nueva a la más vieja, por páginas.",
      requestParams: {
        query: z.object({
          limit: historyQuery.shape.limit.meta({ description: "Por defecto, 10." }),
          cursor: historyQuery.shape.cursor.meta({
            description: "El `nextCursor` de la página anterior.",
          }),
        }),
      },
      responses: {
        "200": json("OK", historyResponse),
        "400": "`limit` o `cursor` inválidos",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/sessions/{id}/summary": {
    get: operation({
      tag,
      access: "session",
      summary: "Resumen de una sesión",
      description: "Solo de sesiones terminadas.",
      requestParams: {
        path: z.object({ id: z.int().positive().meta({ description: "Id de la sesión." }) }),
      },
      responses: {
        "200": json("OK", sessionSummaryResponse),
        "404": "Sesión no encontrada o descartada",
        "409": "La sesión sigue en curso",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/progress": {
    get: operation({
      tag,
      access: "session",
      summary: "Progreso",
      description: "Volumen semanal por músculo y progreso de cada ejercicio.",
      requestParams: {
        query: z.object({
          semana: date(
            "Cualquier día de la semana pedida. Si falta, no es válida o es futura, usa la semana actual.",
          ).optional(),
        }),
      },
      responses: { "200": json("OK", progressResponse), "500": "Error inesperado" },
    }),
  },
};
