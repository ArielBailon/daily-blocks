# Fix: Dejar de aceptar la checklist por posiciones

**Type:** Fix
**Status:** verified
**Branch:** fix/dejar-de-aceptar-la-checklist-por-posiciones
**Fixes:** F-24

## El problema

`PATCH /api/fitness/sessions/[id]` todavía acepta `warmupChecked` y
`cooldownChecked`, que son posiciones. `updateDraft`
(`src/lib/fitness/sessions.ts`) las convierte en ids con la lista actual, así que
un cliente con una lista vieja marca otro ítem.

Ningún cliente actual las envía:

- La web marca por id desde 47c.
- La app Android marca por id desde su feature 26 (`b2a878d`, 2026-12-18),
  incluida desde la versión 1.2.

**Suposición:** el teléfono tiene la app en 1.2 o más nueva (la actual es 1.4).
Con una versión anterior, sus checks de Entrada y Salida dejarían de guardarse.

## Requisitos

- [47] Compatibilidad con Android: `warmup`/`cooldown` y
  `warmupChecked`/`cooldownChecked` de `SessionDto` y `PATCH` se siguen
  sirviendo, calculados desde los ids, para no romper la app actual mientras
  migra a los endpoints nuevos: «sí».

La migración ya terminó, así que este fix retira solo la escritura por `PATCH`.
Los cuatro campos de `SessionDto` se siguen sirviendo igual. Aprobar esta spec
aprueba ese cambio en la decisión.

## El arreglo

- `src/lib/validation/fitness.ts`: quitar `warmupChecked` y `cooldownChecked` de
  `sessionUpdateInput`, y el esquema `checklist` si queda sin uso. Un `PATCH`
  que solo traiga esos campos se rechaza como cualquier cuerpo sin campos
  válidos; junto a otros campos, se ignoran.
- `src/lib/fitness/sessions.ts`: quitar su escritura en `updateDraft`.
- `src/lib/fitness/gym-checklist.ts`: quitar `idsAt`, que queda sin uso, y sus
  pruebas. `checkedIndices` se queda.
- `docs/mobile-api.md`: quitar la fila de los dos campos en `PATCH` y la
  mención en el ejemplo o texto de escritura, si la hay.
- `blueprint/context/decisions.md`: anotar en la línea de compatibilidad [47]
  que `PATCH` ya no acepta las posiciones.

No cambia: `SessionDto`, `GET`/`PUT …/checklist`, la base de datos ni
`kairos-android`.

## Pasos

1. [x] Quitar la escritura por posiciones, sus pruebas y su documentación.
   **Hecho cuando:** una prueba que antes fallaba demuestra que
   `sessionUpdateInput` rechaza `{ warmupChecked: [1] }` y que con
   `{ warmupChecked: [1], cardioDone: true }` solo queda `cardioDone`, y pasan
   `npm test`, `npm run lint` y `npm run build`.

## Verificar

- En la web y en la app Android, marcar y desmarcar un ítem de Entrada y otro
  de Salida en una sesión en curso, recargar y comprobar que se conservan.
- Tras aprobar el hallazgo en `/audit`, F-24 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":2646,"specSha256":"153cad0ec1ad808a36226d09f25bfd928c5b68810f3cd57dd716172d4301e32b","branch":"refs/heads/fix/dejar-de-aceptar-la-checklist-por-posiciones","head":"266ec8099bbc408173b363817ef666f7164a6760","baseRef":"refs/heads/master","baseCommit":"266ec8099bbc408173b363817ef666f7164a6760","sourceTree":"a067441a018206a7196fbf40fc13023eb03d5888","landing":"local-merge","absentOptional":[]} -->
