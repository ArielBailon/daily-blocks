# Feature: Historial

**From build-plan:** feature 47d
**Build attempt:** 1
**Branch:** feature/historial
**Status:** verified

## Goal

Cerrar la prueba de la checklist del gym con lo necesario para evaluarla: el
detalle de una sesión terminada dice si la Entrada y la Salida se
completaron, y arriba del Historial un indicador semanal "X/Y checks esta
semana" suma los ítems marcados sobre los ítems totales de las sesiones
terminadas de la semana. Solo cuentan sesiones desde el inicio de la prueba,
fijado con una fecha `desde` en el archivo de contenido.

## Requirements

Del build-plan (47d): «Historial - el detalle de una sesión muestra si
entrada y salida se completaron; indicador semanal "X/Y checks esta
semana".»

Decisiones registradas que aplican (copiadas de `decisions.md`):

- [47] «Historial: en el detalle de una sesión pasada, muestra si la entrada y la salida se completaron. Agrega un indicador semanal simple de cumplimiento (por ejemplo, 8/10 checks esta semana) para evaluar la prueba.»
- [47] Indicador semanal arriba del Historial: ítems marcados / ítems totales de las sesiones terminadas de lunes a domingo: «sí».
- [47] Las marcas antiguas (índices sobre textos que desaparecen) se descartan; el historial solo muestra Entrada/Salida desde el inicio de la prueba, con una fecha `desde` en el archivo de contenido: «sí».
- [47] Contenido en un archivo del repo, no en la base de datos: se edita el archivo y se hace push; sale la tabla `RoutineDayMobility`: «sí» (2026-12-17).

## In scope

- `CHECKLIST_SINCE` en `src/lib/fitness/gym-checklist.ts`: fecha
  `YYYY-MM-DD` del inicio de la prueba, `"2026-12-18"` (el día en que salió
  el contenido por ejercicio), con un comentario de cómo cambiarla.
- `checklistProgress(key, entryChecked, exitChecked)` (pura): marcados y
  total de Entrada y de Salida según las listas actuales del tipo; solo
  cuentan ids que están en la lista.
- Indicador semanal arriba de la lista del Historial (`/fitness/history`),
  texto exacto `{X}/{Y} checks esta semana`.
- Sección "Checklist" en el detalle de una sesión terminada
  (`/fitness/history/[id]`): una fila "Entrada" y otra "Salida" con
  `Completa` o `Incompleta` y `marcados/total`.

## Out of scope

- Cambiar la API (`…/summary`, `GET /api/fitness/sessions`, `…/checklist`)
  o `docs/mobile-api.md`: Android puede leer el detalle con
  `GET …/checklist`; el indicador semanal es solo web.
- Mostrar la checklist en las tarjetas de la lista del Historial.
- Semanas anteriores o navegación por semanas del indicador.
- Cambiar el contenido de la checklist o Workout.

## Build loop

`workflow.stepReview` es `feature`: los pasos se encadenan sin parar y al
final hay un único paquete de revisión. `workflow.checkpointCommits` está
`disabled`: no hay commits por paso. `/complete` hace el commit final. No hay
migración.

## Build steps

- [x] **1. Cálculo de cumplimiento.**
      - `src/lib/fitness/gym-checklist.ts`:
        - `export const CHECKLIST_SINCE = "2026-12-18";` con comentario:
          sesiones anteriores no muestran ni cuentan Entrada/Salida.
        - `checklistProgress(key: string | null, entryChecked: string[],
          exitChecked: string[])` →
          `{ entrada: { done, total }, salida: { done, total } }`, con
          `total` = largo de la lista del tipo y `done` = ítems de la lista
          cuyo id está marcado (ids desconocidos o repetidos no cuentan).
        - `weekChecks(sessions)` →
          `{ done, total }`: suma Entrada + Salida de cada sesión
          (`{ routineDayKey, entryChecked, exitChecked }`).
      - `src/lib/fitness/history.ts`:
        `loadChecklistWeek(today = localDateKey())` → `{ done, total }` de
        las sesiones `COMPLETED` con fecha entre `weekStart(today)` y
        `weekEnd(today)` (lunes a domingo, America/Guayaquil) y no
        anteriores a `CHECKLIST_SINCE`.
      - Tests en `src/lib/fitness/gym-checklist.test.ts`.

      *Done when:* `npx vitest run src/lib/fitness/gym-checklist.test.ts`
      pasa y comprueba:
      - `CHECKLIST_SINCE` tiene forma `YYYY-MM-DD`.
      - Push con `entryChecked: ["tijeras-brazos", "hombro",
        "tijeras-brazos"]` y `exitChecked: ["pectoral", "hombro-posterior",
        "triceps-nuca"]` da Entrada `1/4` y Salida `3/3`; `null` da `0/0` y
        `0/0`.
      - `weekChecks` de una sesión Push con 2 de Entrada y 3 de Salida y una
        Pull sin marcas da `{ done: 5, total: 14 }` (Push 4+3, Pull 4+3);
        sin sesiones, `{ done: 0, total: 0 }`.

- [x] **2. Indicador y detalle en el Historial.**
      - `src/app/fitness/history/page.tsx`: carga `loadChecklistWeek()` junto
        a `loadHistory` (en paralelo) y, entre el encabezado y la lista,
        muestra `{done}/{total} checks esta semana` (cifras en
        `tabular-nums`, texto en `text-muted-foreground`). Con `total` 0
        muestra `Sin sesiones terminadas esta semana`.
      - `src/app/fitness/history/[id]/page.tsx`: si la fecha de la sesión no
        es anterior a `CHECKLIST_SINCE`, carga `loadChecklist(id)` y, si el
        tipo tiene ítems, añade después de "Caminata" una sección "Checklist"
        con el estilo de la de Duración/Series (`ROW_LIST`, `ROW`): filas
        "Entrada" y "Salida", cada una con `Completa` o `Incompleta` y
        `marcados/total` (por ejemplo `Completa · 4/4`,
        `Incompleta · 2/3`). Una lista vacía no tiene fila.

      *Done when:* `npm run build`, `npm run lint` y `npm test` pasan, y en
      el código:
      - El Historial renderiza `{done}/{total} checks esta semana` arriba de
        `HistoryList`, o `Sin sesiones terminadas esta semana` con total 0.
      - El detalle de una sesión con fecha anterior a `CHECKLIST_SINCE` o
        sin día de rutina no muestra la sección "Checklist".
      - Con el servidor en marcha (si el navegador conectado está
        disponible): el Historial muestra el indicador y el detalle de una
        sesión terminada desde el 2026-12-18 muestra Entrada y Salida.

## Files / areas

- `src/lib/fitness/gym-checklist.ts` y su test - fecha y cálculo.
- `src/lib/fitness/history.ts` - `loadChecklistWeek`.
- `src/app/fitness/history/page.tsx` - indicador semanal.
- `src/app/fitness/history/[id]/page.tsx` - sección "Checklist".

## Data / contracts

- Lee `WorkoutSession.date`, `status`, `entryChecked`, `exitChecked` y
  `routineDay.key`; no escribe nada.
- `date` guarda la medianoche UTC del día calendario; el rango de la semana
  se arma con `parseDateKey(weekStart)` y `parseDateKey(weekEnd)`
  (`gte`/`lte`), y `CHECKLIST_SINCE` se compara igual.
- Los totales usan las listas actuales del archivo: si el contenido cambia,
  una sesión vieja se mide contra la lista nueva (las marcas de ids que ya
  no existen no cuentan). Es lo que ya hace `SessionDto`.

## Testing

- Vitest (`npm test`): tests de `checklistProgress` y `weekChecks`. Las
  páginas y la consulta no tienen tests en el repo; se cubren con el build.
- `verification.uiEvidence` es `when-available`: prueba en el navegador solo
  si el usuario arranca el servidor; si no, se dice que no se probó en vivo.

## Notes for the AI

- No hay comando `Verify` declarado; la alternativa es `npm run build` +
  `npm test` + `npm run lint`.
- Reutilizar `weekStart`, `weekEnd`, `localDateKey` de
  `src/lib/fitness/week.ts`, `parseDateKey`/`toDateKey` de `src/lib/date.ts`,
  y los estilos de `components/layout/sections`. Nada de colores nuevos.
- Comparar fechas `YYYY-MM-DD` como texto es válido (mismo formato).
- No tocar `SessionSummary`, sus rutas ni `HistoryList`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":7626,"specSha256":"f846b2f2dfaabdf7ce28d7360d7206047431faba5fe2ccda1e2b544affa849fc","branch":"refs/heads/feature/historial","head":"a30598d8c61233b6a8cec094898880ab63ea45a4","baseRef":"refs/heads/master","baseCommit":"a30598d8c61233b6a8cec094898880ab63ea45a4","sourceTree":"def3af5240231d3df225502a85354d3d8aa56c6d","landing":"local-merge","absentOptional":[]} -->
