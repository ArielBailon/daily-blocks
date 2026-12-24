import { z } from "zod";
import { ENTERTAINMENT_TYPES } from "@/lib/library/entertainment-types";
import { linkError } from "@/lib/library/link";
import { RESOURCE_TYPES } from "@/lib/library/resource-types";

export const MAX_TEXT = 200;
export const MAX_RATING = 10;
export const MAX_OPINION = 2000;

const title = z
  .string("El título debe ser texto")
  .trim()
  .min(1, "El título no puede estar vacío")
  .max(MAX_TEXT, `El título no puede superar ${MAX_TEXT} caracteres`);

const author = z
  .string("El autor debe ser texto")
  .trim()
  .max(MAX_TEXT, `El autor no puede superar ${MAX_TEXT} caracteres`);

const read = z.boolean("Leído debe ser verdadero o falso");

const RATING_ERROR = `El rating debe ser un entero de 0 a ${MAX_RATING}`;
const rating = z
  .int(RATING_ERROR)
  .min(0, RATING_ERROR)
  .max(MAX_RATING, RATING_ERROR)
  .nullable();

export const createBookInput = z.object({
  title,
  author: author.optional(),
  read: read.optional(),
  rating: rating.optional(),
});

const hasChanges = (input: object) => Object.values(input).some((field) => field !== undefined);
const NO_CHANGES = { message: "No hay cambios que guardar" };

export const updateBookInput = createBookInput.partial().refine(hasChanges, NO_CHANGES);

export type CreateBookInput = z.infer<typeof createBookInput>;
export type UpdateBookInput = z.infer<typeof updateBookInput>;

export const createEntertainmentInput = z.object({
  title,
  type: z.enum(ENTERTAINMENT_TYPES, "Tipo inválido"),
  watched: z.boolean("Vista debe ser verdadero o falso").optional(),
  rating: rating.optional(),
  opinion: z
    .string("La opinión debe ser texto")
    .trim()
    .max(MAX_OPINION, `La opinión no puede superar ${MAX_OPINION} caracteres`)
    .optional(),
});

export const updateEntertainmentInput = createEntertainmentInput
  .partial()
  .refine(hasChanges, NO_CHANGES);

export type CreateEntertainmentInput = z.infer<typeof createEntertainmentInput>;
export type UpdateEntertainmentInput = z.infer<typeof updateEntertainmentInput>;

export const createResourceInput = z.object({
  link: z
    .string("El link debe ser texto")
    .trim()
    .superRefine((text, ctx) => {
      const message = linkError(text);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
  type: z.enum(RESOURCE_TYPES, "Tipo inválido"),
});

export const updateResourceInput = createResourceInput.partial().refine(hasChanges, NO_CHANGES);

export type CreateResourceInput = z.infer<typeof createResourceInput>;
export type UpdateResourceInput = z.infer<typeof updateResourceInput>;

const MAX_INT4 = 2_147_483_647;

// The id in a route, or null when no row could have it: past the column's
// range Postgres fails instead of finding nothing.
export function parseRowId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
}
