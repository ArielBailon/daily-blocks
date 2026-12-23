import { z } from "zod";
import { BLOCK_TAGS } from "@/lib/block-tags";

const endpoint = z
  .string()
  .max(1000)
  .url("Suscripción inválida")
  .refine((url) => url.startsWith("https://"), "Suscripción inválida");

const key = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+=*$/, "Suscripción inválida");

// The browser's PushSubscription.toJSON(); extra fields such as
// expirationTime are ignored.
export const subscribeInput = z.object({
  endpoint,
  keys: z.object({ p256dh: key, auth: key }),
});

export const unsubscribeInput = z.object({ endpoint });

// The message QStash sends back to /api/push/deliver (30c).
export const deliveryBody = z.object({
  key: z.string().min(1).max(100),
  version: z.number().int().positive(),
});

// Block-notification settings (35b).
export const notificationSettingsFields = {
  blockLeadMin: z
    .number("La antelación debe ser un número")
    .int("La antelación debe ser un número entero de minutos")
    .min(0, "La antelación va de 0 a 60 min")
    .max(60, "La antelación va de 0 a 60 min"),
  mutedTags: z
    .array(z.enum(BLOCK_TAGS, "Etiqueta desconocida"), "Las etiquetas deben ser una lista")
    .refine((tags) => new Set(tags).size === tags.length, "Hay etiquetas repetidas"),
  timeZone: z
    .string("La zona horaria debe ser texto")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return tz.trim() !== "";
      } catch {
        return false;
      }
    }, "Zona horaria desconocida"),
};

export const notificationSettingsInput = z
  .object(notificationSettingsFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "No hay cambios");
