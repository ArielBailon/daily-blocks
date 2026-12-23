import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { bodyWeightInput, bodyWeightQuery, goalUpdateInput } from "@/lib/validation/fitness";
import { date, json, jsonBody, operation } from "./common";
import { goal, weightEntry } from "./fitness-v1";

const tag = "Fitness: peso, meta y descarga";

export const weightsResponse = z.object({ entries: z.array(weightEntry) });
export const deloadResponse = z.object({
  id: z.number(),
  startDate: date("Lunes de la descarga."),
});

const { from, to, limit } = bodyWeightQuery.shape;

export const bodyPaths: ZodOpenApiPathsObject = {
  "/api/fitness/bodyweight": {
    get: operation({
      tag,
      access: "session",
      summary: "Pesos registrados",
      description: "En orden cronológico.",
      requestParams: {
        query: z.object({
          from: from.meta({ description: "Desde esta fecha, incluida.", format: "date" }),
          to: to.meta({ description: "Hasta esta fecha, incluida.", format: "date" }),
          limit: limit.meta({ description: "Máximo de registros; se quedan los más recientes. Por defecto, 60." }),
        }),
      },
      responses: {
        "200": json("OK", weightsResponse),
        "400": "Fecha o `limit` inválidos",
        "500": "Error inesperado",
      },
    }),
    put: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Registrar el peso",
      description:
        "Registra el peso de un día y, si ya había uno, lo sobrescribe. Sin `date` usa hoy; no acepta fechas futuras.",
      requestBody: jsonBody(
        bodyWeightInput.extend({
          date: bodyWeightInput.shape.date.meta({ description: "Por defecto, hoy.", format: "date" }),
        }),
        { kg: 74.4 },
      ),
      responses: {
        "200": json("OK", weightEntry),
        "400": "Peso o fecha inválidos",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/goal": {
    get: operation({
      tag,
      access: "session",
      summary: "Meta de peso",
      responses: { "200": json("OK", goal), "500": "Error inesperado" },
    }),
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Cambiar la meta",
      description: "Manda al menos un campo. La meta baja no puede ser mayor que la alta.",
      requestBody: jsonBody(goalUpdateInput, { targetRateKgPerWeek: 0.5 }),
      responses: {
        "200": json("La meta completa", goal),
        "400": "Cuerpo inválido, sin cambios o metas invertidas",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/deload": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Programar una descarga",
      description: "Para la semana que viene, sin cuerpo: el servidor elige el lunes.",
      responses: {
        "200": json("Ya estaba programada para ese lunes", deloadResponse),
        "201": json("Descarga creada", deloadResponse),
        "409": "Ya hay una descarga programada o en curso en otra semana",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/fitness/deload/{id}": {
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Cancelar una descarga",
      description: "Programada o en curso.",
      requestParams: {
        path: z.object({ id: z.int().positive().meta({ description: "Id de la descarga." }) }),
      },
      responses: {
        "200": json("OK", z.object({ ok: z.literal(true) })),
        "404": "Descarga no encontrada",
        "409": "Esa descarga ya terminó",
        "500": "Error inesperado",
      },
    }),
  },
};
