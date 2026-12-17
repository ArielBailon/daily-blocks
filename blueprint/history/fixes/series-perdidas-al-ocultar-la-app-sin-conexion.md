# Fix: Series perdidas al ocultar la app sin conexión

**Type:** Fix
**Status:** verified
**Branch:** fix/series-perdidas-al-ocultar-la-app-sin-conexion
**Fixes:** F-08, F-18, F-09

## The problem

El autoguardado del entreno pierde series cuando la app pasa a segundo plano
sin red.

- `saveOnExit` en `src/components/fitness/useSessionAutosave.ts:182` vacía
  `pending.current`, manda un solo PATCH con `keepalive` e ignora el resultado:
  ni un error de red ni una respuesta 4xx/5xx devuelven los valores a la cola.
- `flush` sí los devuelve cuando falla, así que el mensaje "Sin conexión. Los
  cambios se guardarán al reintentar." deja de ser cierto en cuanto se bloquea
  el teléfono.
- `finish()` en `ActiveWorkout.tsx` llama a `flush()`, que responde `true`
  porque no queda nada pendiente, y la sesión se cierra sin esas series. La
  pantalla las mostraba con ✓ hasta el final.

Reproducido en la auditoría con el hook real y `fetch` simulado: 3 series del
ejercicio 101 sin red, bloqueo, vuelve la red, 2 series del 102. El servidor
termina solo con las del 102.

Hay un segundo fallo en el mismo camino. Si la app se oculta mientras un
guardado está en vuelo, la salida manda otro en paralelo. Si el primero falla
después, `flush` repone su valor viejo y el siguiente guardado lo escribe encima
del nuevo.

Encontrado al implementar, también en `useSessionAutosave.ts` y **con conexión**:
`flush()` sin nada pendiente dejaba la cola bloqueada. El `finally` ponía
`runner.current = null` antes de que se asignara la promesa, así que quedaba una
promesa ya terminada y ningún guardado posterior salía, aunque `flush()`
respondiera `true`. Ocurría al guardar el estado del día, activar el retorno o
añadir, quitar o sustituir un ejercicio sin ediciones pendientes. Desde ahí, las
series solo se enviaban al ocultar la app, y lo hecho después de la última vez se
perdía al terminar. Reproducido con el hook original.

`src/components/ajustes/TrainingSettingsCard.tsx:80` repite el patrón de vaciar
antes de confirmar, tanto al salir como en su `flush`.

**F-18 (introducido por el paso 1).** Un guardado da por confirmado todo valor
igual al que envió, aunque la copia de salida haya escrito otro en medio. Con
marcar, desmarcar, ocultar y volver a marcar el cardio dentro de una misma
petición, el servidor se queda con el valor contrario al de la pantalla.

**F-09 (añadido a esta rama por decisión del usuario).** La descarga es de -10 %
para toda la semana, pero el peso base es el de la última sesión, también si ya
fue de descarga. Un ejercicio repetido en la semana baja cada vez más: 40, 35,
30, 25 y 20 kg con escalón de 5 kg. Después, el motor lee esas sesiones como
historial normal y marca el ejercicio como estancado. El retorno tiene la misma
causa: 40 kg da 30, 25 y 25 kg en vez de 30, 35 y 40 kg.

## Requirements

- Decisión de 34d (2026-12-01): "deload = −10 % weight at repMin and half the
  sets".
- Decisión del 2026-12-17: en el modo retorno, las tres sesiones (85 %, 90 % y
  100 %) se calculan sobre el peso de antes de la pausa.

## The fix

**Regla única:** un cambio sale de la cola solo cuando el servidor confirma ese
mismo valor. Enviar no vacía nada, y un fallo no tiene que reponer nada.

- **Cola sin React.** La lógica de la cola pasa del hook a
  `src/lib/fitness/autosave.ts`, con el envío inyectado, para probarla sin DOM.
  Es el mismo criterio que ya usa `wake-lock.ts`. El hook conserva su API
  (`status`, `error`, `queue`, `flush`, `structural`, `dropExercise`), los
  listeners y los mensajes, y `ActiveWorkout.tsx` no cambia.
- **Confirmar.** Tras un éxito se quitan solo las claves cuyo valor sigue siendo
  el enviado (por ejercicio, por nota y por campo de caminata). Lo editado
  mientras tanto se queda y sale en la siguiente vuelta.
- **Ocultar, cerrar o desmontar:**
  - Sin guardado en vuelo: es un `flush` normal con `keepalive`, y si falla todo
    sigue en la cola.
  - Con un guardado en vuelo: se manda una copia de respaldo con `keepalive` y
    todo lo no confirmado. No confirma nada. La cola espera a que termine y
    vuelve a enviar en orden, de modo que el último valor escrito es siempre el
    más nuevo.
- **Volver a la app.** Al pasar a `visible`, si queda algo, se reintenta sin
  esperar a otra edición.
- **Ajustes de entrenamiento.** Misma regla, dentro de la tarjeta: con un error
  de red o 5xx los valores se conservan para el siguiente intento. Con un 4xx se
  descartan como hoy, para que un valor rechazado no bloquee a los demás.

- **Confirmar con una copia de por medio (F-18).** Si durante un guardado salió
  una copia, ese guardado no confirma nada y la cola reenvía todo cuando la copia
  termina.
- **Descarga (F-09).** Las sesiones con fecha dentro de una semana de descarga no
  cuentan como historial de progresión. Así, toda la semana parte del mismo peso
  y la siguiente sigue donde estaba. Se aplica en los tres sitios que arman ese
  historial: el entreno (`sessions.ts`), el estado de la rutina
  (`routine-status.ts`) y el resumen (`session-summary.ts`).
- **Retorno (F-09).** El historial marca las sesiones de retorno, y el porcentaje
  se aplica a la más reciente que no lo sea.

**No debe romper:**

- La espera de 600 ms y un solo guardado a la vez con la app visible.
- `structural` espera a los cambios pendientes y no se envía si fallan.
- `finish()` no cierra la sesión mientras el guardado falle.
- Los textos de error actuales y el contrato del PATCH, sin cambios de API ni
  de esquema.

**Fuera de alcance:**

- Guardar la cola en el dispositivo. Si el sistema mata la app sin que haya
  vuelto la red, esos cambios se pierden igual que hoy; el proyecto no incluye
  edición offline en la web.
- F-12 (transacción de `updateDraft`) y F-19 (límite de tiempo del guardado).
- Corregir pesos de sesiones ya guardadas.
- Las rebajas por codo o por estado muy bajo, que siguen partiendo de la última
  sesión.

**Suposiciones:**

- Un 400/404/409 en el entreno se sigue conservando y reintentando, como hace
  hoy `flush`.
- "Anterior" en el entreno y `lastSession` en la API siguen mostrando la última
  sesión real, también si fue de descarga.
- Un ejercicio que solo se ha hecho en descarga cuenta como primera vez.
- Las sesiones de retorno siguen contando para la progresión normal posterior,
  como hasta ahora.
- Cancelar una descarga en curso borra la semana, así que las sesiones ya hechas
  en ella vuelven a contar como normales.
- El reintento se engancha a `visibilitychange`, no al evento `online`: con la
  app abierta, la próxima edición o "Terminar" ya reenvían lo pendiente.

## Build steps

- [x] **1. Autoguardado del entreno.** Crear `src/lib/fitness/autosave.ts` y
      `autosave.test.ts`, y hacer que `useSessionAutosave.ts` los use.
      - Escribir primero el test del fallo y verlo fallar con el comportamiento
        actual.
      - Done when pasan estos casos:
        1. Guardado sin red, app oculta sin red, vuelve la red y se edita otro
           ejercicio: llegan las series de los dos.
        2. Igual, pero al volver a la app sin editar nada: llegan las series.
        3. Sin red, `flush` responde `false` también después de ocultar la app
           (así `finish()` no cierra la sesión).
        4. App oculta con un guardado en vuelo que luego falla: el valor final
           en el servidor es el más nuevo.
        5. Una edición hecha durante un guardado exitoso se envía después, y no
           se reenvía lo ya confirmado.
        6. Un ejercicio quitado durante un guardado fallido no vuelve a la cola.
        7. Notas y campos de caminata se conservan tras un fallo, sin pisar
           valores más nuevos.
        8. Un `flush` sin nada pendiente no bloquea los guardados siguientes.
      - Done when `npm test`, `npm run lint` y `npx tsc --noEmit` pasan.
- [x] **2. Ajustes de entrenamiento.** Aplicar la regla en
      `TrainingSettingsCard.tsx`.
      - Done when, sin red, cambiar un valor y ocultar la pestaña lo conserva, y
        al recuperar la red el siguiente cambio guarda los dos.
      - Done when un valor rechazado con 400 no impide guardar otro campo.
- [x] **3. Copia de salida que pisa un valor (F-18).** Corregir `autosave.ts`.
      - Done when un test con la secuencia del cardio falla antes y pasa después.
      - Done when la simulación de 20 000 secuencias acaba con 0 resultados mal.
- [x] **4. Peso base de descarga y retorno (F-09).** Cambiar
      `progression.ts`, `modifiers.ts`, `deload.ts`, `sessions.ts`,
      `routine-status.ts`, `session-summary.ts` y `docs/fitness-api.md`.
      - Done when un test con un ejercicio entrenado cuatro veces en una semana
        de descarga da 35 kg las cuatro desde 40 kg (escalón 5), y la sesión
        siguiente parte de 40 kg y no queda estancada.
      - Done when un test de retorno desde 40 kg, con el ejercicio en las tres
        sesiones, da 30, 35 y 40 kg.
      - Done when los tests que ya existían de retorno y descarga pasan sin
        cambios.

## Verify

1. `npm test`, con los casos del paso 1. En esta máquina hay que lanzarlo desde
   una ruta con `C:` en mayúscula: con `c:` Vitest no encuentra su runner.
2. En tu Chrome, en una pestaña nueva y con DevTools en "Offline", sobre un
   entreno en curso:
   - Marca una serie y espera el mensaje "Sin conexión".
   - Cambia de pestaña, vuelve y desactiva "Offline".
   - Cambia otra vez de pestaña y vuelve: el mensaje desaparece. Al recargar, la
     serie sigue marcada.
3. Lo mismo en Ajustes, con un descanso por defecto.

Los puntos 2 y 3 escriben datos reales: pedir permiso antes, y dejar el entreno
y el ajuste como estaban.

**Resultado (2026-12-17):**

- Antes del arreglo fallaban 8 de los 13 tests de `autosave.test.ts`; ahora
  pasan, junto con el de F-18, que también fallaba antes.
- F-18: la simulación de 20 000 secuencias pasa de 12 resultados mal a 0.
- F-09: los tests daban 35, 30, 25, 20 (descarga) y 30, 25, 25 (retorno) antes
  del arreglo; ahora 35 las cuatro veces y 30, 35, 40.
- El filtro de descarga de `sessions.ts` devuelve las mismas sesiones que la
  regla pura, comprobado con lecturas en la base de datos y semanas simuladas.
  No hay descargas ni retornos registrados todavía.
- `npm test`: 67 archivos, 893 tests. `npx tsc --noEmit`, `npm run lint` y
  `npm run build`: sin errores.
- Paso 2: la tarjeta real, con React y la red simulados, conserva los valores
  tras un fallo de red y un 500, y un 400 no bloquea otro campo. Sin test en el
  repo.
- Puntos 2 y 3 (navegador): no ejecutados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":10633,"specSha256":"1564d14b008f2768f5255d053db7b9f7564c0285cd275d0ffceba63c26eae295","branch":"refs/heads/fix/series-perdidas-al-ocultar-la-app-sin-conexion","head":"acec7970e0856671818aedbb9a9e2ca87ae43f8a","baseRef":"refs/heads/master","baseCommit":"acec7970e0856671818aedbb9a9e2ca87ae43f8a","sourceTree":"506c9b4b71c200d227d415462c44d9739eee0b18","landing":"local-merge","absentOptional":[]} -->

## Findings

### series-perdidas-al-ocultar-la-app-sin-conexion/F-02 [P3] invalid - Foreign-key columns have no indexes

**File:** prisma/schema.prisma:27
**Found:** 2026-09-22 by /audit (scope: current; lens: performance)
**Why it matters:** PostgreSQL does not index foreign-key columns automatically,
and Prisma does not add them for this provider. The applied migration confirms it:
`prisma/migrations/20260922152321_init/migration.sql:52` creates only
`DailyPlan_date_key`, so `TemplateTask.templateId` (schema line 27),
`TemplateRecurrence.templateId` (line 36), `DailyPlan.templateId` (line 43), and
`DailyTask.dailyPlanId` (line 51) are unindexed. Every relation read that later
features will run (loading a plan's tasks, a template's tasks) and every
`ON DELETE CASCADE`/`SET NULL` parent delete scans the child table. Marked
unverified because there is no profiling evidence and no query code exists yet:
for a single-user planner these tables stay small enough that a sequential scan
is likely faster than an index lookup, so this is a scale-dependent lead rather
than a confirmed defect. It is recorded so the decision is deliberate rather than
accidental.
**Suggested fix:** If a later feature shows slow relation reads, add
`@@index([templateId])` to `TemplateTask` and `TemplateRecurrence`,
`@@index([templateId])` to `DailyPlan`, and `@@index([dailyPlanId])` to
`DailyTask`, then a follow-up `prisma migrate dev`. Do not add them now on
hypothetical scale alone.
**Resolution:** Re-examined 2026-12-17 by /audit (scope: full). The
template models it names were removed by migration `20260924125511_retire_templates`.
`Block.dailyPlanId` is covered by its unique index and `FocusSession` has
`@@index([dailyPlanId])`; the foreign keys left without an index belong to very
small tables.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-05 [P2] invalid - `@db.Date` maps to UTC midnight, so local-time writers can record the wrong day

**File:** prisma/schema.prisma:42
**Found:** 2026-09-22 by /audit (scope: current; lens: quality)
**Why it matters:** The spec's rationale says `@db.Date` "avoids
timezone-dependent duplicate-day bugs". It removes the time component in the
database, but Prisma Client still exposes the field as a JavaScript `Date` and
truncates to the calendar day in UTC. A writer that passes a locally constructed
value (`new Date()`) from a UTC+1/+2 timezone between local midnight and 01:00 or
02:00 stores the previous calendar day, which then collides with yesterday's row
through `DailyPlan_date_key` (`migration.sql:52`) or silently attaches today's
tasks to yesterday's plan. "One plan per calendar day" is the core contract of
this app. Marked unverified because no code in this delta reads or writes the
field, so this is a lead for the features that do (3 and 6), not a defect in the
current diff.
**Suggested fix:** When feature 3 or 6 writes `DailyPlan.date`, build the value
at UTC midnight for the user's local calendar day (a small shared helper in
`src/lib/`), and cover the boundary case. No schema change is needed.
**Resolution:** Re-examined 2026-12-17 by /audit (scope: full). The
predicted defect does not exist: every writer of a day builds it with
`parseDateKey`, `resolveToday` or `localDateKey` (`src/lib/date.ts`,
`src/lib/fitness/week.ts`), which give UTC midnight of the Guayaquil calendar
day. `week.test.ts` covers the boundary.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-06 [P3] closed - The generate step covers `npm run build` but not `npm run dev`

**File:** package.json:7
**Found:** 2026-09-22 by /audit (scope: current; lens: quality)
**Why it matters:** F-01's repair uses `prebuild`, which npm runs only for
`npm run build`. `AGENTS.md` also declares `npm run dev` as a project command,
and there is no `postinstall` or `predev` script, so a fresh clone that runs
`npm install && npm run dev` never produces `src/generated/prisma` (gitignored
at `.gitignore:43`). Nothing breaks today because no page or route imports the
client yet: `src/lib/prisma.ts:1` is the only reference, and it is unreachable
from any route, so Turbopack never compiles it on demand. Once feature 3 wires
a Server Component or Route Handler to `prisma`, the first `npm run dev` on a
clean checkout fails on an unresolved `@/generated/prisma/client` until someone
happens to run a build. Marked unverified because that break is not reachable in
this delta; it is recorded so the narrower `prebuild` choice stays deliberate.
**Suggested fix:** When feature 3 adds the first importer, either change
`prebuild` to `postinstall` (one script covering install, dev, and build, since
`DATABASE_URL= npx prisma generate` exits 0 and needs no database) or add a
matching `predev`. Prisma ORM 7 no longer generates on install, so the script
has to be explicit either way. No new dependency is needed. Nothing is lost by
deferring: the only current cost is one manual `npx prisma generate`.
**Resolution:** Feature 3 (Template CRUD) is exactly the predicted trigger -
it wires `src/lib/prisma.ts` into Route Handlers and Server Components.
Reproduced the break first: removed `src/generated/prisma`, ran a fresh dev
server, and `GET /plantillas` failed with `Module not found: Can't resolve
'@/generated/prisma/client'`. Replaced `"prebuild": "prisma generate"` with
`"postinstall": "prisma generate"` in `package.json`, which npm runs after
`npm install` regardless of whether `dev`, `build`, or nothing follows.
Re-verified: removed the generated client again, ran `npm install` (which
regenerated it via `postinstall`), then confirmed both `npm run dev` (`GET
/plantillas` returns `200`) and `npm run build` succeed. Not yet closed - no
review has looked at the fix.

Closed 2026-12-17 by /audit (scope: full): `package.json:7` still runs
`prisma generate` on `postinstall`, which covers dev and build, and the repair
introduced no new defect.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-07 [P2] closed - Nothing applies the migration on a production deploy

**File:** package.json:8
**Found:** 2026-09-22 by /audit (scope: current; lens: quality)
**Why it matters:** This feature ships the project's first migration
(`prisma/migrations/20260922152321_init/migration.sql`), so from now on a
deployed instance needs the migration applied before it serves a request.
`coding-standards.md:66` states the rule directly: "Production deployments must
run `prisma migrate deploy` before the app starts". The repair added
`prisma generate` to the build, which only emits client code and never touches
the database, and `build`/`start` (`package.json:8-9`) are plain `next build`
and `next start`. There is no `vercel.json`, CI workflow, or release script, so
a first deploy to the Vercel host named in `project-overview.md` would build
successfully against a database with no tables and fail at the first query.
Marked unverified because nothing is deployed yet and
`project-overview.md:133-134` explicitly defers build and start commands to
`/release`, so this is a release-readiness gap rather than a defect in the
current delta.
**Suggested fix:** During `/release`, put `prisma migrate deploy` in the
deployment's build or pre-start step (for Vercel, folding it into the build
command is the usual place, for example `"build": "prisma migrate deploy &&
next build"`). Do not add it to the local `prebuild`: `prisma migrate dev`
already owns local schema changes per `coding-standards.md:64`, and running
`migrate deploy` on every local build would be machinery this project does not
need yet.
**Resolution:** During /release (2026-09-24) added a `vercel-build` script to
`package.json`: `prisma migrate deploy --config prisma7.config.ts && next build`.
Vercel runs `vercel-build` instead of `build` when it exists, so local
`npm run build` stays migration-free. Verified locally with `npm run vercel-build`:
"No pending migrations to apply." and the build passed. Not yet closed - no review
has looked at the fix, and it has not run on Vercel yet.

Closed 2026-12-17 by /audit (scope: full): `package.json:9` applies the
migrations before `next build` in `vercel-build`, and the repair introduced no
new defect. The Vercel build log was not inspected in this pass.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-08 [P1] closed - Workout autosave drops unsaved sets when the app is hidden without network

**File:** src/components/fitness/useSessionAutosave.ts:182
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** When the page is hidden, unloaded or unmounted, `saveOnExit`
empties `pending.current` and then sends one keepalive PATCH whose failure is
ignored (`.catch(() => {})`, and a non-ok response is not read either). `flush`
restores a failed batch, this path does not. At the gym: there is no signal, a
set's save fails and stays pending, the phone is locked, and the pending sets
are gone. The screen still shows them checked, the next save only carries the
exercise edited next, and `finish` in `ActiveWorkout.tsx` finds nothing pending,
so the session is completed without them. Reproduced by running the real hook
with a stubbed React and `fetch`: without the lock the server ends with
`{101: 3 sets, 102: 2 sets}`; with one lock while offline it ends with
`{102: 2 sets}` and `flush()` still returns `true`. The exit request can also
overlap an in-flight `flush`, which the hook otherwise avoids.
`src/components/ajustes/TrainingSettingsCard.tsx` repeats the same
clear-then-ignore exit save with settings values.
**Suggested fix:** Keep the exit batch until its request succeeds: on a network
error or a retryable response, merge it back under newer pending values the way
`flush` does, and retry when the page is visible again. Cover it with a test that
fails today (save fails, page hidden, back online, the sets arrive).
**Resolution:** The queue moved to `src/lib/fitness/autosave.ts`, where a change
leaves it only when the server confirmed that same value; the hook retries when
the app is visible again, and `TrainingSettingsCard.tsx` follows the same rule.
The repair also fixed a second defect in the same queue: a `flush()` with
nothing pending left a finished runner that blocked every later save, even
online. `autosave.test.ts` covers both (8 of its 13 tests failed before the
fix). Not observed in a browser. Not yet closed - no review has looked at the fix. Re-reviewed 2026-12-17 by /audit (scope: current): both
original defects are gone, but the repair introduced F-18, so this stays `fixed`
until F-18 is repaired and reviewed. Closed 2026-12-17 by /audit (scope: current): F-18, which had kept it
open, is repaired; 20,000 simulated sequences end with the right values on the
server, and no new defect was found in the queue, the hook or the settings card.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-09 [P1] closed - The deload reduction compounds for exercises repeated in the week

**File:** src/lib/fitness/modifiers.ts:88
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** The approved deload is -10 % weight for the week, and the
deload card says so. The base weight is the newest completed session, and
`loadHistory` in `src/lib/fitness/sessions.ts` does not skip sessions done during
the deload, so the second time an exercise appears that week the reduction is
applied to the already reduced weight. The seeded routine has
`elevaciones-laterales-maquina` in four of its five days, and four other
exercises in two. Simulated with the real engine (40 kg, 5 kg step): 35, 30, 25,
20 kg, which is -50 % by the fourth day. After the deload the engine reads those
sessions as normal history, returns `STALLED` and suggests 20 kg again. Return
mode shares the cause: its three sessions gave 30, 25, 25 kg from 40 kg, so
"100 %" is 100 % of a reduced weight. Spec 33a does say return uses the newest
session, so changing return needs the user's decision.
**Suggested fix:** Take the base weight from the newest session before the
deload week, and leave deload sessions out of the progression history, with the
same rule in `routine-status.ts` and `session-summary.ts`. Add a test with one
exercise trained four times in a deload week.
**Resolution:** Sessions dated in a deload week no longer count as progression history
(`inDeloadWeek` in `deload.ts`, applied in `sessions.ts`, `routine-status.ts` and
`session-summary.ts`), and return mode takes its percentages from the newest
session that is not a return one, by the user's decision of 2026-12-17. New tests
in `modifiers.test.ts` gave 35, 30, 25, 20 and 30, 25, 25 before the fix, and 35
four times and 30, 35, 40 after it. Not yet closed - no review has looked at the
fix. Closed 2026-12-17 by /audit (scope: current): the deload stays at
-10 % all week, progression continues from the earlier weight, and return gives
85, 90 and 100 % of the weight before the break. The review found no wrong result
introduced by the repair; its extra query (F-20) and one untested line (F-22) are
follow-ups.

### series-perdidas-al-ocultar-la-app-sin-conexion/F-18 [P3] closed - A value changed back while a save and its exit copy overlap can end up wrong on the server

**File:** src/lib/fitness/autosave.ts:121
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** Introduced by the F-08 repair. A save confirms every value
that equals the one it sent, but a copy sent on exit during that save may have
written another value in between. Reproduced: cardio is checked and its save is
in flight, it is unchecked, the app is hidden (the copy carries "unchecked"), it
is checked again, and then both requests finish. The save confirms "checked",
nothing is resent, and the server keeps "unchecked" while the screen shows it
checked. A simulation of 20,000 random sequences ended wrong in 12, all of them
on `cardioDone`. Notes and walk values are compared the same way; sets and
checklists are not affected, because each edit makes a new array. It needs two
opposite edits and hiding the app within one request, so it is very unlikely.
**Suggested fix:** When a copy was sent during a save, confirm nothing from that
save and let the loop send everything again after the copy ends. One flag in
`createAutosave` is enough: with it, the same simulation had 0 wrong results.
Add this sequence as a test.
**Resolution:** `createAutosave` now confirms nothing from a save during which an exit
copy was sent, and sends everything again once the copy ends. The new test failed
before the fix, and the same simulation has 0 wrong results in 20,000. Not yet
closed - no review has looked at the fix. Closed 2026-12-17 by /audit (scope: current): the simulation has 0
wrong results, and removing the new flag makes its test fail.
