import { z } from "zod";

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
