import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { focusActionInput, startFocusInput } from "@/lib/validation/focus";
import { instant, json, jsonBody, operation } from "./common";

const tag = "Foco";

export const focusStatus = z.enum(["WORKING", "PAUSED", "BREAK", "COMPLETED", "ABANDONED"]);

export const focusSession = z
  .object({
    id: z.number(),
    status: focusStatus,
    preset: z.string().meta({
      description: "`CLASSIC` (25/5), `DEEP_2` (50/10), `DEEP_3` (80/10) o `CUSTOM`.",
      example: "DEEP_2",
    }),
    blockIds: z.array(z.number()).meta({ description: "Bloques de hoy que cubre la sesión." }),
    workMinutes: z.number(),
    breakMinutes: z.number(),
    startedAt: instant("Inicio, en UTC."),
    workEndsAt: instant("Fin del trabajo, en UTC."),
    breakEndsAt: instant("Fin del descanso, en UTC."),
    pausedAt: instant("Inicio de la pausa, en UTC.").nullable(),
    breakSkipped: z.boolean(),
    actualWorkSeconds: z.number(),
    endedAt: instant("Fin de la sesión, en UTC.").nullable(),
    blocksMarked: z.boolean().meta({
      description: "`true` si al terminar el trabajo se marcaron los bloques.",
    }),
    serverNow: instant("Hora del servidor, para contar hacia atrás sin depender del reloj local."),
  })
  .meta({ id: "FocusSession" });

export const activeResponse = z.object({ session: focusSession.nullable() });
export const actionResponse = z.object({ session: focusSession });
export const startResponse = z.object({
  session: focusSession,
  coverage: z.object({
    requested: z.number(),
    covered: z.number(),
    trimmed: z.boolean().meta({
      description: "`true` si no había bloques suficientes después del elegido.",
    }),
  }),
});

export const focusPaths: ZodOpenApiPathsObject = {
  "/api/focus/active": {
    get: operation({
      tag,
      access: "session",
      summary: "Sesión activa",
      description: "`null` si no hay ninguna. Leer también cierra una sesión cuyo tiempo ya pasó.",
      responses: { "200": json("OK", activeResponse), "500": "Error inesperado" },
    }),
  },
  "/api/focus/sessions": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Empezar foco",
      description:
        "Empieza una sesión en un bloque de hoy. Los presets fijos no aceptan minutos; `CUSTOM` los exige.",
      requestBody: jsonBody(startFocusInput, { preset: "DEEP_2", blockId: 3130 }),
      responses: {
        "201": json("Sesión creada", startResponse),
        "400": "Cuerpo inválido o el bloque no es de hoy",
        "404": "Bloque no encontrado",
        "409": "Ya hay una sesión en curso, o el día está cerrado",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/focus/sessions/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Controlar la sesión",
      description: "Pausa, reanuda, termina, abandona o salta el descanso.",
      requestParams: {
        path: z.object({ id: z.int().positive().meta({ description: "Id de la sesión." }) }),
      },
      requestBody: jsonBody(focusActionInput, { action: "pause" }),
      responses: {
        "200": json("OK", actionResponse),
        "400": "Acción inválida",
        "404": "Sesión no encontrada",
        "409": "La acción no se puede aplicar en el estado actual",
        "500": "Error inesperado",
      },
    }),
  },
};
