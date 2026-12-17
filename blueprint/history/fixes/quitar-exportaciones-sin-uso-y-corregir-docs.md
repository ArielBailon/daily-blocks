# Fix: Quitar exportaciones sin uso y corregir docs

**Type:** Fix
**Status:** verified
**Branch:** fix/quitar-exportaciones-sin-uso-y-corregir-docs
**Fixes:** F-16

## The problem

Código sin uso (comprobado con búsqueda en `src`, `scripts` y `prisma`):

- `serverNowMs` (`src/lib/date.ts:13`) no tiene ningún uso.
- `isValidRange` (`src/lib/blocks.ts:30`), `blockPeriod`
  (`src/lib/activitywatch/period.ts:20`), `EMPTY_WALK`
  (`src/lib/fitness/walk.ts:19`) y `weekDates` (`src/lib/fitness/week.ts:31`)
  solo los usan sus tests. La validación del día ya comprueba el rango por su
  cuenta (`src/lib/validation/day.ts`).

Documentación que ya no coincide con la app:

- `prisma/schema.prisma:348-352`: el comentario de `RoutinePreset` está encima
  de `LoginThrottle`, junto al suyo, y `RoutinePreset` no tiene comentario.
- `prisma/schema.prisma:405` dice que sin fila se usa la paleta Grafito, y
  `project-overview.md:255` repite lo mismo con sus colores. Pero
  `DEFAULT_APPEARANCE` (`src/lib/appearance/palette.ts:59`) es Kairos (45), y
  `settings.ts` lo devuelve cuando no hay fila. `project-overview.md:349` aún da
  por abierta la decisión.
- `coding-standards.md:73` dice "no auth". La app tiene login desde la 30 y
  `src/proxy.ts` protege todas las páginas y rutas.
- `AGENTS.md`, en "What this is", sigue con el texto de plantilla "A description
  of your project and the problem it solves."
- `README.md` es el texto de `create-next-app`.

## The fix

Borrar el código sin uso y corregir solo esos textos. No cambia ningún
comportamiento.

- Borrar `serverNowMs`, `isValidRange`, `blockPeriod` y `weekDates` con sus
  tests. El test de `periodSeconds` que usa `blockPeriod` pasa a construir el
  periodo con `periodOf`, que sí se usa. Borrar `EMPTY_WALK` y poner en su test
  el objeto vacío escrito a mano.
- Los comentarios de `schema.prisma` son `//`, así que no cambian la base de
  datos, las migraciones ni el cliente generado.
- `project-overview.md` es un archivo generado. Solo cambio esas dos líneas, sin
  tocar su `blueprint:source-hash`.

Suposiciones:

- No toco los planes, que son tuyos. `project-plan.md:80` también dice Grafito,
  y `project-plan.md:18` aún dice que el proyecto será open source, aunque
  quitaste la feature 36. Si los corriges tú, `/overview` no volverá a meter
  Grafito.
- El README es corto y en español, con datos que ya están en el repo: qué es la
  app, el stack, cómo arrancarla con `.env.example` y los comandos de `AGENTS.md`.

## Build steps

- [x] **1. Quitar las exportaciones sin uso.** Borrar `serverNowMs`,
  `isValidRange`, `blockPeriod`, `EMPTY_WALK` y `weekDates`, y ajustar sus tests
  como dice The fix.
  **Done when:** buscar esos cinco nombres en `src`, `scripts` y `prisma` no da
  resultados. `npm test`, `npm run lint` y `npx tsc --noEmit` terminan sin
  errores.
- [x] **2. Corregir comentarios y docs.** En `schema.prisma`, cada comentario
  queda encima de su modelo y el de `AppearanceSettings` dice Kairos. En
  `project-overview.md`, `AppearanceSettings` dice Kairos con
  `#0a0a0c`, `#f8fafc` y `#38bdf8`, y la línea de la decisión abierta pasa a
  decir que el código ya usa Kairos y que `project-plan.md` aún dice Grafito. En
  `coding-standards.md`, la línea de auth describe el login y `src/proxy.ts`.
  `AGENTS.md` describe la app en "What this is". El README describe esta app.
  **Done when:** `rg -n "Grafito" prisma blueprint/context` solo encuentra la
  nota de que `project-plan.md` aún dice Grafito. `rg -n "create-next-app"
  README.md` y `rg -n "A description of your project" AGENTS.md` no dan
  resultados. `npx prisma validate` y `npm run build` terminan sin errores.

## Verify

- `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx prisma validate` y
  `npm run build`.
- Leer el diff de los docs: cada frase nueva coincide con el código actual.
- No hay nada que probar en la app: no cambia ningún comportamiento.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3955,"specSha256":"b30249aadbddc57cfeeccbde24515be0f5267ef235920fa58e58c32d81e38547","branch":"refs/heads/fix/quitar-exportaciones-sin-uso-y-corregir-docs","head":"5bc24817c1c77e72b3eb1d9b267b5b721ef4eb13","baseRef":"refs/heads/master","baseCommit":"5bc24817c1c77e72b3eb1d9b267b5b721ef4eb13","sourceTree":"d77c6067e0cfa3147113e0adf0e03c381458cf4e","landing":"local-merge","absentOptional":[]} -->

## Findings

### quitar-exportaciones-sin-uso-y-corregir-docs/F-16 [P3] closed - Unused exports and documentation that no longer matches the app

**File:** src/lib/date.ts:13
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** `serverNowMs` has no caller. `isValidRange` (`blocks.ts`),
`blockPeriod` (`activitywatch/period.ts`), `EMPTY_WALK` (`fitness/walk.ts`) and
`weekDates` (`fitness/week.ts`) are used only by tests. In the docs: the
`RoutinePreset` comment in `prisma/schema.prisma` sits above `LoginThrottle`; the
appearance default is described as Grafito there and in `project-overview.md`,
but `palette.ts` defaults to Kairos; `coding-standards.md` still describes a
project without auth; `AGENTS.md` keeps its placeholder description; and the
README is the create-next-app text. Agents read several of these as fact.
**Suggested fix:** Delete `serverNowMs` and, if no test needs them as helpers,
the test-only exports. Correct the comments and docs. Current requirement lost:
None.
**Resolution:** Fixed in fix/quitar-exportaciones-sin-uso-y-corregir-docs: the five exports are
deleted (their tests removed or moved to `blockBounds`/`periodOf`); the schema comments sit above their
models and say Kairos; the overview, coding standards, AGENTS.md and README match the app. The plans
(`project-plan.md` §2 and §4) are the user's and still say open source and Grafito. Closed 2026-12-17 by /audit (scope: current): the five names have no
use left in `src`, `scripts` or `prisma`; `blockBounds` and `periodOf` keep the time zone tests; each
new doc sentence matches the code (`proxy.ts`, `gate.ts`, `access.ts`, `palette.ts`, `settings.ts`,
`package.json`, `.env.example`). 917 tests, lint, tsc, prisma validate and build pass.
