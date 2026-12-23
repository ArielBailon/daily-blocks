import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { BLOCK_TAGS } from "@/lib/block-tags";
import { appearanceInput } from "@/lib/validation/appearance";
import { notificationSettingsInput } from "@/lib/validation/push";
import { fieldErrorBody, json, jsonBody, operation } from "./common";

const tag = "Ajustes";

const color = z.string().meta({ description: "`#rrggbb` en minúsculas.", example: "#38bdf8" });

export const appearanceResponse = z
  .object({ background: color, foreground: color, accent: color })
  .meta({ id: "Appearance" });

export const notificationSettingsResponse = z
  .object({
    blockLeadMin: z.number().meta({
      description: "Minutos de antelación del aviso de cada bloque; 0 es al empezar.",
    }),
    mutedTags: z.array(z.enum(BLOCK_TAGS)).meta({ description: "Etiquetas sin aviso." }),
    timeZone: z.string().meta({ description: "Zona IANA.", example: "America/Guayaquil" }),
  })
  .meta({ id: "NotificationSettings" });

export const appSettingsPaths: ZodOpenApiPathsObject = {
  "/api/appearance": {
    get: operation({
      tag,
      access: "session",
      summary: "Leer la paleta",
      description: "Si no hay una guardada, o no se puede leer, devuelve la de fábrica.",
      responses: { "200": json("OK", appearanceResponse) },
    }),
    put: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Cambiar la paleta",
      description:
        "Los tres colores son obligatorios y un campo desconocido es un error. Acepta mayúsculas y los guarda en minúsculas.",
      requestBody: jsonBody(appearanceInput, {
        background: "#0a0a0c",
        foreground: "#f8fafc",
        accent: "#38bdf8",
      }),
      responses: {
        "200": json("La paleta guardada", appearanceResponse),
        "400": json("Cuerpo o color inválidos", fieldErrorBody),
        "500": "Error inesperado",
      },
    }),
  },
  "/api/notifications/settings": {
    get: operation({
      tag,
      access: "session",
      summary: "Leer los ajustes de avisos",
      responses: { "200": json("OK", notificationSettingsResponse), "500": "Error inesperado" },
    }),
    put: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Cambiar los ajustes de avisos",
      description:
        "Manda al menos un campo; los demás no cambian. Un campo desconocido es un error, las etiquetas van sin repetir y la zona horaria es IANA. Guardar también reprograma los avisos de bloque pendientes de la web.",
      requestBody: jsonBody(notificationSettingsInput, { blockLeadMin: 5 }),
      responses: {
        "200": json("Todos los ajustes", notificationSettingsResponse),
        "400": json("Cuerpo inválido o sin cambios", fieldErrorBody),
        "500": "Error inesperado",
      },
    }),
  },
};
