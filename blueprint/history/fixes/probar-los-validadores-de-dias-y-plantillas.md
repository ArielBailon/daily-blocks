# Fix: Probar los validadores de días y plantillas

**Type:** Fix
**Status:** verified
**Branch:** fix/probar-los-validadores-de-dias-y-plantillas
**Fixes:** F-17

## El problema

`src/lib/validation/day.ts` y `src/lib/validation/preset.ts` son los únicos
validadores sin archivo de pruebas. Deciden qué aceptan generar un día, editar
un bloque y crear o editar una plantilla. Si alguien cambia un límite o quita una
regla por error, ninguna prueba dedicada a ellos avisa.

Es lo último que falta de F-17: el autoguardado y `updateDraft` ya tienen pruebas.

**Suposición:** el comportamiento actual es el correcto. Las pruebas lo fijan tal
como está; si al escribirlas aparece un error, se para y se revisa esta spec.

## El arreglo

Dos archivos nuevos, con el estilo de `src/lib/validation/focus.test.ts`. No
cambia ningún validador, ruta ni documento.

**`src/lib/validation/day.test.ts`**

- `generateDayInput`: acepta horas en `:00` y `:30`, con y sin `presetId` y
  `confirmRemoval`. Rechaza:
  - `06:15`, `24:00` y `6:30`: «Las horas deben terminar en :00 o :30».
  - Una hora ausente: «La hora es obligatoria».
  - Inicio igual o posterior al fin: «La hora de inicio debe ser menor que la de fin».
  - `presetId` 0, negativo o decimal.
- `blockUpdateInput`: acepta cada campo por separado, recorta los espacios de
  `activity`, y acepta `activity: ""` y `tag: null` como cambios (así se borran).
  Acepta 200 caracteres y rechaza 201: «La actividad no puede superar 200
  caracteres». Rechaza una etiqueta desconocida («Etiqueta inválida») y un cuerpo
  sin campos conocidos («No hay cambios que guardar»).

**`src/lib/validation/preset.test.ts`**

- `createPresetInput`: recorta el nombre; acepta 1 y 50 caracteres. Rechaza uno
  vacío o de solo espacios («El nombre no puede estar vacío») y uno de 51 («El
  nombre no puede superar 50 caracteres»). Rechaza `copyFromId` 0, negativo o
  decimal.
- `updatePresetInput`: acepta cada campo por separado y una lista de bloques
  vacía. Rechaza `isDefault: false` («Solo se puede marcar como predeterminada»)
  y un cuerpo sin campos conocidos («No hay cambios que guardar»).
- Bloques: acepta los 48 del día. Rechaza 49 («Máximo 48 bloques»), una hora
  repetida («Hay horas repetidas»), una hora fuera de `:00`/`:30`, una actividad
  de 201 caracteres y una etiqueta desconocida. `tag` es obligatorio, aunque
  puede ser `null`.

## Pasos

1. [x] Escribir los dos archivos de pruebas.
   **Hecho cuando:** las pruebas nuevas cubren cada caso de arriba y pasan; al
   romper a propósito cada regla (límites 200, 50 y 48, recorte de espacios, orden
   de horas, horas repetidas, «No hay cambios que guardar» e `isDefault`), falla
   al menos una, y el validador se restaura después; y pasan `npm test`,
   `npm run lint` y `npm run build`.

## Verificar

- `npx vitest run src/lib/validation/day.test.ts src/lib/validation/preset.test.ts`
  pasa, y `git diff` no muestra cambios en `day.ts` ni en `preset.ts`.
- Tras `/audit current`, F-17 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3054,"specSha256":"52f9ed926f4841a1be6239e40d768ef3fbdcaeca01170358d1d23bb84ecb15d6","branch":"refs/heads/fix/probar-los-validadores-de-dias-y-plantillas","head":"92497fd4352d655d57c9dae71113a98a9d581ee9","baseRef":"refs/heads/master","baseCommit":"92497fd4352d655d57c9dae71113a98a9d581ee9","sourceTree":"ff10e6b25fde14b7bed8b6b65ae09c1fd0b1a30c","landing":"local-merge","absentOptional":[]} -->

## Findings

### probar-los-validadores-de-dias-y-plantillas/F-17 [P3] closed - Request validators and the autosave logic have no tests

**File:** src/lib/validation/day.ts:1
**Found:** 2026-12-17 by /audit (scope: full; lens: tests)
**Why it matters:** The standards put validators in the test scope, but
`validation/day.ts` and `validation/preset.ts` have no test file. The autosave
merge, retry and exit logic in `useSessionAutosave.ts` and the `updateDraft`
transaction are also untested, which is where F-08 and F-12 were found. The 874
existing tests pass, with none skipped or focused.
**Suggested fix:** Add small tests for the two validators, and cover the autosave
and `updateDraft` behavior as part of the F-08 and F-12 repairs.
**Resolution:** Partly covered 2026-12-17: the autosave logic now has
`src/lib/fitness/autosave.test.ts`. Still missing: `validation/day.ts`,
`validation/preset.ts` and `updateDraft`.
Note 2026-12-23: `updateDraft` is now covered in `sessions.test.ts`. Still missing: `validation/day.ts` and
`validation/preset.ts`.
Fixed 2026-12-23: both validators now have tests, `day.test.ts` and `preset.test.ts`.
Closed 2026-12-23 by /audit: every file in `src/lib/validation` has tests, none skipped or focused, and the new ones
failed for each of the 21 rules broken on purpose. The validators did not change. The repair adds no new defect.
