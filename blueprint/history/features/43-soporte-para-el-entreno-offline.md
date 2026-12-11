# Feature: Soporte para el entreno offline

**From build-plan:** feature 43
**Build attempt:** 1
**Branch:** feature/soporte-para-el-entreno-offline
**Status:** verified

## Goal

Que la app Android pueda registrar un entreno sin red y sincronizarlo después
sin dañar los datos. La cola offline del teléfono reenvía el último estado de
cada ejercicio (`PATCH /api/fitness/sessions/[id]`) y al final `…/finish`. Hoy
el servidor pone su propia hora en cada serie y en el fin, así que una sesión
sincronizada una hora tarde queda con la duración y las horas mal; y un
`finish` reenviado tras perder la respuesta devuelve 409. Esta feature acepta
horas del cliente acotadas, hace `finish` idempotente y deja registrar el
descanso sin Web Push. Referencia: `docs/mobile-plan.md` §4 (43) y "Entreno
offline: detalles".

## In scope

- `completedAt` opcional por serie en `PATCH /api/fitness/sessions/[id]`
  (`exercises[].sets[]`).
- `finishedAt` opcional en `POST /api/fitness/sessions/[id]/finish`.
- Regla única para horas del cliente: se aceptan solo entre el inicio de la
  sesión y ahora + 2 min; fuera de ese rango el servidor usa su propia hora.
- `…/finish` idempotente: una sesión ya COMPLETED responde 200 con el mismo
  cuerpo que el primer `finish`, sin escribir nada.
- `POST …/rest-timer` con `notify: false`: guarda el descanso
  (`restTimerEndsAt`, `restSecActual`) y no programa Web Push.
- Tests de la regla de hora, de la validación y de `notify: false`.

## Out of scope

- La cola offline, Room y el aviso local del descanso: viven en el repo
  Android.
- `docs/mobile-api.md`, `X-Client` y 426 (44). Kairos en la web (45).
- Hora del cliente en `…/rest-timer`: el teléfono no encola operaciones de
  descanso (la cola es `sets`, `checks`, `walk`, `notes`, `finish`), así que
  una serie marcada sin red queda sin `restSecActual` y el resumen no promedia
  ese descanso. Es un dato ausente, no uno falso.
- Iniciar sesión, añadir ejercicio y sustituirlo siguen pidiendo red.
- Clave de idempotencia o tabla de envíos: COMPLETED basta para saber que el
  `finish` ya ocurrió.
- Cambios en la UI web. La web no manda horas ni `notify`, así que se comporta
  igual. Única diferencia visible: reintentar "Terminar" sobre una sesión ya
  terminada lleva al resumen en vez de mostrar "Esta sesión ya no está en
  curso.".

## Build loop

`workflow.stepReview: "feature"`: pasos seguidos y un solo paquete de revisión
al final. `checkpointCommits: disabled`: `/complete` crea el commit.
`qualityGates.regular` deja audit, revisión independiente, check y guía en
`manual`. Recomendado: `/check` con `curl` y el Bearer de la 41 contra
`npm run dev` sobre una sesión de prueba (iniciar, PATCH con horas, finish dos
veces, descartar después), porque cada done-when es una respuesta HTTP real
que escribe datos.

## Build steps

- [x] 1. **Regla de hora y `completedAt` por serie.**
      `src/lib/fitness/client-time.ts` (pura): `CLIENT_TIME_MARGIN_MS =
      2 * 60_000` y `acceptClientTime(value, startedAt, now)` que devuelve
      `min(value, now)` si `startedAt <= value <= now + margen`, si no `null`.
      `setInput` admite `completedAt` opcional (ISO 8601 con zona). En
      `updateDraft` (que ya lee la sesión) se selecciona `startedAt`; para cada
      serie completada: hora del cliente aceptada → esa; si no, la guardada →
      esa; si no, ahora. Serie no completada → `null`, como hoy.
      **Done when:** tests de `acceptClientTime` (en el rango, igual al
      inicio, antes del inicio, dentro y fuera del margen futuro, recorte a
      ahora) y de `sessionUpdateInput` (con `completedAt` válido, sin él,
      formato inválido → error) en verde.
- [x] 2. **`finish` con `finishedAt` e idempotente.** `finishSessionInput`
      admite `finishedAt` opcional (mismo formato). `finishSession` recibe
      `{ elbowPain, finishedAt }`: usa `acceptClientTime(finishedAt,
      session.startedAt, now) ?? now` para `finishedAt` y `durationMin` (misma
      fórmula, mínimo 1). Si la sesión ya está COMPLETED devuelve
      `{ ok: true, already: true }` sin escribir; la ruta responde 200 con
      `loadSessionDto(id)` y no toca el push. DISCARDED sigue en 409.
      **Done when:** tests de `finishSessionInput` (cuerpo vacío,
      `finishedAt` válido, inválido) en verde; la ruta compila.
- [x] 3. **`notify: false` en el descanso.** `restTimerInput` admite
      `notify` booleano opcional en las tres operaciones. `runRestOp` recibe
      la opción: con `notify: false` el plan se guarda igual, un `schedule` se
      convierte en `cancel` (para que no suene un push viejo de la web) y la
      respuesta lleva `push: false`. Sin `notify` o con `true`, igual que hoy.
      **Done when:** tests en `rest-timer.test.ts`: `done` con
      `notify: false` guarda `endsAt` y `actual`, no llama a `schedule`, sí a
      `cancel`, y responde `push: false`; sin `notify` sigue programando.
- [x] 4. **Verificación.** `npm run lint`, `npm test` y `npm run build` en
      verde; el contrato de abajo coincide con el código.

## Files / areas

- `src/lib/fitness/client-time.ts` (+ test) - nuevo, puro.
- `src/lib/validation/fitness.ts` (+ `fitness.test.ts`) - `completedAt`,
  `finishedAt`, `notify`.
- `src/lib/fitness/sessions.ts` - `updateDraft` (horas de series),
  `finishSession` (hora de fin, ya terminada).
- `src/app/api/fitness/sessions/[id]/finish/route.ts` - pasa `finishedAt`,
  200 si ya estaba terminada.
- `src/lib/fitness/rest-timer.ts` (+ test) y
  `src/app/api/fitness/sessions/[id]/rest-timer/route.ts` - `notify`.

## Data / contracts

Sin migración: `SetLog.completedAt` y `WorkoutSession.finishedAt` ya existen.
Rutas protegidas como hoy (cookie o Bearer de sesión). Errores
`{ "error": "<mensaje>" }` con `jsonError`.

### Horas del cliente

- Formato: texto ISO 8601 con zona (`2026-12-10T18:42:05Z` o con offset).
  Otro formato → 400 con el mensaje de validación (`"La hora debe ser una
  fecha ISO 8601"`).
- Aceptada si `session.startedAt <= hora <= ahora + 2 min`; se guarda
  `min(hora, ahora)`. Fuera de rango no es error: el servidor usa su hora (para
  series, la ya guardada si existe). Así un reloj mal puesto nunca falla la
  sincronización.

### `PATCH /api/fitness/sessions/[id]`

`exercises[].sets[]` admite `"completedAt": "<ISO>"` opcional. Reenviar el
mismo estado da el mismo resultado (las horas aceptadas se vuelven a guardar
iguales). Todo lo demás, igual.

### `POST /api/fitness/sessions/[id]/finish`

- Cuerpo opcional `{ "elbowPain"?: 0..10 | null, "finishedAt"?: "<ISO>" }`.
- 200 + `SessionDto`: la sesión terminó ahora **o ya estaba COMPLETED** (sin
  cambios en el segundo caso: no recalcula PRs, ni duración, ni `elbowPain`).
- 404 no existe; 409 `"Esta sesión ya no está en curso."` solo si está
  DISCARDED; 400 sin series hechas o cuerpo inválido.

### `POST /api/fitness/sessions/[id]/rest-timer`

- Cada operación (`done`, `adjust`, `skip`) admite `"notify": false`.
- Con `notify: false`: mismo `restTimer`, `version` y `serverNow`; `push`
  siempre `false`; no se programa ningún push y se cancela el pendiente.

## Testing

- Vitest junto al código. Puros con tests: `acceptClientTime`, los esquemas
  de `fitness.ts`, `runRestOp` con dependencias falsas (ya existe el patrón).
- `updateDraft`, `finishSession` y las rutas tocan Prisma (el repo no los
  prueba en unidad): se comprueban en `/check` con `curl` y Bearer.
- Línea base: 706 tests en verde.

## Notes for the AI

- Next.js de este repo cambia: mira `node_modules/next/dist/docs/` si tocas
  algo más que el cuerpo de las rutas existentes.
- Los tests no tienen base de datos y `src/lib/prisma.ts` falla al importarse
  sin `DATABASE_URL`: lo puro (`client-time.ts`) no importa Prisma.
- zod 4: preferir `z.iso.datetime({ offset: true })` para el formato; el
  mensaje en español.
- `finishSession` hoy devuelve `closed` para cualquier estado no IN_PROGRESS;
  separa COMPLETED (ya terminada) de DISCARDED (409).
- La hora del servidor se toma una vez por petición (`new Date()` al inicio de
  la transacción), como ya hace el código.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":8161,"specSha256":"4752348fe012a3e4de0e15e450e10680452c21d4f35cc16e5b7ed51a67e6afac","branch":"refs/heads/feature/soporte-para-el-entreno-offline","head":"2a8fb7b0032254caa7a0100f893d1ddf773c14ea","baseRef":"refs/heads/master","baseCommit":"2a8fb7b0032254caa7a0100f893d1ddf773c14ea","sourceTree":"9aa61703395109590041ed607da945e6aa8af707","absentOptional":[]} -->
