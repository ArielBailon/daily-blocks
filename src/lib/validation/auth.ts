import { z } from "zod";

export const loginInput = z.object({
  password: z
    .string({ error: "Escribe la contraseña" })
    .min(1, "Escribe la contraseña")
    .max(200, "La contraseña es demasiado larga"),
  // "native" (feature 41): reply with { token, expiresAt } instead of the cookie.
  client: z.literal("native", { error: "Cliente no válido" }).optional(),
}, { error: "Cuerpo inválido" });
