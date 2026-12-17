# Fix: Avisos de bloques que no se llegan a programar

**Type:** Fix
**Status:** verified
**Branch:** fix/avisos-de-bloques-que-no-se-llegan-a-programar
**Fixes:** F-11

## The problem

Si QStash falla al programar un aviso de bloque, ese aviso se pierde para
siempre, aunque el día se vuelva a sincronizar con QStash ya recuperado.

- `schedulePush` (`src/lib/notifications/scheduler.ts:82`) guarda la fila como
  `SCHEDULED` antes de publicar en QStash. Si la publicación falla, la fila queda
  `SCHEDULED` sin `providerMessageId`.
- `syncDayBlockPushes` (`src/lib/notifications/block-sync.ts:54`) compara solo la
  hora y el mensaje. Ve la fila igual, la cuenta como `unchanged` y no publica.

Reproducido en la auditoría con las funciones reales y un almacén en memoria: la
primera sincronización, con QStash caído, devuelve `null`; la segunda, con QStash
bien, devuelve `{ scheduled: 0, unchanged: 1 }` y no publica nada.

Hay un segundo fallo en la misma función, encontrado leyendo el código. Los avisos
sobrantes se cancelan al final, así que un error al programar se salta las
cancelaciones. El aviso de un bloque que ya quitaste puede sonar igual.

## The fix

**Un aviso cuenta como programado solo si QStash confirmó el mensaje.**

1. `listScheduled` devuelve también `providerMessageId`, que ya existe en la
   tabla.
2. `syncDayBlockPushes` cuenta un aviso como `unchanged` solo si además tiene
   `providerMessageId`. Si no lo tiene, lo vuelve a programar.
3. Las cancelaciones se hacen antes de programar.

Las filas sin confirmar siguen en la lista, para que se puedan cancelar si su
bloque desaparece. Puede que QStash sí recibiera el mensaje y solo se perdiera la
respuesta.

No hace falta una migración, otro estado en la tabla ni otra dependencia. Las
filas que ya estén así en producción se arreglan en la siguiente sincronización de
su día.

**No debe romper (contrato de 35b y 30c):**

- Un aviso ya confirmado con la misma hora y el mismo mensaje no se vuelve a
  publicar, para no gastar el límite de QStash.
- Un aviso no suena dos veces: cada reprogramación sube la versión y la entrega
  solo acepta la versión vigente.
- La sincronización nunca hace fallar la petición que la llama. Los errores se
  registran y devuelve `null`.
- Un día cerrado o sin plan cancela todo lo pendiente.

**Fuera de alcance:**

- Un reintento automático. La recuperación ocurre en la siguiente sincronización:
  al generar o vaciar el día, al cambiar el texto o la etiqueta de un bloque, o al
  guardar los ajustes de avisos. Si nada de eso pasa antes de la hora del aviso,
  no suena.
- Seguir con los demás avisos tras el primer error. El cliente de QStash ya
  reintenta 5 veces los fallos de red, unos 4 segundos por aviso, y la petición
  espera a que termine. Con QStash caído, generar un día con muchos avisos podría
  tardar cerca de un minuto. Los que faltan se programan en la siguiente
  sincronización.
- El aviso del descanso entre series, que se programa por otro camino.

**Suposiciones:**

- Dos sincronizaciones del mismo día a la vez pueden publicar un mensaje de más,
  si una ve la fila antes de que la otra reciba la confirmación. Ese mensaje lleva
  una versión vieja y no suena.
- Con QStash caído, quitar un bloque puede tardar unos 4 segundos más, porque
  ahora sí se intenta cancelar su aviso.

## Build steps

- [x] **1. Reprogramar lo no confirmado.** Cambiar `block-sync.ts` y
      `listScheduled` en `scheduler-config.ts`.
      - Escribir primero los tests de los casos 1 y 3 en `block-sync.test.ts` y
        verlos fallar con el código actual. El caso 1 usa el `schedulePush` real
        con un almacén en memoria.
      - Done when pasan estos casos:
        1. QStash falla en la primera sincronización y funciona en la segunda: la
           segunda publica todos los avisos del día y cada uno queda con su
           `providerMessageId`.
        2. Una tercera sincronización sin cambios no publica nada y los cuenta
           como `unchanged`.
        3. Con un bloque quitado y QStash fallando al programar otro, el aviso del
           bloque quitado se cancela.
        4. Un aviso sin confirmar cuyo bloque ya no existe se cancela.
      - Done when los tests actuales de `block-sync.test.ts` pasan sin cambiar lo
        que comprueban (sus avisos de ejemplo solo ganan `providerMessageId`), y
        `scheduler.test.ts` pasa sin cambios.
      - Done when `npm test`, `npm run lint`, `npx tsc --noEmit` y
        `npm run build` pasan.
      - Resultado: los casos 1 y 3 fallaban con el código anterior. En el caso 1,
        la segunda sincronización publicaba 1 de los 2 avisos. Con el arreglo
        pasan los cuatro casos, y los 904 tests del proyecto. El punto 2 de Verify
        queda para después de desplegar.

## Verify

1. `npm test`, desde una ruta con `C:` en mayúscula.
2. Después de desplegar, en la app: genera o edita un día con un bloque que
   empiece en unos 10 minutos y comprueba que el aviso llega una sola vez. Esto
   confirma que el camino normal sigue igual; la caída de QStash solo se prueba
   con los tests.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5153,"specSha256":"72a6dcfbe3d5c6650af58efe42df3ecd04f664d221f4c74bc35110406ea4131c","branch":"refs/heads/fix/avisos-de-bloques-que-no-se-llegan-a-programar","head":"de2aed02fcbf50611f740fd27816cc44b526492c","baseRef":"refs/heads/master","baseCommit":"de2aed02fcbf50611f740fd27816cc44b526492c","sourceTree":"e75b300a2a5b6b7d9d7afa792d20c5bacd62a113","landing":"local-merge","absentOptional":[]} -->

## Findings

### avisos-de-bloques-que-no-se-llegan-a-programar/F-11 [P2] closed - A push whose publish failed is never sent or retried

**File:** src/lib/notifications/scheduler.ts:82
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** `schedulePush` stores the row as `SCHEDULED` before calling
QStash. If the publish throws, the row stays `SCHEDULED` with no
`providerMessageId`, and the next `syncDayBlockPushes` sees the same time and
payload and counts it as `unchanged`. Reproduced with the real functions and an
in-memory store: first sync with QStash down returns `null`, second sync with
QStash up returns `{ scheduled: 0, unchanged: 1 }` and publishes nothing. The
first error also stops the remaining pushes of that day.
**Suggested fix:** Treat a `SCHEDULED` row without `providerMessageId` as not
scheduled in the block sync, so the next sync publishes it.
**Resolution:** Fixed 2026-12-17. The block sync counts a push as `unchanged` only
when its row has a `providerMessageId`, so the next sync publishes what QStash did
not accept. It also cancels before it schedules: a failed publish used to skip the
cancellations, and the push of a removed block stayed pending. Both cases failed in
`block-sync.test.ts` before the repair and pass now, with the real `schedulePush`
over an in-memory table. The first error still stops that day's remaining pushes
until the next sync, and there is no automatic retry, as the spec states. Closed
2026-12-17 by /audit (scope: current; all lenses): run with the real Prisma queries
on a local in-memory Postgres and the real QStash client against a stub server. A
row left by the old code is published on the next sync, a further sync publishes
nothing, a removed block is cancelled while QStash fails, and three syncs at once
deliver each push once. Not run against QStash itself.
