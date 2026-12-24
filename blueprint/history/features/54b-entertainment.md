# Feature: Entertainment

**From build-plan:** feature 54b
**Build attempt:** 1
**Branch:** `feature/entertainment`
**Status:** verified

## Goal

Biblioteca gana su segunda pestaña, Entertainment: una lista de series,
películas, anime, manga y otros, con tipo, vista, rating y opinión. Se añade,
edita y elimina en la misma lista, igual que en Libros.

## Requirements

Del build plan (54 y 54b), palabra por palabra:

> Biblioteca - sección nueva en la barra inferior, que queda en Hoy ·
> Fitness · Biblioteca · Más. Base de conocimiento con tres pestañas
> arriba, como Fitness: Libros, Entertainment y Resources. Cada una es una
> lista con CRUD completo: fila para añadir al final, edición en la misma
> fila con guardado automático y eliminar con confirmación. Filas y líneas
> de `DESIGN.md` (mundo A), cómoda en el celular. Cada lista tiene su
> tabla (migración aditiva) y sus endpoints, documentados en `/docs`.

> 54b. Entertainment - título, tipo (Serie, Película, Anime, Manga,
> Otro), vista (checkbox), rating (como en Libros) y opinión (texto
> libre). Título y tipo son obligatorios.

De `decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).
- [54b] Opinión de Entertainment: hasta 2000 caracteres y siempre visible completa en la lista. Propuesta de la spec, aprobada al ejecutar `/implement` sin cambios (2026-12-23).

De `project-overview.md`:

- Local development uses the production database: 54's migrations only add tables and each one is applied after the user says yes.

## In scope

- Enum `EntertainmentType`, tabla `Entertainment` y su migración aditiva.
- `GET` y `POST /api/library/entertainment`, `PATCH` y `DELETE
  /api/library/entertainment/[id]`, documentados en `/docs`.
- Pestaña Entertainment en Biblioteca, después de Libros, y su pantalla
  `/biblioteca/entertainment`.
- Sacar de la lista de Libros las piezas que las dos listas comparten, sin
  cambiar cómo funciona Libros.

## Out of scope

- Resources (54c): tabla, endpoints, ruta y pestaña.
- Buscar, filtrar por tipo, ordenar a mano, paginar, portadas, fechas,
  temporadas o capítulos.
- Editar la lista de tipos desde la app.
- Cambios de comportamiento o de aspecto en Libros.
- La app Android y `docs/mobile-api.md`. `API_READ_TOKEN` no abre la Biblioteca.
- `README.md`, `AGENTS.md` y `PRODUCT.md`: van en la 54c, con la sección completa.
- El push a `origin`.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

Hay una parada obligatoria: el paso 5 aplica la migración en la base de
producción y espera el sí del usuario.

## Build steps

- [x] **1. Tabla, validación y operaciones.**
  - `prisma/schema.prisma`: enum `EntertainmentType` y modelo `Entertainment` (ver
    Data / contracts).
  - Migración escrita sin tocar la base: `prisma migrate diff` desde el schema de
    `HEAD` al nuevo, con `--script`, guardada en
    `prisma/migrations/<fecha>_library_entertainment/migration.sql`. Después,
    `prisma generate`.
  - `src/lib/library/entertainment-types.ts`: valores y etiquetas, con el patrón de
    `src/lib/block-tags.ts`, para que el navegador no cargue Prisma.
  - `src/lib/validation/library.ts`: `createEntertainmentInput` y
    `updateEntertainmentInput`, con el mismo título y rating de Libros.
  - `src/lib/library/entertainment.ts`: `listEntertainment`,
    `createEntertainment`, `updateEntertainment` y `deleteEntertainment`. El
    reconocimiento de `P2025` que hoy vive en `books.ts` pasa a ser común.
  - **Done when:** el SQL solo tiene un `CREATE TYPE "EntertainmentType"` y un
    `CREATE TABLE "Entertainment"`; los tests prueban que las etiquetas son
    exactamente `Serie`, `Película`, `Anime`, `Manga`, `Otro`, en ese orden; que
    faltar título o tipo se rechaza; un tipo desconocido; el límite y los saltos de
    línea de la opinión; el rating `0`, `10`, `null`, `11` y `7.5`; un `PATCH` sin
    campos; y, con Prisma simulado, el id que ya no existe.
- [x] **2. Endpoints y `/docs`.**
  - `src/app/api/library/entertainment/route.ts` y `[id]/route.ts`, con el patrón de
    `/api/library/books`.
  - Los cuatro endpoints en `src/lib/openapi/library.ts`, en la etiqueta
    "Biblioteca", y su comparación de tipos en `app-schemas.test.ts`.
  - **Done when:** pasan `coverage.test.ts`, `document.test.ts` y
    `app-schemas.test.ts`, los endpoints que escriben llevan el aviso "Cambia
    datos reales" y `gate.test.ts` prueba que `/api/library/entertainment` da
    `unauthorized` con `API_READ_TOKEN`.
- [x] **3. Piezas comunes, sin cambiar Libros.**
  - De `BookRow.tsx` y `BookList.tsx` salen, dentro de
    `src/components/biblioteca/`: el marco de la fila (guardado, título en blanco,
    errores con "Reintentar", confirmación de eliminar y su foco), la casilla, el
    selector de rating y la cabecera de la lista (conteo, lista vacía y foco tras
    eliminar).
  - Cada lista conserva sus campos, sus textos y su fila para añadir.
  - **Done when:** Libros usa las piezas comunes con los mismos textos, etiquetas
    accesibles, clases y URL que antes, comprobado en el diff; pasan los tests, el
    lint y el build.
- [x] **4. Pantalla y pestaña de Entertainment.**
  - `LIBRARY_TABS` añade `{ href: "/biblioteca/entertainment", label:
    "Entertainment" }` después de Libros.
  - `src/app/biblioteca/entertainment/page.tsx`, como la de Libros. El layout y el
    `loading.tsx` de Biblioteca ya la cubren.
  - `EntertainmentList.tsx` y `EntertainmentRow.tsx` (ver Comportamiento de la
    lista).
  - **Done when:** los tests prueban que `LIBRARY_TABS` es exactamente `Libros`,
    `Entertainment`, que `/biblioteca/entertainment` activa su pestaña y no la de
    Libros, y que la barra sigue marcando Biblioteca; `npm run build` lista
    `/biblioteca/entertainment` y los dos archivos de endpoints; pasan `npm test`,
    `npm run lint` y `npm run build`.
- [x] **5. Aplicar la migración, con el sí del usuario.**
  - Enseñar el SQL y `prisma migrate status`. Preguntar. Solo con un sí:
    `npx prisma migrate deploy --config prisma7.config.ts`.
  - Si hay otra migración pendiente además de esta, parar y avisar.
  - **Done when:** `prisma migrate status` dice que la base está al día y una
    lectura de `Entertainment` devuelve 0 filas. Sin el sí, el paso queda sin
    marcar.

## Comportamiento de la lista

Todo lo que no se nombra aquí es igual que en Libros
(`blueprint/history/features/54a-secci-n-y-libros.md`, "Comportamiento de la
lista"): 44 px por control, campos a 16 px, guardado a los 600 ms o al salir del
campo, casilla y selectores al instante, un envío a la vez, "Reintentar", aviso
de 404 sin reintento, orden del más antiguo al más nuevo, foco, `role="alert"` y
refresco tras cada cambio guardado.

**Fila**
- En el celular, tres líneas: vista y título; tipo, rating y eliminar; opinión.
- Desde `md`, una sola línea: vista, título, tipo, opinión, rating y eliminar.
- Tipo es un selector nativo con `Serie`, `Película`, `Anime`, `Manga` y `Otro`.
  En la fila no tiene opción vacía: es obligatorio.
- Opinión es un campo de varias líneas que crece con su texto, así que se lee
  completa sin abrir nada. Vacía ocupa 44 px y muestra "Opinión". Enter hace un
  salto de línea.
- El título no se tacha.
- Etiquetas accesibles con el título: `Vista: Dark`, `Título: Dark`,
  `Tipo: Dark`, `Opinión: Dark`, `Rating: Dark`, `Eliminar: Dark`.
- Los textos se muestran como texto plano de React, nunca como HTML.

**Cabecera**
- Título "Entertainment" y el conteo vivo: `12 títulos · 5 vistos`,
  `1 título · 1 visto`.
- Lista vacía: "Todavía no hay nada aquí. Añade lo primero." sobre la fila para
  añadir.

**Añadir**
- Fila final con título, tipo y botón "Añadir". Vista, rating y opinión se ponen
  después, en su fila.
- El tipo empieza sin elegir ("Tipo") y vuelve a quedar así tras añadir, para que
  nada se guarde con un tipo que no elegiste.
- Título en blanco: "El título no puede estar vacío". Tipo sin elegir: "Elige un
  tipo". Cada aviso va unido a su campo y se va al cambiarlo. Si faltan los dos,
  salen los dos y el foco va al título.

**Eliminar**
- "¿Eliminar «Dark»?" con "Sí, eliminar" y "Cancelar".

## Files / areas

| Área | Archivos |
|---|---|
| Base | `prisma/schema.prisma`, `prisma/migrations/<fecha>_library_entertainment/` |
| Lógica | `src/lib/library/entertainment-types.ts`, `entertainment.ts`, `books.ts`, `src/lib/validation/library.ts` y sus tests |
| API | `src/app/api/library/entertainment/route.ts`, `src/app/api/library/entertainment/[id]/route.ts` |
| `/docs` | `src/lib/openapi/library.ts`, `app-schemas.test.ts` |
| Acceso | `src/lib/auth/gate.test.ts` (solo el test) |
| Navegación | `src/lib/navigation.ts`, `navigation.test.ts` |
| Pantalla | `src/app/biblioteca/entertainment/page.tsx`, `src/components/biblioteca/` |

## Data / contracts

**Enum `EntertainmentType`**

| Valor | Etiqueta |
|---|---|
| `SERIES` | Serie |
| `MOVIE` | Película |
| `ANIME` | Anime |
| `MANGA` | Manga |
| `OTHER` | Otro |

**Modelo `Entertainment`**

| Campo | Tipo | Notas |
|---|---|---|
| `id` | int, autoincremental | clave y orden de la lista |
| `title` | texto | obligatorio, 1 a 200 caracteres sin espacios en los extremos |
| `type` | `EntertainmentType` | obligatorio, sin valor por defecto |
| `watched` | booleano, por defecto `false` | |
| `rating` | int, puede ser nulo | entero de 0 a 10; nulo significa sin rating |
| `opinion` | texto, por defecto `""` | hasta 2000 caracteres sin espacios en los extremos; conserva los saltos de línea; `""` significa sin opinión |

- Se permiten títulos repetidos, y rating u opinión sin haberla visto.

**Endpoints** (sesión por cookie o Bearer)

`Entertainment`: `{ "id", "title", "type", "watched", "rating", "opinion" }`

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/library/entertainment` | - | `200 { "entertainment": [Entertainment] }`, por `id` ascendente |
| `POST /api/library/entertainment` | `title`, `type`; opcionales `watched`, `rating`, `opinion` | `201` + `Entertainment` |
| `PATCH /api/library/entertainment/[id]` | al menos uno de los cinco campos | `200` + `Entertainment` |
| `DELETE /api/library/entertainment/[id]` | - | `200 { "ok": true }` |

| Status | `error` |
|---|---|
| 400 | `JSON inválido`, los de título y rating de Libros, `Tipo inválido` (también si falta), `Vista debe ser verdadero o falso`, `La opinión debe ser texto`, `La opinión no puede superar 2000 caracteres`, `No hay cambios que guardar` |
| 401 | el de siempre |
| 404 | `Título no encontrado` (también con un id que no es un entero positivo válido para la columna) |
| 500 | `Error al leer la lista`, `Error al añadir el título`, `Error al guardar el título`, `Error al eliminar el título` |

**Migración:** solo crea el tipo y la tabla. La versión publicada no los usa. En el
despliegue, Vercel la encontrará ya aplicada.

## Testing

- Unitarios: `library.test.ts`, `entertainment-types.test.ts`,
  `entertainment.test.ts` (Prisma simulado), `navigation.test.ts`,
  `gate.test.ts` y los de `openapi`. Los de `row-saver` y `books` siguen igual.
- Al final, `npm test`, `npm run lint` y `npm run build`.
- No hay comando de tests de navegador. A mano, con la migración aplicada: añadir,
  cambiar tipo, escribir una opinión de varias líneas, recargar y eliminar, en el
  celular y en la PC; y repetir lo básico en Libros, porque su código se
  reorganiza. Escribe en los datos reales, así que lo hace el usuario o se le pide
  permiso.

## Notes for the AI

- La base local es la de producción. No usar `prisma migrate dev`, `migrate
  reset` ni `db push`; ningún comando con conexión antes del paso 5. Los tests
  nunca la tocan.
- Hasta aplicar la migración, `/biblioteca/entertainment` falla al abrirla en
  local. Es lo esperado. Libros sigue funcionando.
- El campo que crece usa `field-sizing: content` de CSS, sin medir con JavaScript.
  Donde el navegador no lo soporte, queda en una línea con scroll.
- Las piezas comunes solo llevan lo que Libros y Entertainment usan hoy. No
  adelantar opciones para Resources.
- Conservar el fin de línea de cada archivo; muchos son CRLF.
- Commits y PR sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":12766,"specSha256":"84319488e1dd1562aa82fcc57c7b54b384e8a8ddd924d977a8877d730f990d38","branch":"refs/heads/feature/entertainment","head":"88434ab1311ece8f40d3c9afd0c3c04662004d2a","baseRef":"refs/heads/master","baseCommit":"88434ab1311ece8f40d3c9afd0c3c04662004d2a","sourceTree":"7d5099424e7bb1e01e78d869837ceb4256b33c80","landing":"local-merge","absentOptional":[]} -->
