import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { usageDayBody, usageRulesBody } from "@/lib/validation/usage";
import { date, fieldErrorBody, instant, json, jsonBody, operation } from "./common";

const tag = "Tiempo de uso";

const categoryPath = z.array(z.string()).meta({
  description: "De la categoría general a la más específica.",
  example: ["Media", "Video"],
});
const seconds = z.number();

const deviceUsage = z
  .object({
    totalSeconds: seconds,
    unlocks: z.number().nullable().meta({ description: "`null` en la PC." }),
    apps: z
      .array(z.object({ name: z.string(), seconds }))
      .meta({ description: "De mayor a menor." }),
    categories: z
      .array(z.object({ path: categoryPath, seconds }))
      .meta({ description: "De mayor a menor." }),
    measuredAt: instant("Cuándo midió el dispositivo."),
    updatedAt: instant("Cuándo se guardó."),
  })
  .meta({ id: "DeviceUsage" });

export const usageDayResponse = z
  .object({
    date: date("El día pedido."),
    today: date("Hoy, según el servidor."),
    serverNow: instant("Hora del servidor."),
    phone: deviceUsage.nullable(),
    pc: deviceUsage.nullable(),
  })
  .meta({ id: "UsageDay" });

export const usageUploadResponse = z
  .object({
    date: date("El día subido."),
    device: z.enum(["phone", "pc"]),
    stored: z.boolean().meta({ description: "`false` si ya había una medición más nueva." }),
    updatedAt: instant("El de lo guardado; el anterior si `stored` es `false`."),
  })
  .meta({ id: "UsageUploadResult" });

const rules = z.array(
  z.object({ path: categoryPath, regex: z.string(), ignoreCase: z.boolean() }),
);

export const usageRulesResponse = z
  .object({
    rules,
    source: z.enum(["pc", "default"]).meta({
      description: "`default`: nadie ha subido reglas y son las de ActivityWatch.",
    }),
    updatedAt: instant("Última subida.").nullable().meta({
      description: "`null` con las reglas por defecto.",
    }),
  })
  .meta({ id: "UsageRules" });

export const savedRulesResponse = z
  .object({ rules, updatedAt: instant("Cuándo se guardaron.") })
  .meta({ id: "SavedUsageRules" });

export const usagePaths: ZodOpenApiPathsObject = {
  "/api/usage/days/{date}": {
    get: operation({
      tag,
      access: "session",
      summary: "Uso de un día",
      description:
        "Celular y PC por separado. Un dispositivo sin datos ese día es `null`.",
      requestParams: {
        path: z.object({
          date: z.string().meta({
            description: "`today`, o una fecha `YYYY-MM-DD` de hoy − 7 a hoy.",
            example: "today",
          }),
        }),
      },
      responses: {
        "200": json("OK", usageDayResponse),
        "400": "Fecha inválida o fuera de rango",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/usage/days/{date}/{device}": {
    put: operation({
      tag,
      access: "usage",
      writes: true,
      summary: "Subir el uso de un día",
      description: [
        "Reemplaza el día entero de ese dispositivo, sin sumar.",
        "",
        "- Gana la medición más nueva: si lo guardado tiene un `measuredAt` posterior, no se pisa y responde 200 con `stored: false`.",
        "- `measuredAt` lleva zona y va desde la medianoche de `date` en Guayaquil hasta 5 minutos después de ahora.",
        "- `unlocks` es solo para `phone`; con `pc`, `null` u omitido.",
        "- `USAGE_PC_TOKEN` solo sirve con `pc`; con `phone` responde 401.",
      ].join("\n"),
      requestParams: {
        path: z.object({
          date: date("De hoy − 7 a hoy. No acepta `today`."),
          device: z.enum(["phone", "pc"]),
        }),
      },
      requestBody: jsonBody(usageDayBody, {
        measuredAt: "2026-12-16T22:41:05.000Z",
        totalSeconds: 8521,
        unlocks: 47,
        apps: [{ name: "YouTube", seconds: 3100 }],
        categories: [{ path: ["Media", "Video"], seconds: 3100 }],
      }),
      responses: {
        "200": json("OK", usageUploadResponse),
        "400": json("Fecha, dispositivo o cuerpo inválidos", fieldErrorBody),
        "500": "Error inesperado",
      },
    }),
  },
  "/api/usage/rules": {
    get: operation({
      tag,
      access: "session",
      summary: "Reglas de categorías",
      description: "Las que subió la PC o, si no hay, las de ActivityWatch.",
      responses: { "200": json("OK", usageRulesResponse), "500": "Error inesperado" },
    }),
    put: operation({
      tag,
      access: "usage",
      writes: true,
      summary: "Reemplazar las reglas",
      description:
        "Reemplaza **todas** las reglas. El servidor no compila las expresiones: quien las usa salta las inválidas.",
      requestBody: jsonBody(usageRulesBody, {
        rules: [
          { path: ["Work", "Programming"], regex: "GitHub|Stack Overflow", ignoreCase: true },
        ],
      }),
      responses: {
        "200": json("Las reglas guardadas", savedRulesResponse),
        "400": json("Cuerpo o regla inválidos", fieldErrorBody),
        "500": "Error inesperado",
      },
    }),
  },
};
