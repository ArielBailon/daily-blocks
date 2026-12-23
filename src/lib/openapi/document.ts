import { z } from "zod";
import { createDocument, type ZodOpenApiObject, type ZodOpenApiOperationObject } from "zod-openapi";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { v1ProgressionQuery, v1RangeQuery, v1WeekQuery } from "@/lib/validation/fitness";
import {
  bodyWeightResponse,
  progressionResponse,
  progressionStatusResponse,
  routineResponse,
  sessionsResponse,
  summaryResponse,
  volumeResponse,
} from "./fitness-v1";

const errorBody = z
  .object({ error: z.string().meta({ description: "Mensaje en español." }) })
  .meta({ id: "Error" });
const unauthorizedBody = z
  .object({ error: z.literal("No autorizado"), code: z.literal("UNAUTHORIZED") })
  .meta({ id: "Unauthorized" });

const json = (description: string, schema: z.ZodType) => ({
  description,
  content: { "application/json": { schema } },
});

const BAD_REQUEST = { "400": json("Parámetros inválidos", errorBody) };

function fitnessGet(
  summary: string,
  response: z.ZodType,
  extra: Pick<ZodOpenApiOperationObject, "description" | "requestParams"> & {
    errors?: ZodOpenApiOperationObject["responses"];
  } = {},
): { get: ZodOpenApiOperationObject } {
  const { errors, ...operation } = extra;
  return {
    get: {
      tags: ["Fitness (lectura)"],
      summary,
      ...operation,
      responses: {
        "200": json("OK", response),
        ...errors,
        "401": json("Sin sesión ni token válido", unauthorizedBody),
        "500": json("Error inesperado", errorBody),
      },
    },
  };
}

// The validation schemas check dates with refine(), which JSON Schema cannot
// express, so the format and the defaults are described here.
const dateParam = (schema: z.ZodType, description: string) =>
  schema.meta({ description, format: "date" });

const rangeParams = (defaultDays: number) =>
  z.object({
    from: dateParam(
      v1RangeQuery.shape.from,
      `Por defecto, ${defaultDays} días antes de \`to\`. No puede ser posterior a \`to\`.`,
    ),
    to: dateParam(v1RangeQuery.shape.to, "Por defecto, hoy. El rango no puede superar 366 días."),
  });

const definition: ZodOpenApiObject = {
  openapi: "3.1.0",
  info: {
    title: "API de Kairos",
    version: "1",
    description: [
      "Fechas de calendario en `YYYY-MM-DD` (America/Guayaquil), instantes en ISO 8601 UTC y pesos en kg.",
      "La semana va de lunes a domingo. Los valores sin datos son `null`.",
      "",
      "Por ahora solo cubre la API de lectura de Fitness. El resto está en `docs/mobile-api.md`.",
    ].join("\n"),
  },
  servers: [{ url: "/" }],
  security: [{ session: [] }, { bearer: [] }],
  components: {
    securitySchemes: {
      session: {
        type: "apiKey",
        in: "cookie",
        name: SESSION_COOKIE,
        description: "Sesión del navegador, creada en `/login`. Se envía sola desde esta página.",
      },
      bearer: {
        type: "http",
        scheme: "bearer",
        description: "Token de sesión (`client: \"native\"`) o `API_READ_TOKEN`.",
      },
    },
  },
  paths: {
    "/api/v1/fitness/summary": fitnessGet("Resumen", summaryResponse, {
      description: "Estado actual del peso y del entrenamiento.",
    }),
    "/api/v1/fitness/sessions": fitnessGet("Sesiones", sessionsResponse, {
      description:
        "Sesiones terminadas con sus ejercicios y series completadas, en orden cronológico.",
      requestParams: { query: rangeParams(30) },
      errors: BAD_REQUEST,
    }),
    "/api/v1/fitness/bodyweight": fitnessGet("Peso corporal", bodyWeightResponse, {
      requestParams: { query: rangeParams(90) },
      errors: BAD_REQUEST,
    }),
    "/api/v1/fitness/volume": fitnessGet("Volumen semanal", volumeResponse, {
      requestParams: {
        query: z.object({
          week: dateParam(
            v1WeekQuery.shape.week,
            "Cualquier fecha; se normaliza al lunes de su semana. Por defecto, la semana actual.",
          ),
        }),
      },
      errors: BAD_REQUEST,
    }),
    "/api/v1/fitness/progression": fitnessGet("Progresión de un ejercicio", progressionResponse, {
      requestParams: {
        query: z.object({
          exercise: v1ProgressionQuery.shape.exercise.meta({
            description: "Slug del ejercicio (se obtiene de `routine` o `sessions`).",
            example: "press-inclinado-barra",
          }),
          limit: v1ProgressionQuery.shape.limit.meta({
            description: "Últimas N sesiones. Por defecto, 20.",
          }),
        }),
      },
      errors: { ...BAD_REQUEST, "404": json("Ejercicio no encontrado", errorBody) },
    }),
    "/api/v1/fitness/routine": fitnessGet("Rutina", routineResponse, {
      description: "Rutina vigente con sus puntos de referencia de volumen.",
    }),
    "/api/v1/fitness/progression-status": fitnessGet(
      "Estado de progresión",
      progressionStatusResponse,
      {
        description:
          "Qué sugeriría el motor de doble progresión para la próxima sesión de cada ejercicio, y el estado de la semana de descarga.",
      },
    ),
  },
};

export const openApiDocument = createDocument(definition, {
  // Zod closes response objects, but the API may add fields at any time.
  override: ({ jsonSchema }) => {
    if (jsonSchema.additionalProperties === false) delete jsonSchema.additionalProperties;
  },
});
