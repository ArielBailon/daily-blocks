import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { createBookInput, updateBookInput } from "@/lib/validation/library";
import { json, jsonBody, operation } from "./common";

const tag = "Biblioteca";

export const bookResponse = z
  .object({
    id: z.number(),
    title: z.string(),
    author: z.string().meta({ description: "Vacío si no se anotó." }),
    read: z.boolean(),
    rating: z.number().nullable().meta({ description: "De 0 a 10. `null` si no tiene." }),
  })
  .meta({ id: "Book" });

const idParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id del libro." }) }),
};
const NOT_FOUND = "Libro no encontrado";

export const libraryPaths: ZodOpenApiPathsObject = {
  "/api/library/books": {
    get: operation({
      tag,
      access: "session",
      summary: "Listar libros",
      description: "Del más antiguo al más nuevo.",
      responses: {
        "200": json("OK", z.object({ books: z.array(bookResponse) })),
        "500": "Error inesperado",
      },
    }),
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Añadir libro",
      description: "Solo `title` es obligatorio.",
      requestBody: jsonBody(createBookInput, { title: "Deep Work", author: "Cal Newport" }),
      responses: {
        "201": json("Libro añadido", bookResponse),
        "400": "Cuerpo inválido",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/library/books/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Editar libro",
      description: "Manda al menos un campo. `rating: null` lo deja sin rating.",
      requestParams: idParam,
      requestBody: jsonBody(updateBookInput, { read: true, rating: 8 }),
      responses: {
        "200": json("OK", bookResponse),
        "400": "Cuerpo inválido o sin cambios",
        "404": NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Eliminar libro",
      requestParams: idParam,
      responses: {
        "200": json("OK", z.object({ ok: z.literal(true) })),
        "404": NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
  },
};
