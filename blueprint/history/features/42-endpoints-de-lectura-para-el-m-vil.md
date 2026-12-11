# Feature: Endpoints de lectura para el móvil

**From build-plan:** feature 42
**Build attempt:** 1
**Branch:** feature/endpoints-de-lectura-para-el-m-vil
**Status:** verified

## Goal

Dar a la app Android (y a cualquier cliente con sesión) los datos que hoy
solo arman las páginas web: Hoy, presets, Rutina/entreno activo, Resumen de
Fitness, resumen de una sesión y Progreso. Cada endpoint usa los loaders
existentes, sin lógica nueva, y la página web correspondiente pasa a llamar a
la misma función para que web y API no se separen. Referencia:
`docs/mobile-plan.md` §4 (42).

## In scope

- `GET /api/days/[date]` - `date` es `today` o `YYYY-MM-DD` (hoy o futuro).
- `GET /api/presets` - en el archivo de ruta que ya tiene `POST`.
- `GET /api/fitness/workout`
- `GET /api/fitness/dashboard`
- `GET /api/fitness/sessions/[id]/summary`
- `GET /api/fitness/progress?semana=`
- Funciones de vista compartidas en `src/lib/` que usan la página y la ruta.
- Tests de las partes puras (lectura de la fecha, semana, DTO del día, orden).

## Out of scope

- Soporte offline (43), `docs/mobile-api.md` con `X-Client` y 426 (44),
  Kairos en la web (45).
- Endpoints de escritura nuevos: el móvil escribe con las rutas que ya existen.
- Historial de días pasados: ya existe `GET /api/days?from&to` (API de
  lectura). Historial de sesiones: ya existe `GET /api/fitness/sessions`.
- Cambios visuales en las páginas: solo cambia de dónde sacan los datos.
- Paginar o recortar el progreso por ejercicio (devuelve lo mismo que la web).

## Build loop

`workflow.stepReview: "feature"`: pasos seguidos y un solo paquete de revisión
al final. `checkpointCommits: disabled`: `/complete` crea el commit.
`qualityGates.regular` deja audit, revisión independiente, check y guía en
`manual`. Recomendado: `/check` con `curl` y el Bearer de la 41 contra
`npm run dev`, porque cada done-when es una respuesta HTTP real, y un vistazo a
las cuatro páginas para confirmar que se ven igual.

## Build steps

- [x] 1. **Hoy y presets.** `src/lib/day-view.ts`:
      `parseDayParam(raw, today)` (pura) y `loadDay(date, today)` =
      `closePastPlans` + `getDayPlan` mapeados al DTO del día (pura
      `toDayDto`). La página `/` usa `loadDay` (sigue sumando `listPresets` y
      `getActiveSession` como hoy). Nuevas rutas `GET /api/days/[date]` y
      `GET /api/presets`.
      **Done when:** tests de `parseDayParam` (`today`, hoy, futuro, pasado,
      fecha inválida, `2026-02-30`) y `toDayDto` (con plan, sin plan, día
      cerrado) en verde; la ruta compila; Hoy se ve igual.
- [x] 2. **Rutina y Resumen de Fitness.** `src/lib/fitness/views.ts`:
      `loadWorkoutView()` (sesión activa, catálogo activo con músculo
      principal, días de rutina con ejercicios) y `loadDashboardView()`
      (`loadDashboard` + `loadDeloadState`). Las páginas `/fitness/workout` y
      `/fitness` las usan. Nuevas rutas `GET /api/fitness/workout` y
      `GET /api/fitness/dashboard`.
      **Done when:** las dos rutas compilan y las dos páginas se ven igual;
      `npm test` en verde.
- [x] 3. **Resumen de sesión y Progreso.** `GET
      /api/fitness/sessions/[id]/summary` sobre `loadSessionSummary` (la
      página de detalle ya lo usa). `loadProgressView(semana)` en
      `views.ts` con la regla de semana que hoy vive en la página, extraída a
      una pura `resolveWeek(raw, currentWeek)`, y el orden de ejercicios
      (más sesiones primero, luego nombre en español). La página
      `/fitness/progress` la usa. Nueva ruta `GET /api/fitness/progress`.
      **Done when:** tests de `resolveWeek` (sin valor, lunes, mitad de
      semana, semana futura → actual, inválida → actual) y del orden en
      verde; Progreso se ve igual.
- [x] 4. **Verificación.** `npm run lint`, `npm test` y `npm run build` en
      verde; el contrato de abajo coincide con el código.

## Files / areas

- `src/lib/day-view.ts` (+ test) - nuevo.
- `src/lib/fitness/views.ts` - nuevo (loaders). Sus partes puras
  (`resolveWeek`, `sortByActivity`) viven en `src/lib/fitness/progress-view.ts`
  (+ test), y `loadDay` vive en `src/lib/daily-plan.ts` junto a `getDayPlan`:
  los tests no tienen cliente de base de datos y `src/lib/prisma.ts` falla al
  importarse sin `DATABASE_URL`, así que lo probado no puede importar Prisma.
- `src/app/page.tsx`, `src/app/fitness/page.tsx`,
  `src/app/fitness/workout/page.tsx`, `src/app/fitness/progress/page.tsx` -
  usan las funciones de vista.
- `src/app/api/days/[date]/route.ts`, `src/app/api/fitness/workout/route.ts`,
  `src/app/api/fitness/dashboard/route.ts`,
  `src/app/api/fitness/sessions/[id]/summary/route.ts`,
  `src/app/api/fitness/progress/route.ts` - nuevos.
- `src/app/api/presets/route.ts` - agrega `GET`.
- Reutiliza: `src/lib/daily-plan.ts`, `src/lib/presets.ts`,
  `src/lib/focus/service.ts`, `src/lib/fitness/{dashboard,deload-state,
  sessions,session-summary,progress,volume,week,seed-data}.ts`,
  `src/lib/fitness/http.ts` (`jsonError`, `parseId`).

## Data / contracts

Todas son `GET`, protegidas: cookie de sesión o `Authorization: Bearer
<token de sesión>` (41). `API_READ_TOKEN` **no** las abre (no son API de
lectura del agente). Sin credencial: 401 `{ "error": "No autorizado",
"code": "UNAUTHORIZED" }` del proxy. Errores propios: `{ "error": "<mensaje>" }`
con el status indicado (mismo `jsonError` que el resto de `/api/fitness`).
Error inesperado: 500. `dynamic = "force-dynamic"`, sin caché. Fechas de
calendario como `YYYY-MM-DD` (día de America/Guayaquil); instantes en ISO 8601
UTC. **El servidor decide qué día es hoy** (hallazgo F-05): el cliente pide
`today` y lee la fecha de la respuesta.

### `GET /api/days/[date]`

- `date`: `today` o `YYYY-MM-DD` válido igual o posterior a hoy.
- 400 `{ "error": "Fecha inválida" }` si no es `today` ni una fecha real.
- 400 `{ "error": "Los días pasados se leen en /api/days?from=&to=" }` si es
  anterior a hoy (como la web: Hoy solo muestra hoy y el futuro).
- Igual que la página: primero cierra los días pasados (`closePastPlans`), que
  nunca toca hoy ni el futuro.

```json
{
  "date": "2026-12-10",
  "today": "2026-12-10",
  "isToday": true,
  "generated": true,
  "closed": false,
  "startTime": "06:30",
  "endTime": "23:30",
  "blocks": [
    { "id": 812, "startTime": "06:30", "activity": "Wake up", "completed": true, "tag": null }
  ],
  "focusSession": null
}
```

- Sin plan: `generated: false`, `closed: false`, `blocks: []`, y
  `startTime`/`endTime` con los valores por defecto (`06:30`/`23:30`).
- `blocks` en orden de `startTime`; `tag` es `DEEP | GYM | WALK |
  JOB_HUNTING | SCREENS_OFF` o `null`.
- `focusSession`: el `FocusSessionDto` de `GET /api/focus/active` o `null`.
  Es global (una sola activa), igual que en la web.
- Marcar bloques solo tiene sentido con `isToday: true` (en el futuro el check
  está deshabilitado), igual que la web.

### `GET /api/presets`

`200 { "presets": [ { "id", "name", "isDefault", "blocks": [ { "startTime",
"activity", "tag" } ] } ] }` - lo que devuelve `listPresets()`, en su orden.

### `GET /api/fitness/workout`

```json
{
  "active": null,
  "todayWeekday": 4,
  "catalog": [ { "id": 3, "name": "Press banca", "primaryMuscle": "chest" } ],
  "days": [
    {
      "key": "push", "label": "Push", "subtitle": "…", "dayOfWeek": 1,
      "exercises": [ { "id": 10, "name": "Press banca", "sets": 3, "reps": "8", "rir": 2, "note": null } ]
    }
  ]
}
```

- `active`: el `SessionDto` de la sesión en curso (mismo que
  `GET /api/fitness/sessions/[id]`) o `null`.
- `catalog`: ejercicios activos para "Añadir ejercicio" y sustituir.
- `days`: la rutina en orden; `todayWeekday` 1 = lunes … 7 = domingo.

### `GET /api/fitness/dashboard`

`200` con los campos de `DashboardData` (`todayKey`, `todayWeekday`, `goal`,
`weights`, `stats`, `active`, `days`, `topPRs`) más `"deload"`: `{ "kind":
"none" } | { "kind": "suggest", "reasons", "startDate" } | { "kind":
"scheduled" | "running", "id", "startDate", "endDate" }`.

### `GET /api/fitness/sessions/[id]/summary`

- 200: el `SessionSummary` de `loadSessionSummary` (lo que muestra el detalle
  de sesión y el resumen post-sesión).
- 404 `{ "error": "Sesión no encontrada" }`: id inválido o inexistente.
- 409 `{ "error": "La sesión sigue en curso" }`: la sesión está
  `IN_PROGRESS` (la web redirige al entreno en ese caso).

### `GET /api/fitness/progress?semana=YYYY-MM-DD`

- `semana` opcional: cualquier día de la semana pedida. Sin valor, inválido o
  en una semana futura → la semana actual (como la web, sin 400).

```json
{
  "week": "2026-12-07",
  "currentWeek": "2026-12-07",
  "isCurrent": true,
  "previousWeek": "2026-11-30",
  "nextWeek": null,
  "muscles": [ { "key": "chest", "label": "Pecho", "mev": 8, "mavLow": 12, "mavHigh": 20 } ],
  "done": { "chest": 6 },
  "planned": { "chest": 14 },
  "exercises": [ { "exerciseId": 3, "slug": "…", "name": "…", "sessions": [ … ], "pr": { "weightKg": 80, "reps": 6, "date": "2026-12-01" } } ]
}
```

- `week` y las demás fechas son lunes (`YYYY-MM-DD`). `nextWeek` es `null` en
  la semana actual.
- `muscles` es el catálogo de grupos (nombre y rangos MEV/MAV) en el orden en
  que la web los muestra; `done` y `planned` tienen una clave por grupo
  (series directas 1, indirectas 0,5).
- `exercises`: `loadExerciseProgress()` ordenado por más sesiones y luego por
  nombre (`localeCompare` en español), con todas sus sesiones (la web dibuja
  las últimas 12).

## Testing

- Vitest junto al código. Puras con tests: `parseDayParam`, `toDayDto`,
  `resolveWeek`, orden de ejercicios.
- Las rutas son orquestación (el repo no prueba route handlers): se
  comprueban en `/check` con `curl` y Bearer, más las cuatro páginas en el
  navegador.
- Línea base: 681 tests en verde.

## Notes for the AI

- Next.js de este repo cambia: mira `node_modules/next/dist/docs/` para route
  handlers con segmentos dinámicos (`RouteContext<"/api/...">`, `params` es
  una promesa), como ya hacen las rutas de `/api/fitness/sessions/[id]`.
- Sin lógica nueva: mueve, no reescribas. La regla de semana y el orden se
  copian tal cual de `progress/page.tsx`.
- No pongas `Date` de Prisma en el JSON del día: usa `toDateKey`.
- `getActiveSession` en la página conserva su `.catch(() => undefined)`; en
  la ruta un error es 500.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":10359,"specSha256":"077e128bdd897e49f9a5755df7dbccca556a7bf0ca6bfb878ea6c1ec9185d5af","branch":"refs/heads/feature/endpoints-de-lectura-para-el-m-vil","head":"8a8e21804ff76b37a097398e10c0827daac42143","baseRef":"refs/heads/master","baseCommit":"8a8e21804ff76b37a097398e10c0827daac42143","sourceTree":"9eb26749a72ee68ae2da74b32193f9a8607fdebc","absentOptional":[]} -->
