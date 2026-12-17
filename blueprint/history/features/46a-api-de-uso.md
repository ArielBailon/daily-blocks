# Feature: API de uso

**From build-plan:** feature 46a
**Build attempt:** 1
**Branch:** feature/api-de-uso
**Status:** verified

## Goal

The server stores and serves daily usage totals per device (phone and PC), app
and category, for today and the 7 previous days, never window titles or URLs:

- Phone (session) and PC (new upload-only `USAGE_PC_TOKEN`) upload a whole day
  with `PUT /api/usage/days/[date]/[device]`; the newest `measuredAt` wins.
- The phone reads one day of both devices with `GET /api/usage/days/[date]`.
- The PC uploads its ActivityWatch category rules with `PUT /api/usage/rules`;
  the phone reads them, or the defaults, with `GET /api/usage/rules`.
- `docs/mobile-api.md` documents the four routes for the Android repo
  (features 25b and 25c there).

46b (the PC upload script and the Windows task) is a separate feature.

## Requirements

Copied word for word from the user's feature 46 prompt (the contract source for
this spec) and from `blueprint/context/decisions.md`.

### Decisiones ya tomadas

- **Por dispositivo.** El celular y la PC se guardan y se muestran por
  separado, sin una suma combinada.
- **Rango.** Hoy y los 7 días anteriores.
- **Fecha.** El que mide manda la fecha del día que midió (`YYYY-MM-DD` en
  America/Guayaquil). El servidor la acepta solo si está entre hoy − 7 y hoy,
  con su propio reloj (`resolveToday`/`toDateKey`). Fuera de eso responde 400.
  - Es una excepción a la regla "el cliente nunca manda hoy". Aquí la fecha
    no dice qué día es hoy, sino a qué día pertenecen unos totales ya medidos.
  - Por qué: si el servidor pusiera la fecha, una subida cerca de la
    medianoche caería en el día equivocado.
- **Reemplazo completo.** Cada subida trae el día completo y reemplaza lo
  guardado de ese dispositivo y ese día, sin sumar.
- **`measuredAt`.** Cada subida trae el instante en que se midió. Si lo
  guardado ya es más nuevo, la subida no lo pisa: responde 200 con
  `stored: false`. Así una subida atrasada, por ejemplo de la cola sin red
  del celular, no deja totales viejos.
- **Cambios.** Los clientes suben solo si el día cambió desde la última
  subida, con una huella local. El servidor no necesita detectarlo.
- **Token de la PC.** Es la variable de entorno nueva `USAGE_PC_TOKEN`, al
  estilo de `API_READ_TOKEN`: mínimo 32 caracteres; si no existe, el token
  queda apagado. Solo abre dos rutas:
  - `PUT /api/usage/days/<fecha>/pc`
  - `PUT /api/usage/rules`

  Cualquier otra ruta o método con ese token responde 401. La sesión (cookie
  o Bearer) abre todas las rutas de uso.
- **Historial.** Sin trabajo de borrado: son 2 filas por día. El GET solo
  sirve la ventana de 8 días.

### Datos (Prisma)

Sigue el estilo de `DailyPlan`: la fecha es `@db.Date`, guardada como la
medianoche UTC del día del calendario.

```prisma
enum UsageDevice {
  PHONE
  PC
}

model UsageDay {
  id           Int         @id @default(autoincrement())
  device       UsageDevice
  date         DateTime    @db.Date
  totalSeconds Int
  unlocks      Int?        // solo PHONE
  apps         Json        // [{ name, seconds }]
  categories   Json        // [{ path: string[], seconds }]
  measuredAt   DateTime
  updatedAt    DateTime    @updatedAt

  @@unique([device, date])
}

model UsageRules {
  id        Int      @id @default(1)
  rules     Json     // [{ path: string[], regex, ignoreCase }]
  updatedAt DateTime @updatedAt
}
```

- Guardar en JSON es intencional: cada subida reemplaza el día entero y se lee
  entero. No hace falta una fila por app.
- La migración se crea con Prisma. Antes de correr cualquier comando contra
  una base real, pregúntame. Lo mismo antes de hacer push, porque
  `vercel-build` aplica las migraciones al desplegar.

### Rutas

En la URL el dispositivo es `phone` o `pc`. En la base es `PHONE` o `PC`.

**`PUT /api/usage/days/[date]/[device]`**

- Quién puede llamarla: la sesión, con los dos dispositivos. El token de la
  PC, solo con `device = pc`.
- Cuerpo:

  ```json
  {
    "measuredAt": "2026-12-16T22:41:05.000Z",
    "totalSeconds": 8521,
    "unlocks": 47,
    "apps": [{ "name": "YouTube", "seconds": 3100 }],
    "categories": [{ "path": ["Media", "Video"], "seconds": 3100 }]
  }
  ```

- Validación con zod, como `src/lib/validation/*`:
  - `date` es `YYYY-MM-DD`, entre hoy − 7 y hoy.
  - `measuredAt` es ISO 8601 con zona. No puede ser anterior al inicio de
    `date` en Guayaquil ni posterior a ahora + 5 min.
  - Los segundos son enteros entre 0 y 86 400.
  - `apps` tiene hasta 500 elementos, y cada `name` de 1 a 200 caracteres.
  - `categories` tiene hasta 500 elementos. Cada `path` tiene de 1 a 10
    partes, de 1 a 100 caracteres cada una.
  - `unlocks` es un entero entre 0 y 10 000 o `null`. Con `pc` debe ser
    `null` u omitirse.
- Respuesta 200:

  ```json
  { "date": "2026-12-16", "device": "phone", "stored": true, "updatedAt": "..." }
  ```

  `stored: false` cuando lo guardado tiene un `measuredAt` más nuevo. Por eso
  la llamada es idempotente.
- Errores con la forma de `docs/mobile-api.md`:
  - 400 con `{ error, field }`, por ejemplo `Fecha fuera de rango` o
    `Dispositivo inválido`.
  - 401.
  - 500 `Error al guardar el uso`.

**`GET /api/usage/days/[date]`** (solo sesión)

- `date` es `today` o una fecha dentro de la ventana.
- Respuesta:

  ```json
  {
    "date": "2026-12-16",
    "today": "2026-12-16",
    "serverNow": "2026-12-16T22:43:00.000Z",
    "phone": {
      "totalSeconds": 8521,
      "unlocks": 47,
      "apps": [],
      "categories": [],
      "measuredAt": "...",
      "updatedAt": "..."
    },
    "pc": null
  }
  ```

  - `apps` y `categories` van ordenados de mayor a menor.
  - Un dispositivo sin datos ese día es `null`.
  - `serverNow` sirve para el "actualizado hace N min".
- Errores: 400 `Fecha inválida` o `Fecha fuera de rango`; 500.

**`PUT /api/usage/rules`** (sesión o token de la PC)

- Cuerpo: `{ "rules": [{ "path": ["Work", "Programming"], "regex": "GitHub|Stack Overflow", "ignoreCase": true }] }`.
- Validación:
  - De 1 a 300 reglas.
  - `path` igual que en las categorías.
  - `regex` de 1 a 500 caracteres.
  - El servidor no compila las expresiones: el que las usa salta las
    inválidas.
- Responde `{ rules, updatedAt }`.

**`GET /api/usage/rules`** (solo sesión)

- Responde `{ "rules": [...], "source": "pc" | "default", "updatedAt": "..." | null }`.
- Sin fila, devuelve `DEFAULT_CATEGORIES` convertidas a esta forma, con
  `source: "default"`.

### Autorización

- Extiende `src/lib/auth/access.ts` y `gate.ts` para el token de la PC,
  con `safeEqual` como `readToken`, y su configuración en `config.ts`.
- La regla de método y ruta vive en `classifyRequest` o en una función
  hermana probada.
- Las rutas nuevas no entran en la API de lectura de `API_READ_TOKEN`.
- Revisa que el chequeo de `X-Client` (426) no bloquee al script de la PC,
  que no manda ese header.

### Documentación

- **`docs/mobile-api.md`:** sección "Tiempo de uso" con las cuatro rutas, sus
  cuerpos, errores y ejemplos, en el mismo commit. Cambia también la línea de
  arriba que dice que ActivityWatch queda fuera del documento. Esta sección
  es la fuente de los DTO de Kotlin de las features 25b y 25c del repo
  Android.
- **`docs/activitywatch.md`:** corrige "Nada de ActivityWatch se envía a
  Depth30 ni se guarda". Desde ahora se guardan los totales por app y
  categoría; los títulos y las URLs siguen sin salir de la PC.
- **`.env.example`:** si existe, agrega `USAGE_PC_TOKEN` documentado.

### Pruebas (vitest)

- La validación de los cuerpos, incluida la ventana de fechas en los bordes
  hoy − 7, hoy y mañana.
- La regla de `measuredAt`: lo más nuevo gana y la subida vieja responde
  `stored: false`.
- El gate:
  - El token de la PC abre solo sus dos `PUT`.
  - Con ese token, `phone`, el `GET` y cualquier otra ruta responden 401.
  - Si el token no está configurado, queda apagado.
- `GET /api/usage/rules` sin fila devuelve las reglas por defecto.

### Reglas

- No hagas commit, merge ni push sin preguntarme. Sin atribución de IA en los
  commits.
- No toques datos reales sin preguntarme: la base, la tarea programada ni
  las subidas al servidor desplegado.

## In scope

- **Schema and migration.** `UsageDevice`, `UsageDay` and `UsageRules` exactly
  as in Requirements, with one additive migration
  (`prisma/migrations/<timestamp>_usage_time/migration.sql`).
- **Validation** in `src/lib/validation/usage.ts` (zod), pure and tested:
  - The upload body, the `date` window, the `device` segment and the
    `measuredAt` bounds. The date and time checks take `today` and `nowMs` as
    arguments so tests control the clock.
  - The rules body.
- **Auth.**
  - `readAuthConfig` gains `usageToken`: `USAGE_PC_TOKEN` trimmed, kept only
    when it has at least `MIN_SECRET_LENGTH` (32) characters, else `null`
    (off).
  - `access.ts` gains `isUsageUpload(method, pathname)`, true only for `PUT`
    on `/api/usage/rules` or on `/api/usage/days/<one segment>/pc`.
  - `decideAccess` allows a Bearer equal to `usageToken` (`safeEqual`) only
    when `isUsageUpload` is true. Every other combination keeps today's
    result: `401` on `/api/*`, the login redirect on pages (see Open
    questions).
- **Service** in `src/lib/usage/`:
  - `days.ts`: save one day with the newest-`measuredAt` rule, atomically;
    load one date for both devices, sorted.
  - `rules.ts`: save the single row; read it, or the converted
    `DEFAULT_CATEGORIES` with `source: "default"`.
- **Routes** (Route Handlers, `force-dynamic`):
  - `src/app/api/usage/days/[date]/[device]/route.ts`: `PUT`
  - `src/app/api/usage/days/[date]/route.ts`: `GET`
  - `src/app/api/usage/rules/route.ts`: `GET` and `PUT`
- **Docs.**
  - `docs/mobile-api.md`: a "Tiempo de uso" section, an index entry, the top
    "Fuera de este documento" line, and the note that the usage `date` is the
    exception to "El servidor decide qué día es hoy".
  - `docs/activitywatch.md`: the corrected sentence.
  - `.env.example`: a documented `USAGE_PC_TOKEN`. The file exists.

## Out of scope

- 46b: `scripts/usage-upload.ts`, `buildQuery` without titles, fingerprints,
  the Windows task and its docs.
- Showing usage on the web, summing devices, per-title/site/URL detail, usage
  alerts, deleting old days, anything in the Android repo.
- Compiling or checking the rules' regexes on the server.
- `API_READ_TOKEN`: its behavior and its non-empty-only check stay as they are.
- The "Depth30" name elsewhere in `docs/activitywatch.md`; only the one
  sentence changes.
- `project-plan.md` §8 (env var list): user-owned. The missing
  `USAGE_PC_TOKEN` there is an overview open question.

## Build loop

- `workflow.stepReview: "feature"`: implement and verify each step, then show
  one feature-level review packet with the full diff and the done-when
  evidence.
- `workflow.checkpointCommits: "disabled"`: no checkpoint offers. `/complete`
  creates the single feature commit, after asking.
- No commit, merge, push or database command without asking first.

## Build steps

- [x] **1. Schema and migration file (offline).**
  - Add the enum and both models to `prisma/schema.prisma` exactly as in
    Requirements.
  - Preview the SQL with no database:
    `npx prisma migrate diff --config prisma7.config.ts --from-schema <HEAD
    schema copy in the scratchpad> --to-schema prisma/schema.prisma --script`.
  - Save that SQL as
    `prisma/migrations/<YYYYMMDDHHMMSS>_usage_time/migration.sql`.
  - Run `npx prisma generate` so the client has the new types.
  - Done when:
    - `npx prisma validate --config prisma7.config.ts` passes.
    - The SQL has `CREATE TYPE "UsageDevice"`, `CREATE TABLE "UsageDay"`,
      `CREATE TABLE "UsageRules"` and the unique index on `("device", "date")`,
      and no `DROP` or `ALTER`.
    - `npm test` still passes.
- [x] **2. Validation.** `src/lib/validation/usage.ts` and `usage.test.ts`.
  - Done when tests cover:
    - **`date`:**
      - hoy − 7 and hoy are accepted.
      - Mañana and hoy − 8 give `Fecha fuera de rango` (field `date`).
      - A bad format or an impossible date gives `Fecha inválida`.
    - **`device`:** `phone` and `pc` are accepted. Anything else, including
      `PC`, gives `Dispositivo inválido` (field `device`).
    - **`measuredAt`:**
      - With `Z` and with `-05:00` it is accepted.
      - Without a zone it is rejected.
      - Before the Guayaquil midnight of `date` it is rejected.
      - After now + 5 min it is rejected; exactly now + 5 min is accepted.
    - **Seconds:** 0 and 86 400 are accepted; −1, 86 401 and 1.5 are rejected.
    - **`apps`:** 500 items are accepted and 501 are rejected; `name` of 0 or
      201 characters is rejected.
    - **`categories`:** 500 items are accepted and 501 are rejected; a `path`
      of 0 or 11 parts is rejected; a part of 0 or 101 characters is
      rejected.
    - **`unlocks`:**
      - 0, 10 000 and `null` are accepted for `phone`; 10 001 is rejected.
      - With `pc`, a number is rejected, and `null` or omitted is accepted.
    - **Rules:**
      - 1 and 300 rules are accepted; 0 and 301 are rejected.
      - `regex` of 0 or 501 characters is rejected.
      - An invalid regex such as `(` is accepted.
- [x] **3. PC token in the gate.** `config.ts`, `access.ts`, `gate.ts`, with
  their tests.
  - Done when tests show, with a configured 32+ character token:
    - `PUT /api/usage/days/2026-12-16/pc` and `PUT /api/usage/rules` are
      `allow`.
    - Each of these is `unauthorized`:
      - `PUT /api/usage/days/2026-12-16/phone`
      - `GET /api/usage/days/2026-12-16`
      - `GET /api/usage/rules`
      - `GET /api/usage/days/2026-12-16/pc`
      - `PUT /api/presets/1`
      - `GET /api/days`
      - a wrong token
  - Also shown in tests:
    - A token under 32 characters, or an unset one, leaves the token off:
      the same `PUT` is `unauthorized`.
    - A session cookie or session Bearer opens every usage route.
    - `API_READ_TOKEN` opens none of them.
    - `isOutdatedClient(null, n)` stays `false`, so the script without
      `X-Client` passes the 426 check. This is already tested; add a case only
      if it is missing.
- [x] **4. Usage service.** `src/lib/usage/days.ts`, `rules.ts`, with tests
  that mock `@/lib/prisma` with an in-memory fake.
  - Saving a day uses `updateMany` with
    `where { device, date, measuredAt: { lte: incoming } }`.
    - When it updates no row, it tries `create`.
    - If `create` fails on the unique key (`P2002`), it retries `updateMany`
      once.
    - Still no row updated means `stored: false`.
    - The response's `updatedAt` comes from the row as it ends up.
  - Done when tests show:
    - The first upload stores the day.
    - A newer `measuredAt` replaces the whole day, so a missing app disappears
      and nothing is summed.
    - The same `measuredAt` stores again.
    - An older `measuredAt` gives `stored: false` and leaves the row
      unchanged.
    - Loading a date returns `phone` and `pc` separately, `null` when absent,
      with `apps` and `categories` sorted by `seconds` descending.
    - Rules with no row return `DEFAULT_CATEGORIES` as
      `{ path, regex, ignoreCase }` with `source: "default"` and
      `updatedAt: null`.
    - Saved rules return `source: "pc"`.
- [x] **5. Routes.** The three route files, using the pattern of
  `src/app/api/appearance/route.ts`.
  - The days `PUT` and the rules `PUT`:
    - `JSON inválido` for a body that is not JSON.
    - `{ error, field }` with the first issue's top-level key for every
      other 400.
    - `500 { error: "Error al guardar el uso" }`, and
      `Error al guardar las reglas` for rules.
  - The days `GET`:
    - `400 { error }` with `Fecha inválida` or `Fecha fuera de rango`.
    - `500 Error al leer el uso`.
  - The rules `GET`: `500 Error al leer las reglas`.
  - Done when:
    - `npm run build` passes.
    - `npm run lint` passes.
    - `npm test` passes.
- [x] **6. Docs.**
  - **`docs/mobile-api.md`:** "Tiempo de uso" with the four routes, bodies,
    responses, errors and an example each; the index entry; the top line no
    longer says ActivityWatch is out of the document; the
    `Fechas, horas y números` section notes the usage-date exception.
  - **`docs/activitywatch.md`:** the sentence states that daily totals per
    app and category are stored, and titles and URLs never leave the PC.
  - **`.env.example`:** `USAGE_PC_TOKEN` after `API_READ_TOKEN`, stating:
    - minimum 32 characters, with the same generator as `SESSION_SECRET`
    - unset means off
    - it opens only the two `PUT` routes
  - Done when every status code, message and limit in the docs matches the
    code and Requirements.
- [x] **7. Live check (only after a yes).** Skipped at the user's request
  (2026-12-16): the migration was not applied and no live request ran. The
  routes are verified only by the unit tests, the type check, lint and the
  build.
  - Ask before applying the migration
    (`npx prisma migrate deploy --config prisma7.config.ts`). `.env` points
    at the hosted Prisma Postgres, the only database, so applying the
    migration there is a change to real data.
  - After a yes, on `npm run dev`, exercise each case with `curl`:
    - session `PUT` phone
    - token `PUT` pc
    - token `PUT` phone → 401
    - an older `measuredAt` → `stored: false`
    - `GET` today
    - `GET` and `PUT` rules
  - If the user declines, record that only the unit tests and the build
    verified the routes.
  - Done when each case returns the documented status and body.

## Files / areas

- `prisma/schema.prisma`, `prisma/migrations/<ts>_usage_time/migration.sql`:
  new.
- `src/lib/auth/config.ts`, `access.ts`, `gate.ts`, with their `.test.ts`.
- `src/lib/validation/usage.ts`, `usage.test.ts`: new.
- `src/lib/usage/days.ts`, `rules.ts`, with tests: new.
- `src/app/api/usage/days/[date]/route.ts`,
  `src/app/api/usage/days/[date]/[device]/route.ts`,
  `src/app/api/usage/rules/route.ts`: new.
- `docs/mobile-api.md`, `docs/activitywatch.md`, `.env.example`.
- Reused, not changed:
  - `src/lib/date.ts`: `resolveToday`, `toDateKey`, `parseDateKey`,
    `zonedTimeToUtc`
  - `src/lib/auth/session.ts`: `safeEqual`
  - `src/lib/activitywatch/categories.ts`: `DEFAULT_CATEGORIES`
  - `src/lib/fitness/http.ts`: `jsonError`
  - `src/lib/prisma`
  - `src/lib/client-version.ts`
  - `src/proxy.ts`, whose comment gains a mention of the usage token

## Data / contracts

- **Dates.**
  - `date` is stored as UTC midnight of the calendar day (`parseDateKey`).
  - The window is `[today − 7, today]` from `resolveToday()`, inclusive at
    both ends.
  - The `measuredAt` lower bound is `zonedTimeToUtc(date, 0)`; the upper bound
    is `nowMs + 300 000` ms, inclusive.
- **Stored JSON.**
  - `apps`: `[{ name, seconds }]`.
  - `categories`: `[{ path, seconds }]`.
  - `rules`: `[{ path, regex, ignoreCase }]`.
  - Values are stored as validated. Unknown keys are stripped (zod's default),
    not rejected, so a newer client never breaks an older server. `ignoreCase`
    is a required boolean (see Open questions).
- **Instants in responses** (`measuredAt`, `updatedAt`, `serverNow`): ISO 8601
  in UTC.
- **The newest `measuredAt` wins.**
  - Stored `measuredAt` > incoming: `stored: false`. Equal or older: the
    upload replaces the row.
  - The update is one conditional `updateMany` plus `create`, with a retry on
    `P2002`. Two simultaneous uploads therefore never leave the older one
    stored.
- **The `device` segment.** Lowercase `phone` maps to `PHONE` and `pc` to
  `PC`. In the `PUT` response the device keeps the URL form.
- **Error messages** not fixed by Requirements are chosen here and documented
  in `mobile-api.md`:
  - `JSON inválido`
  - `Fecha inválida`
  - `measuredAt inválido`, `measuredAt fuera de rango`
  - `Segundos inválidos`
  - `Demasiadas apps`, `Nombre de app inválido`
  - `Demasiadas categorías`, `Categoría inválida`
  - `Desbloqueos inválidos`, `Desbloqueos solo aplica al celular`
  - `Debe haber de 1 a 300 reglas`, `Regla inválida`
  - `Error al leer el uso`, `Error al guardar las reglas`,
    `Error al leer las reglas`
- **Who can call each route.** Enforced only in the proxy gate. Routes do not
  re-check the caller, as with the other protected routes.

## Testing

`npm test` (Vitest) is the gate for steps 2-4, and step 5 adds build and lint.
The baseline before this feature is 63 files and 745 tests, all passing.
There is no Verify command or browser harness. The live check is step 7, only
with permission.

## Notes for the AI

- This Next.js has breaking changes. For anything route-handler specific,
  read `node_modules/next/dist/docs/` before writing it. Copy
  `RouteContext<"/api/...">` and `await ctx.params` from
  `src/app/api/days/[date]/route.ts`.
- Follow `src/app/api/appearance/route.ts` for `PUT` parsing and
  `{ error, field }`.
- Follow `src/lib/appearance/settings.ts` for the single-row upsert on
  `id: 1`.
- Never log request bodies or tokens.
- Do not run `prisma migrate dev`, `migrate reset` or `db push`, or any
  command that reaches the database, without a yes.

## Open questions

Resolved: the spec was approved with each proposed default below.

1. **The PC token on a page that is not an API route.** For example
   `GET /hoy` with the token. The requirement says "Cualquier otra ruta o
   método con ese token responde 401".
   - Today, every rejected request to a page redirects to `/login`, and only
     `/api/*` answers 401.
   - Proposed: keep that redirect for pages. Every `/api/*` route other than
     the two `PUT`s answers 401.
2. **"Al estilo de `API_READ_TOKEN`: mínimo 32 caracteres".** In the code,
   `API_READ_TOKEN` only needs to be non-empty; the 32-character minimum
   belongs to `SESSION_SECRET`.
   - Proposed: `USAGE_PC_TOKEN` requires 32 or more characters, using
     `MIN_SECRET_LENGTH`. `API_READ_TOKEN` stays unchanged.
3. **`ignoreCase` in each rule.** The prompt lists the field but not its
   validation.
   - Proposed: a required boolean. The PC script always sends it, and so does
     `GET`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":22208,"specSha256":"aeced018a06a425c593a66966c23af61eb513153d88b4d68a201bd48fff1db29","branch":"refs/heads/feature/api-de-uso","head":"fc65065b24e509c8d0d287a24e936f63c0370b5f","baseRef":"refs/heads/master","baseCommit":"fc65065b24e509c8d0d287a24e936f63c0370b5f","sourceTree":"bbd38275f5903a6c1e87193d6a24c0d71a2ebaf1","landing":"local-merge","absentOptional":[]} -->
