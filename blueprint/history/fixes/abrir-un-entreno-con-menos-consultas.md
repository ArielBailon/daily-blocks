# Fix: Abrir un entreno con menos consultas

**Type:** Fix
**Status:** verified
**Branch:** fix/abrir-un-entreno-con-menos-consultas
**Fixes:** F-15

## El problema

Dos lecturas de Fitness repiten trabajo contra la base de datos:

| Sitio | Qué repite |
|---|---|
| `toDto` (`src/lib/fitness/sessions.ts`), al abrir un entreno | `loadPrevious` y `loadHistory` se ejecutan una vez por cada ejercicio |
| `loadProgressionStatus` (`src/lib/fitness/api-v1.ts`), en `GET /api/v1/fitness/progression-status` | calcula el estado de la rutina dos veces: una para la respuesta y otra dentro de `loadDeloadState` |

Medido el 2026-12-23 desde esta PC contra la base de datos real, solo con lecturas y
el arreglo simulado en memoria. Mediana de 7 rondas (entreno de 9 ejercicios) y de 9
(estado de progresión):

| Lectura | Hoy | Con el arreglo |
|---|---|---|
| Abrir un entreno | 919 ms, 57 consultas SQL | 716 ms, 19 consultas SQL |
| Estado de progresión | 557 ms, 20 consultas SQL | 451 ms, 12 consultas SQL |

Los datos salieron idénticos: los 21 entrenos terminados y la respuesta del estado de
progresión. Desde el servidor de producción el ahorro debería ser menor; no está
medido.

## El arreglo

- **Entreno:** una lectura de Prisma para la columna «Anterior» de todos los ejercicios y
  otra para sus historiales, con `prisma.exercise.findMany` y un `take` por ejercicio
  dentro de `sessionExercises` (1 y 5). Las reglas de cada una no cambian:
  - «Anterior» incluye las semanas de descarga.
  - El historial las excluye, espera solo a esa consulta y exige una serie hecha con
    más de 0 repeticiones.
- **Estado de progresión:** se calcula una vez y se pasa a `loadDeloadState`, que solo
  lo calcula si no lo recibe. El panel de Fitness la sigue llamando igual.

No cambia: las sugerencias, los datos de las respuestas, `docs/mobile-api.md`, `/docs`
ni la app Android.

**Límite conocido:** Prisma lee una fila corta por cada vez que hiciste esos ejercicios
y recorta después; las series, que son lo que más ocupa, se piden solo para las 5
elegidas. Hoy el ejercicio con más historial tiene 17 filas.

**Fuera de alcance:** los récords (`loadTopPRs`), el progreso por ejercicio y
`loadRoutineStatus` siguen leyendo todas las series. Los dos primeros tardan unos
330 ms con 555 series hechas, y necesitan el historial completo para calcular su
resultado. No se tocan mientras no se noten lentos.

## Pasos

1. [x] Leer «Anterior» y el historial de todos los ejercicios de una vez.
   **Hecho cuando:**
   - Un test con dos ejercicios comprueba que cada uno recibe su propio «Anterior» y
     su propio historial, y que uno sin historial queda vacío.
   - Un test comprueba que el número de lecturas no crece con el de ejercicios. Falla
     con el código actual.
   - Siguen pasando los tests de la marca de retorno, de las semanas de descarga y de
     la espera en paralelo, adaptados a la nueva consulta.
2. [x] Calcular el estado de la rutina una sola vez en `loadProgressionStatus`.
   **Hecho cuando:**
   - Un test comprueba que la rutina se lee una vez por petición. Falla con el código
     actual.
   - Al llamar a `loadDeloadState` sin ese dato, lo sigue calculando.

Al terminar los dos pasos:

- Al repetir la medición, las dos lecturas tardan menos que el código actual, con los
  mismos datos en todos los entrenos terminados.
- Pasan `npm test`, `npm run lint` y `npm run build`.

## Verificar

- Con la app corriendo, abrir el entreno en curso: la columna «Anterior» y las sugerencias
  son iguales que antes.
- Tras `/audit current`, F-15 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3611,"specSha256":"5b2a6fd7284ddbf38adbbad477f7a8acd8cf16d450d5304e9d7cf98bd72b7aea","branch":"refs/heads/fix/abrir-un-entreno-con-menos-consultas","head":"85c3424bd3503f9b8df2267ddaa099f47ff4666c","baseRef":"refs/heads/master","baseCommit":"85c3424bd3503f9b8df2267ddaa099f47ff4666c","sourceTree":"175655accca1127ec4426d632a24146b978b101e","landing":"local-merge","absentOptional":[]} -->

## Findings

### abrir-un-entreno-con-menos-consultas/F-15 [P3] closed - Fitness reads repeat queries per exercise and load the full set history

**File:** src/lib/fitness/sessions.ts:229
**Found:** 2026-12-17 by /audit (scope: full; lens: performance)
**Why it matters:** `toDto` runs two queries per exercise every time a workout is
opened. `loadTopPRs` (`dashboard.ts`), the exercise progress and
`loadRoutineStatus` read every completed set ever stored, and
`loadProgressionStatus` (`api-v1.ts`) runs `loadRoutineStatus` twice per request.
This grows with the training history. There is no profiling evidence, and for one
user it may stay fast for a long time.
**Suggested fix:** Reuse the already loaded routine status in
`loadProgressionStatus`. Leave the rest until a measurement shows it is slow.
**Resolution:** Note 2026-12-23 (F-20): measured from this PC with 9 exercises, one history query for all of them opened
a workout in 736 ms instead of 1,044 ms. It reads the whole history of those exercises. The other points are not measured.
Fixed 2026-12-23: opening a workout reads the previous sets and the histories once for all exercises, with 5 sessions per
exercise, and `loadProgressionStatus` loads the routine status once. Median from this PC: 923 to 713 ms (57 to 19 SQL
queries) and 559 to 458 ms (20 to 12), with the same data in the 21 completed sessions. `loadTopPRs`, the exercise
progress and `loadRoutineStatus` still read every completed set. The first two need them, and take about 330 ms each
with 555 sets; the third takes about 460 ms. Left as they are until they feel slow.
Closed 2026-12-23 by /audit: old and new code gave the same data for all 49
stored sessions, also with deload weeks simulated in memory. A failing read still
rejects once, with nothing left unhandled. No new defect found.
