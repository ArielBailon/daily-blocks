import { z } from "zod";

export const loginInput = z.object({
  password: z
    .string({ error: "Escribe la contraseña" })
    .min(1, "Escribe la contraseña")
    .max(200, "La contraseña es demasiado larga"),
});
