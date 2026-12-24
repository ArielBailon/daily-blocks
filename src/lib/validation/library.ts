import { z } from "zod";

export const MAX_TEXT = 200;
export const MAX_RATING = 10;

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

export const updateBookInput = createBookInput
  .partial()
  .refine((v) => Object.values(v).some((field) => field !== undefined), {
    message: "No hay cambios que guardar",
  });

export type CreateBookInput = z.infer<typeof createBookInput>;
export type UpdateBookInput = z.infer<typeof updateBookInput>;

const MAX_INT4 = 2_147_483_647;

// The id in a route, or null when no row could have it: past the column's
// range Postgres fails instead of finding nothing.
export function parseRowId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
}
