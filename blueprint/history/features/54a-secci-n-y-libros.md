# Feature: Sección y Libros

**From build-plan:** feature 54a
**Build attempt:** 1
**Branch:** `feature/secci-n-y-libros`
**Status:** verified

## Goal

La web estrena la sección Biblioteca, en `/biblioteca`, con su primera lista:
Libros. Se añaden, editan y eliminan libros en la misma lista, cómodo desde el
celular.

## Requirements

Del build plan (54 y 54a), palabra por palabra:

> Biblioteca - sección nueva en la barra inferior, que queda en Hoy ·
> Fitness · Biblioteca · Más. Base de conocimiento con tres pestañas
> arriba, como Fitness: Libros, Entertainment y Resources. Cada una es una
> lista con CRUD completo: fila para añadir al final, edición en la misma
> fila con guardado automático y eliminar con confirmación. Filas y líneas
> de `DESIGN.md` (mundo A), cómoda en el celular. Cada lista tiene su
> tabla (migración aditiva) y sus endpoints, documentados en `/docs`.

> 54a. Sección y Libros - `/biblioteca` con sus pestañas y la primera
> lista: título, autor, leído (checkbox) y rating (entero de 0 a 10,
> puede quedar vacío). Solo el título es obligatorio.

De `decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).

De `project-overview.md`:

- Local development uses the production database: 54's migrations only add tables and each one is applied after the user says yes.

## In scope

- Tabla `Book` y su migración aditiva.
- `GET` y `POST /api/library/books`, `PATCH` y `DELETE /api/library/books/[id]`,
  documentados en `/docs`.
- Pestaña Biblioteca en la barra, entre Fitness y Más.
- `/biblioteca` con sus pestañas de sección y la lista de Libros: añadir, editar
  con guardado automático y eliminar con confirmación.
- `DESIGN.md` y `.impeccable/design.json`: la barra vuelve a cuatro pestañas.

## Out of scope

- Entertainment (54b) y Resources (54c): sus tablas, endpoints, rutas y pestañas.
  Una pestaña sin pantalla llevaría a un 404, así que en 54a la fila de pestañas
  solo tiene Libros y cada feature añade la suya. Nada se publica hasta tener las
  tres.
- Buscar, filtrar, ordenar a mano, paginar, portadas, fechas de lectura y notas.
- La app Android y `docs/mobile-api.md`, que solo recoge lo que Android usa.
- `API_READ_TOKEN` no abre la Biblioteca.
- Mencionar Biblioteca en `README.md`, `AGENTS.md` y `PRODUCT.md`: va en la 54c,
  con la sección completa.
- Rehacer el guardado de `BlockRow` u otras pantallas con el código nuevo.
- El push a `origin`.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

Hay una parada obligatoria: el paso 5 aplica la migración en la base de
producción y espera el sí del usuario.

## Build steps

- [x] **1. Tabla, validación y operaciones.**
  - `prisma/schema.prisma`: modelo `Book` (ver Data / contracts).
  - Migración escrita sin tocar la base: `prisma migrate diff` desde el schema de
    `HEAD` al nuevo, con `--script`, guardada en
    `prisma/migrations/<fecha>_library_books/migration.sql`. Después,
    `prisma generate`.
  - `src/lib/validation/library.ts`: `createBookInput` y `updateBookInput`.
  - `src/lib/library/books.ts`: `listBooks`, `createBook`, `updateBook` y
    `deleteBook`. Un id que ya no existe (`P2025`) da "no encontrado"; cualquier
    otro error sube.
  - **Done when:** el SQL solo tiene un `CREATE TABLE "Book"`; los tests de
    validación cubren título obligatorio y límites, autor vacío, rating `0`,
    `10`, `null`, `-1`, `11` y `7.5`, y un `PATCH` sin campos; los de `books.ts`,
    con Prisma simulado, cubren el id que ya no existe.
- [x] **2. Endpoints y `/docs`.**
  - `src/app/api/library/books/route.ts` y `[id]/route.ts`, con el patrón de
    `/api/presets`.
  - `src/lib/openapi/library.ts` con la etiqueta "Biblioteca", registrado en
    `document.ts`, y su comparación de tipos en `app-schemas.test.ts`.
  - **Done when:** pasan `coverage.test.ts`, `document.test.ts` y
    `app-schemas.test.ts`, los endpoints que escriben llevan el aviso "Cambia
    datos reales" y `gate.test.ts` prueba que `/api/library/books` da
    `unauthorized` con `API_READ_TOKEN`.
- [x] **3. Barra y pestañas de sección.**
  - `src/lib/navigation.ts`: pestaña `biblioteca` (`/biblioteca`, "Biblioteca") y
    `LIBRARY_TABS`, de momento con Libros. La regla de `activeFitnessTab` pasa a
    servir para las dos secciones.
  - `NavBar.tsx`: ícono de libro y cuatro columnas.
  - Sacar de `FitnessTabs` un `SectionTabs` común en `src/components/layout/`.
    Fitness conserva su aspecto, su punto de sesión en curso y sus animaciones.
  - `src/app/biblioteca/layout.tsx` y `loading.tsx`, como los de Fitness, y
    `page.tsx` con la lista en solo lectura.
  - Barra de cuatro pestañas en `DESIGN.md` y `.impeccable/design.json`.
  - **Done when:** los tests prueban que `TABS` es exactamente `Hoy`, `Fitness`,
    `Biblioteca`, `Más`, que `/biblioteca` y lo que cuelgue de ella activan
    `biblioteca`, que `/bibliotecax` no, y que las pestañas de Fitness se comportan
    igual; `npm run build` lista `/biblioteca` y los dos endpoints.
- [x] **4. Añadir, editar y eliminar.**
  - `src/lib/library/row-saver.ts`: el guardado de una fila sin React ni DOM, con
    la petición inyectada (reglas abajo).
  - `src/components/biblioteca/BookList.tsx` y `BookRow.tsx`.
  - **Done when:** los tests de `row-saver` prueban la pausa al escribir, un envío
    a la vez, que lo último escrito gana, que un fallo conserva lo pendiente y el
    reintento lo envía, y que salir de la fila envía lo pendiente; y pasan
    `npm test`, `npm run lint` y `npm run build`.
- [x] **5. Aplicar la migración, con el sí del usuario.**
  - Enseñar el SQL y `prisma migrate status`. Preguntar. Solo con un sí:
    `npx prisma migrate deploy --config prisma7.config.ts`.
  - Si hay otra migración pendiente además de esta, parar y avisar.
  - **Done when:** `prisma migrate status` dice que la base está al día y una
    lectura de `Book` devuelve 0 filas. Sin el sí, el paso queda sin marcar.

## Comportamiento de la lista

**Fila**
- En el celular, dos líneas de 44 px: leído y título; debajo, autor, rating y
  eliminar. Desde `sm`, una sola línea de 44 px.
- Todo control mide al menos 44 px y los campos usan 16 px para que iOS no haga
  zoom. Los textos largos se cortan con puntos suspensivos y se leen completos al
  editar.
- Leído es un checkbox con la misma caja que Hoy. El título no se tacha: leído no
  es una tarea.
- Rating es un selector nativo: `—` (vacío) y de `0` a `10`; se muestra `8/10` o
  `—/10`.
- Cada control lleva una etiqueta accesible con el título, por ejemplo
  `Leído: Deep Work`.
- Los textos se muestran como texto plano de React, nunca como HTML.

**Orden y cabecera**
- Del más antiguo al más nuevo, así que lo nuevo queda al final, junto a la fila
  para añadir.
- Título "Libros" y debajo el conteo vivo: `12 libros · 5 leídos`,
  `1 libro · 1 leído`.
- Lista vacía: "Todavía no hay libros. Añade el primero." sobre la fila para
  añadir.

**Añadir**
- Fila final con título, autor y botón "Añadir"; Enter también envía. Leído y
  rating se ponen después, en su fila.
- Título en blanco: "El título no puede estar vacío", unido al campo, que recibe
  el foco. El aviso se va al escribir.
- Mientras envía, el botón se desactiva para no duplicar. Si falla, lo escrito se
  queda y sale el error. Si va bien, el libro aparece al final, los campos se
  vacían y el foco vuelve al título.

**Editar**
- Título y autor se guardan 600 ms después de dejar de escribir o al salir del
  campo; leído y rating, al instante.
- Los guardados de una fila van de uno en uno y juntan lo pendiente, para que una
  respuesta lenta no pise algo más nuevo. La respuesta nunca reescribe lo que
  estás escribiendo.
- Título en blanco: no se envía; la fila dice "El título no puede estar vacío"
  hasta que tenga texto. El servidor conserva el anterior. Los demás campos de la
  fila se siguen guardando.
- Si falla la red o el servidor, lo escrito se queda en pantalla y pendiente, con
  el error y un botón "Reintentar"; el siguiente cambio también lo envía.
- Un 404 (borrado desde otro dispositivo): "Libro no encontrado. Recarga la
  página.", sin reintento.
- Al desmontarse la fila se envía lo pendiente.

**Eliminar**
- El botón cambia la fila por "¿Eliminar «Deep Work»?" con "Sí, eliminar" y
  "Cancelar". El foco pasa a "Cancelar" y, al cancelar, vuelve al botón.
- Al confirmar, la fila sale cuando el servidor responde, el foco pasa a la lista
  y se descarta lo que tuviera pendiente. Un 404 cuenta como eliminado. Si falla,
  la fila sigue ahí con su error y sus cambios.

Los errores usan `role="alert"`.

## Files / areas

| Área | Archivos |
|---|---|
| Base | `prisma/schema.prisma`, `prisma/migrations/<fecha>_library_books/` |
| Lógica | `src/lib/validation/library.ts`, `src/lib/library/books.ts`, `src/lib/library/row-saver.ts` y sus tests |
| API | `src/app/api/library/books/route.ts`, `src/app/api/library/books/[id]/route.ts` |
| `/docs` | `src/lib/openapi/library.ts`, `document.ts`, `app-schemas.test.ts` |
| Acceso | `src/lib/auth/gate.test.ts` (solo el test) |
| Navegación | `src/lib/navigation.ts`, `navigation.test.ts`, `NavBar.tsx`, `SectionTabs.tsx`, `FitnessTabs.tsx` |
| Pantalla | `src/app/biblioteca/`, `src/components/biblioteca/` |
| Diseño | `DESIGN.md`, `.impeccable/design.json` |

## Data / contracts

**Modelo `Book`**

| Campo | Tipo | Notas |
|---|---|---|
| `id` | int, autoincremental | clave y orden de la lista |
| `title` | texto | obligatorio, 1 a 200 caracteres sin espacios en los extremos |
| `author` | texto, por defecto `""` | hasta 200; `""` significa sin autor |
| `read` | booleano, por defecto `false` | |
| `rating` | int, puede ser nulo | entero de 0 a 10; nulo significa sin rating |

- Se permiten libros repetidos y rating sin haber leído el libro: el plan no pide
  lo contrario.
- Los límites de texto son los de las actividades de Hoy.

**Endpoints** (sesión por cookie o Bearer)

`Book`: `{ "id", "title", "author", "read", "rating" }`

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/library/books` | - | `200 { "books": [Book] }`, por `id` ascendente |
| `POST /api/library/books` | `title`; opcionales `author`, `read`, `rating` | `201` + `Book` |
| `PATCH /api/library/books/[id]` | al menos uno de los cuatro campos | `200` + `Book` |
| `DELETE /api/library/books/[id]` | - | `200 { "ok": true }` |

| Status | `error` |
|---|---|
| 400 | `JSON inválido`, `El título debe ser texto`, `El título no puede estar vacío`, `El título no puede superar 200 caracteres`, `El autor debe ser texto`, `El autor no puede superar 200 caracteres`, `Leído debe ser verdadero o falso`, `El rating debe ser un entero de 0 a 10`, `No hay cambios que guardar` |
| 401 | el de siempre |
| 404 | `Libro no encontrado` (también con un id que no es un entero positivo válido para la columna) |
| 500 | `Error al leer los libros`, `Error al añadir el libro`, `Error al guardar el libro`, `Error al eliminar el libro` |

**Migración:** solo crea la tabla `Book`. Producción sigue con el código anterior
hasta el push, y una tabla de más no le afecta. En el despliegue, Vercel la
encontrará ya aplicada.

## Testing

- Unitarios: `library.test.ts` (validación), `books.test.ts` (Prisma simulado),
  `row-saver.test.ts` (con relojes simulados), `navigation.test.ts`,
  `gate.test.ts` y los de `openapi`.
- Al final, `npm test`, `npm run lint` y `npm run build`.
- No hay comando de tests de navegador. A mano, con la migración aplicada: añadir
  un libro, editarlo, recargar, ponerle rating y leído, y eliminarlo, en el
  celular y en la PC. Escribe en los datos reales, así que lo hace el usuario o se
  le pide permiso.

## Notes for the AI

- Leer en `node_modules/next/dist/docs/` lo que aplique a layouts y route handlers
  antes de escribirlos.
- La base local es la de producción. No usar `prisma migrate dev`, `migrate
  reset` ni `db push`; ningún comando con conexión antes del paso 5. Los tests
  nunca la tocan.
- Hasta aplicar la migración, `/biblioteca` falla al abrirla en local. Es lo
  esperado.
- Conservar el fin de línea de cada archivo; muchos son CRLF.
- `SectionTabs` y `row-saver` son comunes porque las otras dos listas de la 54
  tienen el mismo comportamiento. No añadir opciones que Libros o Fitness no usen.
- Commits y PR sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":12939,"specSha256":"7e68f9cd618b6499ce6ee59c56ab2bcb3bf7c1f846773851e81a2f00c0578769","branch":"refs/heads/feature/secci-n-y-libros","head":"38262818ae12c912b68f00569a40339f15d0dc60","baseRef":"refs/heads/master","baseCommit":"38262818ae12c912b68f00569a40339f15d0dc60","sourceTree":"2a91f961aa46885e8375ab704342f613b9f1fd0f","landing":"local-merge","absentOptional":[]} -->
