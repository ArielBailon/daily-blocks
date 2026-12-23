import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { loginInput } from "@/lib/validation/auth";
import { instant, json, jsonBody, operation } from "./common";

const tag = "Auth";

const coded = (code: string) => z.object({ error: z.string(), code: z.literal(code) });

// Body of each login status; auth.test.ts checks them against login-reply.
export const loginResponses = {
  "200": z.union([
    z.object({ ok: z.literal(true) }).meta({ description: "Web: la sesión va en la cookie." }),
    z
      .object({ token: z.string(), expiresAt: instant("Vencimiento, unos 30 días después.") })
      .meta({ description: "Con `client: \"native\"`: el token de sesión." }),
  ]),
  "400": coded("INVALID_BODY"),
  "401": coded("INVALID"),
  "429": coded("LOCKED").extend({ retryAfterMin: z.number() }),
  "500": coded("SERVER_ERROR"),
  "503": coded("NOT_CONFIGURED"),
};

export const authPaths: ZodOpenApiPathsObject = {
  "/api/auth/login": {
    post: operation({
      tag,
      access: "public",
      summary: "Iniciar sesión",
      description:
        "Pone la cookie de sesión o, con `client: \"native\"`, devuelve un token. 5 intentos fallidos bloquean el login unos minutos.",
      requestBody: jsonBody(loginInput, { password: "", client: "native" }),
      responses: {
        "200": json("Sesión creada", loginResponses["200"]),
        "400": json("Cuerpo inválido", loginResponses["400"]),
        "401": json("Contraseña incorrecta", loginResponses["401"]),
        "429": {
          ...json("Demasiados intentos", loginResponses["429"]),
          headers: z.object({
            "Retry-After": z.string().meta({ description: "Segundos hasta poder reintentar." }),
          }),
        },
        "500": json("Error inesperado", loginResponses["500"]),
        "503": json("La autenticación no está configurada", loginResponses["503"]),
      },
    }),
  },
  "/api/auth/logout": {
    post: operation({
      tag,
      access: "session",
      summary: "Cerrar sesión",
      description:
        "Borra la cookie: probarlo aquí cierra tu sesión en este navegador. Un token no se revoca así; el cliente lo borra.",
      responses: { "200": json("OK", z.object({ ok: z.literal(true) })) },
    }),
  },
};
