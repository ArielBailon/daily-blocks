import { z } from "zod";
import type { ZodOpenApiOperationObject, ZodOpenApiResponseObject } from "zod-openapi";

export const date = (description: string) =>
  z.string().meta({ description, format: "date", example: "2026-10-30" });
export const instant = (description: string) =>
  z.string().meta({ description, format: "date-time", example: "2026-10-30T18:23:58.822Z" });

export const errorBody = z
  .object({ error: z.string().meta({ description: "Mensaje en español." }) })
  .meta({ id: "Error" });
export const fieldErrorBody = z
  .object({
    error: z.string().meta({ description: "Mensaje en español." }),
    field: z.string().nullable().optional().meta({
      description: "El campo rechazado. `null` o ausente si el error no es de un campo.",
    }),
  })
  .meta({ id: "FieldError" });
const unauthorizedBody = z
  .object({ error: z.literal("No autorizado"), code: z.literal("UNAUTHORIZED") })
  .meta({ id: "Unauthorized" });

export const json = (description: string, schema: z.ZodType) => ({
  description,
  content: { "application/json": { schema } },
});

export const jsonBody = (schema: z.ZodType, example: unknown, required = true) => ({
  required,
  content: { "application/json": { schema, example } },
});

// Who opens an endpoint, as decided by src/lib/auth/gate.ts.
const SECURITY: Record<"public" | "session" | "read" | "usage", Record<string, string[]>[]> = {
  public: [],
  session: [{ session: [] }, { sessionToken: [] }],
  // Also API_READ_TOKEN.
  read: [{ session: [] }, { sessionToken: [] }, { readToken: [] }],
  // Also USAGE_PC_TOKEN.
  usage: [{ session: [] }, { sessionToken: [] }, { usageToken: [] }],
};

export const WRITE_WARNING = "**Cambia datos reales.**";

type OperationInput = Pick<
  ZodOpenApiOperationObject,
  "summary" | "description" | "requestParams" | "requestBody"
> & {
  tag: string;
  access: keyof typeof SECURITY;
  // Starts the description with WRITE_WARNING.
  writes?: boolean;
  // A string is the description of a plain `{ error }` response.
  responses: Record<`${1 | 2 | 3 | 4 | 5}${string}`, string | ZodOpenApiResponseObject>;
};

export function operation(input: OperationInput): ZodOpenApiOperationObject {
  const { tag, access, writes, responses, description, ...rest } = input;
  const text = [writes && WRITE_WARNING, description].filter(Boolean).join(" ");
  return {
    tags: [tag],
    ...rest,
    ...(text && { description: text }),
    security: SECURITY[access],
    responses: {
      ...Object.fromEntries(
        Object.entries(responses).map(([status, r]) => [
          status,
          typeof r === "string" ? json(r, errorBody) : r,
        ]),
      ),
      ...(access !== "public" && {
        "401": json("Sin sesión ni token válido", unauthorizedBody),
      }),
    },
  };
}
