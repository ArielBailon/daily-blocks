import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { deliveryBody, subscribeInput, unsubscribeInput } from "@/lib/validation/push";
import { instant, json, jsonBody, operation } from "./common";

const tag = "Notificaciones push";

const okResponse = z.object({ ok: z.literal(true) });
export const testResponse = z.object({
  sent: z.number(),
  removed: z.number().meta({ description: "Suscripciones caducadas que se borraron." }),
  failed: z.number(),
});
export const scheduledResponse = z.object({ sendAt: instant("Cuándo se enviará.") });
export const deliverResponse = z.object({ delivered: z.boolean() });

const endpoint = "https://push.example.com/abc";

export const pushPaths: ZodOpenApiPathsObject = {
  "/api/push/subscribe": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Suscribir un navegador",
      description:
        "Lo llama el navegador con su `PushSubscription`. Repetir el mismo `endpoint` actualiza sus claves.",
      requestBody: jsonBody(subscribeInput, { endpoint, keys: { p256dh: "BPk", auth: "k3x" } }),
      responses: {
        "200": json("OK", okResponse),
        "400": "Suscripción inválida",
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Quitar una suscripción",
      description: "Ese navegador deja de recibir avisos. Responde 200 aunque no existiera.",
      requestBody: jsonBody(unsubscribeInput, { endpoint }),
      responses: {
        "200": json("OK", okResponse),
        "400": "Suscripción inválida",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/push/test": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Enviar una prueba",
      description:
        "Sin cuerpo. **Envía ahora una notificación real** a todos los dispositivos suscritos.",
      responses: {
        "200": json("Resultado por dispositivo", testResponse),
        "500": "Error inesperado",
        "503": "Las notificaciones no están configuradas",
      },
    }),
  },
  "/api/push/test-scheduled": {
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Programar una prueba",
      description:
        "Sin cuerpo. **Envía una notificación real** en 60 segundos a todos los dispositivos suscritos. Repetirlo reemplaza la anterior.",
      responses: {
        "200": json("Prueba programada", scheduledResponse),
        "500": "Error inesperado",
        "503": "Las notificaciones o el envío programado no están configurados",
      },
    }),
  },
  "/api/push/deliver": {
    post: operation({
      tag,
      access: "public",
      writes: true,
      summary: "Entregar una notificación programada",
      description:
        "Solo puede llamarlo QStash, que firma cada mensaje; desde esta página responde 401, o 404 si QStash no está configurado. Un mensaje viejo o repetido responde 200 con `delivered: false`.",
      requestParams: {
        header: z.object({
          "upstash-signature": z.string().meta({ description: "Firma de QStash." }),
        }),
      },
      requestBody: jsonBody(deliveryBody, { key: "test", version: 1 }),
      responses: {
        "200": json("OK", deliverResponse),
        "400": "Mensaje inválido",
        "401": "Firma inválida",
        "404": "QStash no está configurado",
        "500": "Error inesperado",
      },
    }),
  },
};
