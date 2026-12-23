# Fix: Borrar la copia JSON de la rutina

**Type:** Fix
**Status:** verified
**Branch:** fix/borrar-la-copia-json-de-la-rutina
**Fixes:** F-25

## El problema

`docs/rutina.json` se añadió el 2026-12-16 como copia de la rutina. Desde
`e2abff6` (2026-12-22) ya no coincide con ella: en Push sigue el press de
palancas en lugar de los fondos en máquina, y los talones de pie tienen 6 series
en lugar de 4 en Legs A y Legs B. Ningún código la lee, pero quien la abra ve la
rutina vieja, y volverá a quedar atrasada con cada cambio.

**Suposición:** se borra en lugar de volver a exportarla. Es la opción sugerida
en F-25, y `GET /api/v1/fitness/routine` ya devuelve la rutina actual.

## El arreglo

- Borrar `docs/rutina.json`. Queda en el historial de git (`fc65065`).

No cambia: la rutina (`src/lib/fitness/seed-data.ts`), la base de datos, la API
ni los archivos de `blueprint/history/`. El de la 47a menciona la copia, pero es
un registro de lo que se hizo entonces.

## Pasos

1. [x] Borrar el archivo.
   **Hecho cuando:** `docs/rutina.json` no existe, `git grep "rutina\.json"` solo
   encuentra menciones dentro de `blueprint/`, y pasan `npm test`,
   `npm run lint` y `npm run build`.

No lleva prueba nueva: no cambia ninguna lógica.

## Verificar

- Abrir `/docs`, probar `GET /api/v1/fitness/routine` y ver en Push los fondos
  en máquina, y 4 series de talones de pie en Legs A y Legs B.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":1410,"specSha256":"3d6c9318fc2b79ed373a047a63c6540d7e890b0d632da32910365324a9047d54","branch":"refs/heads/fix/borrar-la-copia-json-de-la-rutina","head":"dc527b79f1ea3cafc119ca73c0081a4a1fd8de1f","baseRef":"refs/heads/master","baseCommit":"dc527b79f1ea3cafc119ca73c0081a4a1fd8de1f","sourceTree":"f0f0556c670190573161b28ccbc822972994e9e4","landing":"local-merge","absentOptional":[]} -->

## Findings

### borrar-la-copia-json-de-la-rutina/F-24 [P3] closed - Editing the checklist order during a session can mark the wrong item

**File:** src/lib/fitness/sessions.ts:516
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** The web client and the Android app still send positions
(`warmupChecked`/`cooldownChecked`), and the client keeps the list it loaded
when the session opened. If `gym-checklist.ts` is pushed with items reordered,
inserted or removed while a session is in progress, the next autosave maps the
old positions onto the new list and stores the wrong ids. Positions past the end
are ignored, so nothing crashes; the check just lands on another item. The trial
expects content edits, so this is reachable.
**Suggested fix:** 47c should make the web client mark items by id through the
47b endpoint, and the Android app should move to it too. Until then, edit the
lists between sessions only. Changing a title or description is safe.
**Resolution:** Partial (47c, 2026-12-18): the web marks items by id through `PUT /api/fitness/sessions/[id]/checklist` and no longer sends positions. Stays open until the Android app does the same. Fixed 2026-12-19: Android marks by id since its feature 26, and `PATCH` no longer accepts positions.
Closed 2026-12-23 by /audit: `sessionUpdateInput` and `updateDraft` no longer read positions, `setChecklistItem`
checks the id against the current list, and neither the web nor Android 1.4 sends them. The repair adds no new defect.

### borrar-la-copia-json-de-la-rutina/F-25 [P3] closed - The JSON copy of the routine is out of date

**File:** docs/rutina.json:33
**Found:** 2026-12-23 by /audit (scope: commits since 266ec80; lens: quality)
**Why it matters:** The file was added on 2026-12-16 as a copy of the current
routine. Since `e2abff6` (2026-12-22) it no longer matches: Push still lists the
lever chest press instead of the seated dips, and the standing calf raises keep 6
sets instead of 4 on both leg days. The app and the database are right, and no
code reads the file, so only a person or tool that opens it gets the old routine.
**Suggested fix:** Delete the file. `GET /api/v1/fitness/routine` returns the
current routine. Current requirement lost: none. The user decides, since it is
their document; the alternative is to export it again after each change.
**Resolution:** Fixed 2026-12-23: file deleted; the user approved it by running `/implement` on the spec.
Closed 2026-12-23 by /audit: the file is gone, nothing outside `blueprint/` names it, the Android repo does not
either, and `loadRoutine` returns the same fields from the database. The repair adds no new defect.
