import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { BLOCK_TAGS } from "@/lib/block-tags";
import { blockUpdateInput, generateDayInput } from "@/lib/validation/day";
import { MAX_RANGE_DAYS } from "@/lib/validation/day-range";
import { date, errorBody, instant, json, jsonBody, operation } from "./common";
import { focusSession, focusStatus } from "./focus";

const tag = "Días";

const time = z.string().meta({ description: "`HH:MM` de 24 h, `:00` o `:30`.", example: "06:30" });
const blockTag = z.enum(BLOCK_TAGS).nullable();

export const blockResponse = z
  .object({
    id: z.number(),
    startTime: time,
    activity: z.string(),
    completed: z.boolean(),
    tag: blockTag,
  })
  .meta({ id: "Block" });

export const dayResponse = z
  .object({
    date: date("El día pedido."),
    today: date("Hoy, según el servidor."),
    isToday: z.boolean().meta({ description: "Solo se marcan bloques si es `true`." }),
    generated: z.boolean().meta({ description: "`false` si el día no tiene plan." }),
    closed: z.boolean(),
    startTime: time,
    endTime: time,
    blocks: z.array(blockResponse).meta({ description: "En orden de `startTime`." }),
    focusSession: focusSession.nullable().meta({
      description: "La sesión de foco activa. Es global, no solo de este día.",
    }),
  })
  .meta({ id: "Day" });

export const generateResponse = z
  .object({ startTime: time, endTime: time, blocks: z.array(blockResponse) })
  .meta({ id: "GeneratedDay" });

export const daysResponse = z
  .object({
    days: z
      .array(
        z.object({
          date: date("Fecha del plan."),
          blocks: z.array(
            z.object({
              startTime: time,
              activity: z.string(),
              completed: z.boolean(),
              tag: blockTag,
            }),
          ),
          miscTasks: z.array(z.string()),
          focusSessions: z.array(
            z.object({
              id: z.number(),
              preset: z.string(),
              status: focusStatus,
              blockCount: z.number(),
              workMinutes: z.number(),
              breakMinutes: z.number(),
              startedAt: instant("Inicio, en UTC."),
              endedAt: instant("Fin, en UTC.").nullable(),
              breakSkipped: z.boolean(),
              actualWorkSeconds: z.number(),
            }),
          ),
        }),
      )
      .meta({ description: "Solo los días con plan, del más viejo al más nuevo." }),
  })
  .meta({ id: "Days" });

const needsConfirmation = z
  .object({ error: z.string(), needsConfirmation: z.literal(true), count: z.number() })
  .meta({ description: "Reenvía con `confirmRemoval: true` para borrar esos bloques." });

const editableDate = date("Hoy o un día futuro, `YYYY-MM-DD`.");
const CLOSED = "El día ya está cerrado y no se puede editar";

export const dayPaths: ZodOpenApiPathsObject = {
  "/api/days": {
    get: operation({
      tag,
      access: "read",
      summary: "Días en un rango",
      description: "Los días con plan de cualquier rango, pasados o no. Lo usa el Historial de la app Android.",
      requestParams: {
        query: z.object({
          from: date("Obligatorio, una sola vez. No puede ser posterior a `to`."),
          to: date(`Obligatorio, una sola vez. El rango no puede superar ${MAX_RANGE_DAYS} días.`),
        }),
      },
      responses: {
        "200": json("OK", daysResponse),
        "400": "Falta una fecha, está repetida o el rango no es válido",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/days/{date}": {
    get: operation({
      tag,
      access: "session",
      summary: "Un día",
      description:
        "El día de la pantalla Hoy. Antes de leer, el servidor cierra los días pasados y una sesión de foco vencida.",
      requestParams: {
        path: z.object({
          date: z.string().meta({
            description: "`today` (recomendado) o una fecha `YYYY-MM-DD` igual o posterior a hoy.",
            example: "today",
          }),
        }),
      },
      responses: {
        "200": json("OK", dayResponse),
        "400": "Fecha inválida o día pasado",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/days/{date}/generate": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Generar el día",
      description:
        "Genera o regenera el día desde una plantilla. La hora de inicio debe ser menor que la de fin. Sin `presetId` usa la plantilla predeterminada.",
      requestParams: { path: z.object({ date: editableDate }) },
      requestBody: jsonBody(generateDayInput, { startTime: "06:30", endTime: "23:30" }),
      responses: {
        "200": json("OK", generateResponse),
        "400": "Fecha, horas o cuerpo inválidos",
        "404": "La plantilla elegida ya no existe",
        "409": json(
          `${CLOSED}, o hay bloques con contenido fuera del nuevo rango`,
          z.union([needsConfirmation, errorBody]),
        ),
        "500": "Error inesperado",
      },
    }),
  },
  "/api/days/{date}/blocks": {
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Vaciar el día",
      description: "Borra todos los bloques del día.",
      requestParams: { path: z.object({ date: editableDate }) },
      responses: {
        "204": { description: "Día vacío, sin cuerpo" },
        "400": "Fecha inválida o día pasado",
        "409": CLOSED,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/days/{date}/blocks/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Editar un bloque",
      description:
        "Manda al menos un campo. `completed` solo se acepta en bloques de hoy.",
      requestParams: {
        path: z.object({ date: editableDate, id: z.int().meta({ description: "Id del bloque." }) }),
      },
      requestBody: jsonBody(blockUpdateInput, { activity: "Leer", tag: "DEEP" }),
      responses: {
        "200": json("OK", blockResponse),
        "400": "Fecha o cuerpo inválidos, sin cambios, o `completed` en un día futuro",
        "404": "Bloque no encontrado",
        "409": CLOSED,
        "500": "Error inesperado",
      },
    }),
  },
};
