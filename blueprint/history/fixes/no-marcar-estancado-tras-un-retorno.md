# Fix: No marcar estancado tras un retorno

**Type:** Fix
**Status:** verified
**Branch:** fix/no-marcar-estancado-tras-un-retorno
**Fixes:** F-21

## The problem

La regla 6 del motor (`src/lib/fitness/progression.ts:164-175`) marca
`STALLED` cuando el mejor e1RM de las 4 sesiones más nuevas no supera el de la
quinta. El motor lee como mucho 5 sesiones (`MAX_SESSIONS`), y las de retorno
(33) cuentan con su peso reducido. Si un ejercicio estuvo en las tres sesiones de
retorno, la segunda sesión normal después de ellas sale "Estancado" y repite las
mismas series, aunque no se estancó nada. Por ejemplo, historial más nuevo
primero: normal 100 kg, retorno 100 kg, retorno 90 kg, retorno 85 kg y antes de
la pausa 100 kg, todas a 10 reps. Además, `deload.ts` sugiere una descarga con 3
o más ejercicios `STALLED`, así que varios ejercicios así a la vez la pedirían
sin motivo.

## Requirements

- [32, 33, 34] F-21, «Estancado» tras un retorno: «Pausar tras retorno»: no marcar «Estancado» mientras alguna de las últimas 5 sesiones del ejercicio sea de retorno; el aviso vuelve tras 5 sesiones normales (2026-12-17).

## The fix

En la regla 6, saltar la comprobación de estancamiento cuando alguna de las
sesiones que lee el motor tiene `returning`. Como lee como mucho 5, eso es "las
últimas 5 sesiones del ejercicio". Las demás reglas no cambian: el ejercicio
sigue con su sugerencia normal (subir reps, mantener, etc.).

- No cambia `MAX_SESSIONS` ni el modo retorno de `modifiers.ts`. De la base de
  datos solo se lee una columna más (paso 2).
- El detector de descarga (`deload-state.ts`) y la API (`api-v1.ts`) leen el
  estado de cada ejercicio con `loadRoutineStatus`
  (`src/lib/fitness/routine-status.ts`). Ese historial no lleva la marca de
  retorno: su consulta no lee `session.returnSession`. Hay que añadirla, igual
  que ya hace `sessions.ts:182-187`, para que también ahí se pause el aviso.
  (Corrección hecha durante `/implement`: la primera versión de la spec decía
  que el detector la recibía sin cambios, y no es así.)

## Build steps

- [x] **1. Pausar "Estancado" tras un retorno.** Añadir la condición en la regla
  6 de `suggestProgression` y tests en `src/lib/fitness/progression.test.ts`.
  **Done when:** un test con el historial del ejemplo (normal 100, retorno 100,
  retorno 90, retorno 85, antes de la pausa 100, todas a 10 reps) da un estado
  distinto de `STALLED`; falla antes del cambio. Otro test con 5 sesiones
  normales iguales sigue dando `STALLED`, de modo que el aviso vuelve tras 5
  sesiones normales. `npm test`, `npm run lint`, `npx tsc --noEmit` y
  `npm run build` terminan sin errores.
- [x] **2. Pasar la marca de retorno en el estado por ejercicio.** En
  `loadRoutineStatus`, leer `session.returnSession` y añadir
  `returning: true` a las entradas de sesiones de retorno, como hace
  `sessions.ts`.
  **Done when:** `routine-status.ts` selecciona `returnSession` y pasa
  `returning` a `progressionInputs`. `npm test`, `npm run lint`,
  `npx tsc --noEmit` y `npm run build` terminan sin errores. (No hay tests de
  `routine-status.ts`, porque lee la base de datos; que la marca se pierda por
  el camino ya está anotado en F-22.)
- [x] **3. Pasar la marca de retorno en el resumen del entreno.** (Añadido tras
  `/audit current`, que reabrió F-21.) En `src/lib/fitness/session-summary.ts`,
  la consulta de los "próximos objetivos" lee `session.returnSession` y añade
  `returning: true` a las entradas de sesiones de retorno, como en el paso 2.
  **Done when:** `session-summary.ts` selecciona `returnSession` y pasa
  `returning` a `progressionInputs`. `npm test`, `npm run lint`,
  `npx tsc --noEmit` y `npm run build` terminan sin errores.

## Verify

- `npm test`, `npm run lint`, `npx tsc --noEmit` y `npm run build`.
- En la app, solo se ve tras un retorno real: después de las 3 sesiones de
  retorno, las 4 siguientes sesiones normales de un ejercicio no muestran
  "Estancado".


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3988,"specSha256":"11c4edd2deeaff8acac7b3dab877b34e34576c6f19cc862399c1250f11c0e137","branch":"refs/heads/fix/no-marcar-estancado-tras-un-retorno","head":"29b0b150f9e5c42a7f26069e823bfde0a95dff03","baseRef":"refs/heads/master","baseCommit":"29b0b150f9e5c42a7f26069e823bfde0a95dff03","sourceTree":"ef771ff23f90619d58ee37d63b9fe4699c899574","landing":"local-merge","absentOptional":[]} -->

## Findings

### no-marcar-estancado-tras-un-retorno/F-21 [P3] closed - An exercise is marked as stalled once after a return that repeats it

**File:** src/lib/fitness/progression.ts:164
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** The engine compares the last five sessions, and return
sessions count with their reduced weight. When an exercise appears in all three
return sessions, the second normal session after them shows "Estancado" and
repeats the same sets, although nothing stalled. Simulated with the real engine,
with 5 kg and 2.5 kg steps: one `STALLED`, then progression goes on by itself.
Three such exercises at once would also count for suggesting a deload. This was
already so before F-09 was repaired.
**Suggested fix:** Skip sessions marked `returning` in the stall check only. It
changes a suggestion rule, so it needs the user's decision.
**Resolution:** The user chose "Pausar tras retorno" (decisions.md, 2026-12-17). Fixed in
fix/no-marcar-estancado-tras-un-retorno: rule 6 of `suggestProgression` is skipped while any of the
sessions it reads (at most 5) is `returning`, and `loadRoutineStatus` (deload detector and API) now
reads `returnSession` and passes the mark. Reopened 2026-12-17 by /audit (scope: current): the
engine rule and `routine-status.ts` are correct, but the post-session summary still drops the mark.
`src/lib/fitness/session-summary.ts:88-110` builds the "next targets" history without
`session.returnSession`, so the summary of the first normal session after the returns still shows
"Estancado" for the next one. Repair: select `returnSession` there and add `returning: true`, as in
`routine-status.ts`. Fixed (spec step 3): `session-summary.ts` now passes the mark. Closed
2026-12-17 by /audit (scope: current): every engine caller now gets the mark (`sessions.ts` already
did; `routine-status.ts` and `session-summary.ts` now read `returnSession`), rule 6 skips only when a
return session is among the 5 it reads, and the two new engine tests pass (the first failed before).
The two loaders have no tests (see F-22). 919 tests, lint, tsc and build pass.
