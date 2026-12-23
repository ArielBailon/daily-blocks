import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { BLOCK_TAGS } from "@/lib/block-tags";
import { createPresetInput, updatePresetInput } from "@/lib/validation/preset";
import { json, jsonBody, operation } from "./common";

const tag = "Plantillas";

export const presetResponse = z
  .object({
    id: z.number(),
    name: z.string(),
    isDefault: z.boolean(),
    blocks: z
      .array(
        z.object({
          startTime: z.string().meta({ example: "06:30" }),
          activity: z.string(),
          tag: z.enum(BLOCK_TAGS).nullable(),
        }),
      )
      .meta({ description: "En orden de `startTime`." }),
  })
  .meta({ id: "Preset" });

const idParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id de la plantilla." }) }),
};
const NOT_FOUND = "Plantilla no encontrada";
const NAME_TAKEN = "Ya existe una plantilla con ese nombre";

export const presetPaths: ZodOpenApiPathsObject = {
  "/api/presets": {
    get: operation({
      tag,
      access: "session",
      summary: "Listar plantillas",
      description: "La predeterminada primero y el resto por nombre.",
      responses: {
        "200": json("OK", z.object({ presets: z.array(presetResponse) })),
        "500": "Error inesperado",
      },
    }),
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Crear plantilla",
      description: "Con `copyFromId` copia los bloques de otra. La primera queda predeterminada.",
      requestBody: jsonBody(createPresetInput, { name: "Fin de semana" }),
      responses: {
        "201": json("Plantilla creada", presetResponse),
        "400": "Cuerpo inválido",
        "404": "La plantilla de `copyFromId` no existe",
        "409": NAME_TAKEN,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/presets/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Editar plantilla",
      description:
        "Manda al menos un campo. `blocks` reemplaza la lista completa y no puede repetir horas.",
      requestParams: idParam,
      requestBody: jsonBody(updatePresetInput, { name: "Fin de semana" }),
      responses: {
        "200": json("OK", presetResponse),
        "400": "Cuerpo inválido o sin cambios",
        "404": NOT_FOUND,
        "409": NAME_TAKEN,
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Eliminar plantilla",
      description: "La predeterminada no se puede eliminar: marca otra primero.",
      requestParams: idParam,
      responses: {
        "200": json("OK", z.object({ ok: z.literal(true) })),
        "404": NOT_FOUND,
        "409": "Es la plantilla predeterminada",
        "500": "Error inesperado",
      },
    }),
  },
};
