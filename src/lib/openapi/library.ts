import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { ENTERTAINMENT_TYPES } from "@/lib/library/entertainment-types";
import { RESOURCE_TYPES } from "@/lib/library/resource-types";
import {
  createBookInput,
  createEntertainmentInput,
  createResourceInput,
  updateBookInput,
  updateEntertainmentInput,
  updateResourceInput,
} from "@/lib/validation/library";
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

export const entertainmentResponse = z
  .object({
    id: z.number(),
    title: z.string(),
    type: z.enum(ENTERTAINMENT_TYPES).meta({
      description: "Serie, Película, Anime, Manga u Otro, en ese orden.",
    }),
    watched: z.boolean(),
    rating: z.number().nullable().meta({ description: "De 0 a 10. `null` si no tiene." }),
    opinion: z.string().meta({ description: "Con sus saltos de línea. Vacía si no hay." }),
  })
  .meta({ id: "Entertainment" });

export const resourceResponse = z
  .object({
    id: z.number(),
    link: z.string().meta({ description: "Dirección `http` o `https`." }),
    type: z.enum(RESOURCE_TYPES).meta({
      description: "Estudio, Guía, Artículo u Otro, en ese orden.",
    }),
  })
  .meta({ id: "Resource" });

const idParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id del libro." }) }),
};
const entertainmentIdParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id del título." }) }),
};
const resourceIdParam = {
  path: z.object({ id: z.int().positive().meta({ description: "Id del link." }) }),
};
const NOT_FOUND = "Libro no encontrado";
const ENTERTAINMENT_NOT_FOUND = "Título no encontrado";
const RESOURCE_NOT_FOUND = "Link no encontrado";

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
  "/api/library/entertainment": {
    get: operation({
      tag,
      access: "session",
      summary: "Listar entertainment",
      description: "Del más antiguo al más nuevo.",
      responses: {
        "200": json("OK", z.object({ entertainment: z.array(entertainmentResponse) })),
        "500": "Error inesperado",
      },
    }),
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Añadir a entertainment",
      description: "`title` y `type` son obligatorios.",
      requestBody: jsonBody(createEntertainmentInput, { title: "Dark", type: "SERIES" }),
      responses: {
        "201": json("Título añadido", entertainmentResponse),
        "400": "Cuerpo inválido",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/library/entertainment/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Editar entertainment",
      description: "Manda al menos un campo. `rating: null` lo deja sin rating.",
      requestParams: entertainmentIdParam,
      requestBody: jsonBody(updateEntertainmentInput, { watched: true, opinion: "Buenísima." }),
      responses: {
        "200": json("OK", entertainmentResponse),
        "400": "Cuerpo inválido o sin cambios",
        "404": ENTERTAINMENT_NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Eliminar de entertainment",
      requestParams: entertainmentIdParam,
      responses: {
        "200": json("OK", z.object({ ok: z.literal(true) })),
        "404": ENTERTAINMENT_NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
  },
  "/api/library/resources": {
    get: operation({
      tag,
      access: "session",
      summary: "Listar resources",
      description: "Del más antiguo al más nuevo.",
      responses: {
        "200": json("OK", z.object({ resources: z.array(resourceResponse) })),
        "500": "Error inesperado",
      },
    }),
    post: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Añadir a resources",
      description:
        "`link` y `type` son obligatorios. Solo acepta links `http` y `https`, de hasta 2048 caracteres.",
      requestBody: jsonBody(createResourceInput, {
        link: "https://nextjs.org/docs",
        type: "GUIDE",
      }),
      responses: {
        "201": json("Link añadido", resourceResponse),
        "400": "Cuerpo inválido",
        "500": "Error inesperado",
      },
    }),
  },
  "/api/library/resources/{id}": {
    patch: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Editar resource",
      description: "Manda al menos un campo.",
      requestParams: resourceIdParam,
      requestBody: jsonBody(updateResourceInput, { type: "ARTICLE" }),
      responses: {
        "200": json("OK", resourceResponse),
        "400": "Cuerpo inválido o sin cambios",
        "404": RESOURCE_NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
    delete: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Eliminar de resources",
      requestParams: resourceIdParam,
      responses: {
        "200": json("OK", z.object({ ok: z.literal(true) })),
        "404": RESOURCE_NOT_FOUND,
        "500": "Error inesperado",
      },
    }),
  },
};
