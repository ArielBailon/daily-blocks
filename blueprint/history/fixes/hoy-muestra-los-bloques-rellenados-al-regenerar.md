# Fix: Hoy muestra los bloques rellenados al regenerar

**Type:** Fix
**Status:** verified
**Branch:** fix/hoy-muestra-los-bloques-rellenados-al-regenerar
**Fixes:** F-13

## The problem

Al pulsar "Generar día" en un día que ya existe, `generateDay`
(`src/lib/daily-plan.ts:73`) rellena en su sitio los bloques vacíos con el texto y
la etiqueta de la plantilla, y conserva sus ids. Después `GenerateDayForm` llama a
`router.refresh()`. Pero `BlockRow` (`src/components/hoy/BlockRow.tsx:43-45`) copia
`initialActivity`, `initialCompleted` e `initialTag` a su estado solo al montarse,
y `BlockList` (`src/components/hoy/BlockList.tsx:80`) usa `key={block.id}`. La fila
no se vuelve a montar y sigue vacía hasta recargar la página, aunque el servidor ya
guarda el texto y la etiqueta.

La spec 13b eligió ese estado local cuando generar nunca cambiaba un bloque que ya
existía. La feature 19 añadió el relleno después.

## The fix

Volver a montar solo las filas cuyo contenido en el servidor cambió. La `key` de
`BlockRow` en `BlockList` pasa de `block.id` a una clave con el id, el texto y la
etiqueta que manda el servidor. Para poder probarla sin DOM, la clave sale de una
función pura nueva, `blockRowKey(block)`, en `src/lib/blocks.ts`.

- Una fila que la generación rellenó cambia de clave, se vuelve a montar y muestra
  el texto y la etiqueta nuevos.
- Una fila que la generación no tocó conserva la misma clave y su estado local,
  como pide 13b ("Don't re-sync local state from props on every render"). No se
  sincroniza el estado con las props en cada render.
- No cambia `BlockRow` ni su cola de guardado. Si la fila tenía un texto esperando
  la pausa de escritura, la limpieza que ya existe lo envía al desmontarse.
- En Hoy, `router.refresh()` solo lo llaman "Generar día" y "Vaciar" (Vaciar deja
  la lista vacía). Así que en la práctica la clave solo cambia al generar.

Suposiciones:

- Queda fuera una carrera de menos de un segundo: escribir en un bloque vacío y
  pulsar "Generar día" antes de que termine su guardado. Si en ese momento la
  fila tiene un cambio en cola detrás de otro en vuelo, ese cambio en cola se
  pierde al volver a montarse. Ya hoy el resultado de esa carrera depende de qué
  petición llegue antes.
- No se usa una marca de tiempo del render del servidor como clave: volvería a
  montar todas las filas, también las que no cambiaron.

## Build steps

- [x] **1. Clave de fila por contenido del servidor.** Añadir
  `blockRowKey({ id, activity, tag })` en `src/lib/blocks.ts` y usarla como `key`
  de `BlockRow` en `BlockList`. Añadir tests en `src/lib/blocks.test.ts`.
  **Done when:** los tests nuevos pasan: la clave cambia cuando cambian el texto o
  la etiqueta del mismo id, no cambia si son iguales, y dos ids distintos con el
  mismo contenido dan claves distintas (fallan antes porque la función no existe).
  `BlockList` usa `key={blockRowKey(block)}`. `npm test`, `npm run lint`,
  `npx tsc --noEmit` y `npm run build` terminan sin errores.

## Verify

- `npm test`, `npm run lint`, `npx tsc --noEmit` y `npm run build`.
- En la app (el `.env` apunta a la base real, así que generar escribe datos reales
  y necesita tu permiso): elige un día futuro con plantilla y genera con un
  horario corto. Luego amplía el horario, o borra el texto y la etiqueta de un
  bloque que la plantilla rellena, y pulsa "Generar día" otra vez. Los bloques
  rellenados muestran el texto y la etiqueta sin recargar. Un bloque en el que
  escribiste antes de generar sigue con tu texto.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3560,"specSha256":"bd55688b080120772b67d48b593e6bd2fdf487aec02b75313adaaf776532485c","branch":"refs/heads/fix/hoy-muestra-los-bloques-rellenados-al-regenerar","head":"11279f1ff5129dafb168650a3a971cde0066a076","baseRef":"refs/heads/master","baseCommit":"11279f1ff5129dafb168650a3a971cde0066a076","sourceTree":"1dff77270e2503cbea95f5500706a3f280730937","landing":"local-merge","absentOptional":[]} -->

## Findings

### hoy-muestra-los-bloques-rellenados-al-regenerar/F-13 [P2] closed - Hoy does not show blocks filled by generating an existing day again

**File:** src/components/hoy/BlockRow.tsx:43
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** "Generar día" fills existing empty blocks in place, keeping
their ids (`src/lib/daily-plan.ts`), and then calls `router.refresh()`.
`BlockRow` copies its props into state on mount and `BlockList` keys it by block
id, so a row that was empty keeps showing empty until a full reload, although the
server already stores the routine's text and tag. Spec 13b chose that local state
when generating never changed an existing block; feature 19 added the fill later.
Found by reading the code, not observed in the browser.
**Suggested fix:** Remount the rows after a successful generate (for example, a
key that changes with the generation), without re-syncing state on every render,
which 13b rules out.
**Resolution:** Fixed in fix/hoy-muestra-los-bloques-rellenados-al-regenerar: `BlockList` keys each
`BlockRow` with `blockRowKey` (`src/lib/blocks.ts`), the block id plus the server text and tag, so only
rows that generating filled remount. Closed 2026-12-17 by /audit (scope: current): the key changes only
when the server text or tag of a block changes, and on Hoy only "Generar día" and "Vaciar" refresh the
page, so untouched rows keep their local state (13b). A pending typed save is flushed by the existing
unmount cleanup. The 4 new `blockRowKey` tests pass; the remount itself was not observed in a browser.
