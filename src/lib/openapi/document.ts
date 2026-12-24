import { z } from "zod";
import { createDocument, type ZodOpenApiObject, type ZodOpenApiOperationObject } from "zod-openapi";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { v1ProgressionQuery, v1RangeQuery, v1WeekQuery } from "@/lib/validation/fitness";
import { authPaths } from "./auth";
import { json, operation } from "./common";
import { dayPaths } from "./days";
import {
  bodyWeightResponse,
  progressionResponse,
  progressionStatusResponse,
  routineResponse,
  sessionsResponse,
  summaryResponse,
  volumeResponse,
} from "./fitness-v1";
import { bodyPaths } from "./fitness-body";
import { historyPaths } from "./fitness-history";
import { settingsPaths } from "./fitness-settings";
import { workoutPaths } from "./fitness-workout";
import { focusPaths } from "./focus";
import { libraryPaths } from "./library";
import { presetPaths } from "./presets";
import { pushPaths } from "./push";
import { appSettingsPaths } from "./settings";
import { usagePaths } from "./usage";

const BAD_REQUEST = { "400": "Parámetros inválidos" };

function fitnessGet(
  summary: string,
  response: z.ZodType,
  extra: Pick<ZodOpenApiOperationObject, "description" | "requestParams"> & {
    errors?: Partial<Record<"400" | "404", string>>;
  } = {},
): { get: ZodOpenApiOperationObject } {
  const { errors, ...rest } = extra;
  return {
    get: operation({
      tag: "Fitness (lectura)",
      access: "read",
      summary,
      ...rest,
      responses: { "200": json("OK", response), ...errors, "500": "Error inesperado" },
    }),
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
      "Los endpoints que empiezan con **Cambia datos reales** guardan lo que envíes, también desde esta página.",
      "",
      "Las reglas para la app Android (versión mínima, compatibilidad, modo offline) están en `docs/mobile-api.md`.",
    ].join("\n"),
  },
  servers: [{ url: "/" }],
  security: [{ session: [] }, { sessionToken: [] }],
  tags: [
    "Auth",
    "Días",
    "Plantillas",
    "Foco",
    "Biblioteca",
    "Fitness: entreno",
    "Fitness: historial y progreso",
    "Fitness: peso, meta y descarga",
    "Fitness: ajustes",
    "Ajustes",
    "Tiempo de uso",
    "Notificaciones push",
    "Fitness (lectura)",
  ].map((name) => ({ name })),
  components: {
    securitySchemes: {
      session: {
        type: "apiKey",
        in: "cookie",
        name: SESSION_COOKIE,
        description: "Sesión del navegador, creada en `/login`. Se envía sola desde esta página.",
      },
      sessionToken: {
        type: "http",
        scheme: "bearer",
        description: "Token de `POST /api/auth/login` con `client: \"native\"`.",
      },
      readToken: {
        type: "http",
        scheme: "bearer",
        description: "`API_READ_TOKEN`: solo lectura, en los endpoints que lo indican.",
      },
      usageToken: {
        type: "http",
        scheme: "bearer",
        description: "`USAGE_PC_TOKEN`: solo para que la PC suba su uso y sus reglas.",
      },
    },
  },
  paths: {
    ...authPaths,
    ...dayPaths,
    ...presetPaths,
    ...focusPaths,
    ...libraryPaths,
    ...workoutPaths,
    ...historyPaths,
    ...bodyPaths,
    ...settingsPaths,
    ...appSettingsPaths,
    ...usagePaths,
    ...pushPaths,
    // Its GET and POST belong to different groups.
    "/api/fitness/sessions": {
      ...historyPaths["/api/fitness/sessions"],
      ...workoutPaths["/api/fitness/sessions"],
    },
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
      errors: { ...BAD_REQUEST, "404": "Ejercicio no encontrado" },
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
  // Request schemas keep it: there it means extra fields are rejected.
  override: ({ jsonSchema, io }) => {
    if (io === "output" && jsonSchema.additionalProperties === false) {
      delete jsonSchema.additionalProperties;
    }
  },
});
