# Feature: Resources

**From build-plan:** feature 54c
**Build attempt:** 1
**Branch:** `feature/resources`
**Status:** verified

## Goal

Biblioteca gana su tercera y última pestaña, Resources: una lista de links con su
tipo, pensada para guardar rápido. Pegas el link, eliges el tipo y listo. Cada
link se abre en una pestaña nueva y se edita o elimina en la misma lista.

## Requirements

Del build plan (54 y 54c), palabra por palabra:

> Biblioteca - sección nueva en la barra inferior, que queda en Hoy ·
> Fitness · Biblioteca · Más. Base de conocimiento con tres pestañas
> arriba, como Fitness: Libros, Entertainment y Resources. Cada una es una
> lista con CRUD completo: fila para añadir al final, edición en la misma
> fila con guardado automático y eliminar con confirmación. Filas y líneas
> de `DESIGN.md` (mundo A), cómoda en el celular. Cada lista tiene su
> tabla (migración aditiva) y sus endpoints, documentados en `/docs`.

> 54c. Resources - link y tipo (Estudio, Guía, Artículo, Otro), los dos
> obligatorios. Pensada para guardar rápido: pegar el link, elegir
> tipo y listo. Solo acepta links `http` y `https`, y se abren en una
> pestaña nueva.

De `decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).
- [54c] Resources, propuestas de la spec, aprobadas al ejecutar `/implement` sin cambios: se guarda con el botón «Añadir», no al elegir el tipo; un link sin `http://` o `https://` se rechaza, no se completa; hasta 2048 caracteres; se permiten links repetidos (2026-12-24).

De `project-overview.md`:

- Local development uses the production database: 54's migrations only add tables and each one is applied after the user says yes.

## In scope

- Enum `ResourceType`, tabla `Resource` y su migración aditiva.
- `GET` y `POST /api/library/resources`, `PATCH` y `DELETE
  /api/library/resources/[id]`, documentados en `/docs`.
- Pestaña Resources en Biblioteca, después de Entertainment, y su pantalla
  `/biblioteca/resources`.
- Que la fila común admita un campo principal que no sea el título, sin cambiar
  cómo funcionan Libros y Entertainment.
- Mencionar Biblioteca en `README.md`, `AGENTS.md` y `PRODUCT.md`, aplazado desde
  la 54a.

## Out of scope

- Título, notas, etiquetas, vista previa, icono del sitio o leer la página del link.
- Avisar de links repetidos o comprobar que el link responde.
- Completar un link sin `http://` o `https://`: se rechaza, no se adivina.
- Buscar, filtrar por tipo, ordenar a mano o paginar. Compartir desde otra app.
- Editar la lista de tipos desde la app.
- Cambios de comportamiento o de aspecto en Libros y Entertainment.
- La app Android y `docs/mobile-api.md`. `API_READ_TOKEN` no abre la Biblioteca.
- La 51b y el push a `origin`.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

Hay una parada obligatoria: el paso 5 aplica la migración en la base de
producción y espera el sí del usuario.

## Build steps

- [x] **1. Tabla, validación y operaciones.**
  - `prisma/schema.prisma`: enum `ResourceType` y modelo `Resource` (ver Data /
    contracts).
  - Migración escrita sin tocar la base: `prisma migrate diff` desde el schema de
    `HEAD` al nuevo, con `--script`, guardada en
    `prisma/migrations/<fecha>_library_resources/migration.sql`. Después,
    `prisma generate`.
  - `src/lib/library/resource-types.ts`: valores y etiquetas, con el patrón de
    `entertainment-types.ts`.
  - `src/lib/library/link.ts`: `linkError(text)`, que devuelve el mensaje de error
    de un link o `null`. Sin Zod ni Prisma, para que el navegador y el servidor
    usen la misma regla.
  - `src/lib/validation/library.ts`: `createResourceInput` y `updateResourceInput`.
  - `src/lib/library/resources.ts`: `listResources`, `createResource`,
    `updateResource` y `deleteResource`, con `isMissingRow`.
  - **Done when:** el SQL solo tiene un `CREATE TYPE "ResourceType"` y un
    `CREATE TABLE "Resource"`; los tests prueban que las etiquetas son exactamente
    `Estudio`, `Guía`, `Artículo`, `Otro`, en ese orden; que faltar link o tipo se
    rechaza; un tipo desconocido; que se aceptan `http://` y `https://`, también en
    mayúsculas; que se rechazan `javascript:`, `data:`, `ftp:`, `mailto:`, un link
    sin esquema, `https://` solo y un link con espacios dentro; el límite de 2048;
    un `PATCH` sin campos; y, con Prisma simulado, el id que ya no existe.
- [x] **2. Endpoints y `/docs`.**
  - `src/app/api/library/resources/route.ts` y `[id]/route.ts`, con el patrón de
    `/api/library/entertainment`.
  - Los cuatro endpoints en `src/lib/openapi/library.ts`, en la etiqueta
    "Biblioteca", y su comparación de tipos en `app-schemas.test.ts`.
  - **Done when:** pasan `coverage.test.ts`, `document.test.ts` y
    `app-schemas.test.ts`, los endpoints que escriben llevan el aviso "Cambia
    datos reales" y `gate.test.ts` prueba que `/api/library/resources` da
    `unauthorized` con `API_READ_TOKEN`.
- [x] **3. Fila común con otro campo principal, sin cambiar las otras listas.**
  - `useListRow` en `ListRow.tsx` recibe qué campo es el principal y la función que
    dice su error. Hoy los dos están fijos: `title` y "El título no puede estar
    vacío".
  - Con un error, el campo no se envía, `ListRow` muestra el mensaje y las
    etiquetas usan el valor inicial, como ahora con el título en blanco.
  - **Done when:** en el diff, Libros y Entertainment conservan textos, etiquetas
    accesibles, clases y URL; pasan los tests y el lint.
- [x] **4. Pantalla, pestaña y documentos.**
  - `LIBRARY_TABS` añade `{ href: "/biblioteca/resources", label: "Resources" }`
    después de Entertainment.
  - `src/app/biblioteca/resources/page.tsx`, como la de Entertainment. El layout y
    el `loading.tsx` de Biblioteca ya la cubren.
  - `ResourceList.tsx` y `ResourceRow.tsx` (ver Comportamiento de la lista).
  - `README.md`, `AGENTS.md` ("What this is") y `PRODUCT.md` (propósito y contexto
    de uso): una mención corta de Biblioteca y sus tres listas en cada uno.
  - **Done when:** los tests prueban que `LIBRARY_TABS` es exactamente `Libros`,
    `Entertainment`, `Resources`, que `/biblioteca/resources` activa su pestaña y
    que la barra sigue marcando Biblioteca; en el código, el enlace de abrir lleva
    `target="_blank"` y `rel="noopener noreferrer"`, y no tiene `href` con un link
    inválido; `npm run build` lista `/biblioteca/resources` y los dos archivos de
    endpoints; pasan `npm test`, `npm run lint` y `npm run build`.
- [x] **5. Aplicar la migración, con el sí del usuario.**
  - Enseñar el SQL y `prisma migrate status`. Preguntar. Solo con un sí:
    `npx prisma migrate deploy --config prisma7.config.ts`.
  - Si hay otra migración pendiente además de esta, parar y avisar.
  - **Done when:** `prisma migrate status` dice que la base está al día y una
    lectura de `Resource` devuelve 0 filas. Sin el sí, el paso queda sin marcar.

## Comportamiento de la lista

Todo lo que no se nombra aquí es igual que en Libros y Entertainment
(`blueprint/history/features/54a-secci-n-y-libros.md` y `54b-entertainment.md`,
"Comportamiento de la lista"): 44 px por control, campos a 16 px, guardado a los
600 ms o al salir del campo, selectores al instante, un envío a la vez,
"Reintentar", aviso de 404 sin reintento, orden del más antiguo al más nuevo,
foco, `role="alert"` y refresco tras cada cambio guardado.

**Fila**
- En el celular, dos líneas de 44 px: abrir y link; tipo y eliminar. Desde `sm`,
  una sola línea: abrir, link, tipo y eliminar.
- Abrir es un enlace con icono, en el sitio donde las otras listas tienen la
  casilla. Abre en una pestaña nueva el link que se ve en la fila. Con un link
  inválido en pantalla queda apagado, sin destino.
- El link es un campo de tipo `url`, editable. Si no cabe, se corta con puntos
  suspensivos. No lleva `maxLength`: cortaría en silencio un link pegado y lo
  dejaría roto; si es largo de más, se avisa.
- Tipo es un selector nativo con `Estudio`, `Guía`, `Artículo` y `Otro`, sin opción
  vacía.
- Etiquetas accesibles con el link: `Abrir: https://...`, `Link: https://...`,
  `Tipo: https://...`, `Eliminar: https://...`. La de abrir añade
  "(pestaña nueva)".
- Un link inválido no se envía: la fila muestra su error hasta que se corrija y el
  servidor conserva el anterior.

**Cabecera**
- Título "Resources" y el conteo vivo: `12 links`, `1 link`.
- Lista vacía: "Todavía no hay links. Añade el primero." sobre la fila para añadir.

**Añadir**
- Fila final con link, tipo y botón "Añadir"; Enter en el link también envía.
- El tipo empieza sin elegir ("Tipo") y vuelve a quedar así tras añadir, como en
  Entertainment.
- Link vacío o inválido: su mensaje (ver Data / contracts). Tipo sin elegir: "Elige
  un tipo". Cada aviso va unido a su campo y se va al cambiarlo. Si fallan los dos,
  salen los dos y el foco va al link.
- Si va bien, la fila nueva aparece al final, los campos se vacían y el foco vuelve
  al link, listo para pegar otro.

**Eliminar**
- "¿Eliminar «https://...»?" con "Sí, eliminar" y "Cancelar".

## Files / areas

| Área | Archivos |
|---|---|
| Base | `prisma/schema.prisma`, `prisma/migrations/<fecha>_library_resources/` |
| Lógica | `src/lib/library/resource-types.ts`, `link.ts`, `resources.ts`, `src/lib/validation/library.ts` y sus tests |
| API | `src/app/api/library/resources/route.ts`, `src/app/api/library/resources/[id]/route.ts` |
| `/docs` | `src/lib/openapi/library.ts`, `app-schemas.test.ts` |
| Acceso | `src/lib/auth/gate.test.ts` (solo el test) |
| Navegación | `src/lib/navigation.ts`, `navigation.test.ts` |
| Pantalla | `src/app/biblioteca/resources/page.tsx`; en `src/components/biblioteca/`: `ResourceList.tsx`, `ResourceRow.tsx`, `ListRow.tsx`, `BookRow.tsx` y `EntertainmentRow.tsx` |
| Documentos | `README.md`, `AGENTS.md`, `PRODUCT.md` |

## Data / contracts

**Enum `ResourceType`**

| Valor | Etiqueta |
|---|---|
| `STUDY` | Estudio |
| `GUIDE` | Guía |
| `ARTICLE` | Artículo |
| `OTHER` | Otro |

**Modelo `Resource`**

| Campo | Tipo | Notas |
|---|---|---|
| `id` | int, autoincremental | clave y orden de la lista |
| `link` | texto | obligatorio, 1 a 2048 caracteres sin espacios en los extremos |
| `type` | `ResourceType` | obligatorio, sin valor por defecto |

- El link se guarda como se escribió, sin normalizarlo. Se permiten repetidos.

**Regla del link**, en el navegador y en el servidor. Se quitan los espacios de los
extremos y se mira en este orden:

| Caso | Mensaje |
|---|---|
| Vacío | `El link no puede estar vacío` |
| Más de 2048 caracteres | `El link no puede superar 2048 caracteres` |
| No empieza por `http://` o `https://` (sin distinguir mayúsculas), tiene espacios o saltos de línea dentro, o `new URL` lo rechaza | `El link debe ser una dirección http:// o https://` |

La regla impide guardar un `javascript:` que se ejecutaría al abrirlo.

**Endpoints** (sesión por cookie o Bearer)

`Resource`: `{ "id", "link", "type" }`

| Ruta | Entrada | Respuesta |
|---|---|---|
| `GET /api/library/resources` | - | `200 { "resources": [Resource] }`, por `id` ascendente |
| `POST /api/library/resources` | `link`, `type` | `201` + `Resource` |
| `PATCH /api/library/resources/[id]` | al menos uno de los dos campos | `200` + `Resource` |
| `DELETE /api/library/resources/[id]` | - | `200 { "ok": true }` |

| Status | `error` |
|---|---|
| 400 | `JSON inválido`, `El link debe ser texto` (también si falta), los tres de la regla del link, `Tipo inválido` (también si falta), `No hay cambios que guardar` |
| 401 | el de siempre |
| 404 | `Link no encontrado` (también con un id que no es un entero positivo válido para la columna) |
| 500 | `Error al leer los links`, `Error al añadir el link`, `Error al guardar el link`, `Error al eliminar el link` |

**Migración:** solo crea el tipo y la tabla. La versión publicada no los usa. En el
despliegue, Vercel la encontrará ya aplicada.

## Testing

- Unitarios: `link.test.ts`, `resource-types.test.ts`, `resources.test.ts` (Prisma
  simulado), `library.test.ts`, `navigation.test.ts`, `gate.test.ts` y los de
  `openapi`. Los de `row-saver`, `books` y `entertainment` siguen igual.
- Al final, `npm test`, `npm run lint` y `npm run build`, los tres a la vez.
- Estado de partida (2026-12-24, `master` en `2ca5b27`): pasan los 1128 tests, el
  lint y el build.
- No hay comando de tests de navegador. A mano, con la migración aplicada: pegar un
  link, elegir tipo, añadir, abrirlo, cambiarlo, recargar y eliminar, en el celular
  y en la PC; y repetir lo básico en Libros y Entertainment, porque la fila común
  cambia. Escribe en los datos reales, así que lo hace el usuario o se le pide
  permiso.

## Notes for the AI

- La base local es la de producción. No usar `prisma migrate dev`, `migrate
  reset` ni `db push`; ningún comando con conexión antes del paso 5. Los tests
  nunca la tocan.
- Hasta aplicar la migración, `/biblioteca/resources` falla al abrirla en local. Es
  lo esperado. Las otras dos listas siguen funcionando.
- `npm test` falla entero ("failed to find the runner") si la terminal está en `c:`
  con minúscula. Entrar antes en la carpeta con `C:` en mayúscula.
- El link se muestra como texto plano de React y solo llega a un `href` después de
  pasar `linkError`.
- `AGENTS.md` está en LF; los demás archivos de este trabajo, en CRLF. Conservar el
  de cada uno.
- Commits y PR sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":14006,"specSha256":"26e3d066d8f00a8a9ee3c5e8f37d386bd71bea0e023940d951c8bdd019d9f629","branch":"refs/heads/feature/resources","head":"2ca5b2722cebf828e368f45d277c05530443548e","baseRef":"refs/heads/master","baseCommit":"2ca5b2722cebf828e368f45d277c05530443548e","sourceTree":"a516e7fb9438a754c0090e08b042986925971871","landing":"local-merge","absentOptional":[]} -->
