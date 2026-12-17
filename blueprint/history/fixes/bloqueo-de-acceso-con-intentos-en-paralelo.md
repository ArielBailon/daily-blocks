# Fix: Bloqueo de acceso con intentos en paralelo

**Type:** Fix
**Status:** verified
**Branch:** fix/bloqueo-de-acceso-con-intentos-en-paralelo
**Fixes:** F-10

## The problem

El bloqueo tras 5 contraseñas erróneas se puede saltar enviando los intentos a
la vez. Es la única protección de una app pública.

`attemptLogin` (`src/lib/auth/login.ts:27`) lee la fila de `LoginThrottle`,
comprueba la contraseña, que es lento a propósito, y después guarda un número de
fallos calculado con la fila que leyó al principio. Las peticiones que llegan
juntas leen el mismo número y guardan el mismo resultado:

- 20 intentos en paralelo cuentan como 1 fallo.
- Los 20 comprueban la contraseña, aunque el límite sea 5.

Encontrado leyendo el código. El primer paso lo reproduce con un test.

## The fix

**Contar el intento antes de comprobar la contraseña, y que cada intento cuente.**

1. Leer la fila. Si está bloqueada, responder `LOCKED` sin comprobar la
   contraseña.
2. Guardar el intento como fallo con `afterFailure`, solo si la fila sigue igual
   que al leerla (mismos `failures` y `windowStart`). Sin fila previa, crearla.
3. Si otra petición se adelantó, volver al punto 1. Termina solo: cada vuelta
   perdida es un intento ajeno ya contado, y al quinto la fila queda bloqueada.
4. Comprobar la contraseña. Si es correcta, borrar la fila, como hoy. Si no, el
   fallo ya está guardado.

Las reglas siguen en `throttle.ts`, sin cambios. No hace falta SQL propio, una
transacción abierta, una migración ni otra dependencia. Se descarta bloquear la
fila con `FOR UPDATE` porque una ráfaga de intentos dejaría conexiones a la base
de datos esperando en cola.

**No debe romper (contrato de 30a y `docs/mobile-api.md`):**

- 5 fallos en 15 minutos desde la misma clave la bloquean 15 minutos.
- Un acceso correcto borra la cuenta. Con la clave bloqueada, la contraseña no se
  comprueba.
- El quinto fallo ya responde `LOCKED`. Si el quinto intento es correcto, entra.
- Las respuestas no cambian: `401` con `INVALID` y "Contraseña incorrecta"; `429`
  con `LOCKED`, "Demasiados intentos. Intenta de nuevo en N min.",
  `retryAfterMin` y `Retry-After`.

**Fuera de alcance:**

- Limitar intentos repartidos entre muchas IP. El límite es por IP, así que cada
  una tiene sus 5; ahí protege que la contraseña sea larga y única.
- Cambiar los valores del límite.

**Suposiciones:**

- Si el servidor se cae entre contar el intento y comprobar la contraseña, ese
  intento queda como fallo, aunque la contraseña fuera correcta.
- Si entras mientras otra petición de tu misma IP falla a la vez, la cuenta
  vuelve a cero, como hoy.
- Un acceso correcto hace una escritura más en la base de datos.

## Build steps

- [x] **1. Contar cada intento.** Crear `src/lib/auth/login.test.ts` con un
      Prisma simulado en memoria y cambiar `attemptLogin`.
      - Escribir primero el test en paralelo y verlo fallar con el código actual.
      - Done when pasan estos casos:
        1. 20 contraseñas erróneas en paralelo, sin fila previa: la contraseña se
           comprueba 5 veces, 4 responden `INVALID`, 16 responden `LOCKED` y la
           fila queda bloqueada.
        2. Lo mismo con 3 fallos previos: se comprueba 2 veces.
        3. 5 fallos seguidos, uno tras otro: 4 `INVALID` y el quinto `LOCKED`.
        4. Con la clave bloqueada, la contraseña correcta responde `LOCKED` y no
           se comprueba.
        5. Con 4 fallos previos, la contraseña correcta entra y borra la fila.
        6. Cuando el bloqueo ya venció, varios fallos en paralelo empiezan una
           ventana nueva y cuentan todos.
        7. Una clave bloqueada no afecta a otra.
      - Done when un error de la base de datos que no sea por haberse adelantado
        otra petición sigue llegando a la ruta, que responde `500`.
      - Done when `npm test`, `npm run lint`, `npx tsc --noEmit` y
        `npm run build` pasan, y `throttle.test.ts` pasa sin cambios.
      - Resultado: con el código anterior, los 20 intentos en paralelo
        comprobaban la contraseña y fallaban 3 de los 8 tests. Con el arreglo
        pasan los 8, y los 901 del proyecto. La fila nueva se crea con
        `createMany` y `skipDuplicates`, que indica si otra petición se
        adelantó sin tener que capturar un error. El punto 2 de Verify no se ha
        hecho.

## Verify

1. `npm test`, desde una ruta con `C:` en mayúscula.
2. Con `npm run dev`, enviar 10 contraseñas erróneas a la vez a
   `POST /api/auth/login` con una cabecera `x-forwarded-for` de prueba: 4
   responden `401` y 6 responden `429`. Con otra clave, el acceso normal sigue
   funcionando.

El punto 2 escribe una fila de prueba en la base de datos real: pedir permiso
antes y borrar solo esa fila al terminar.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4801,"specSha256":"77a0114e8f50d0e48cb9a3e54aee24012bca6d5b38eca41e8657a7df5b85bf21","branch":"refs/heads/fix/bloqueo-de-acceso-con-intentos-en-paralelo","head":"94c6ec739e1f1f3f2ae9e9f1d4cc9c019391b49e","baseRef":"refs/heads/master","baseCommit":"94c6ec739e1f1f3f2ae9e9f1d4cc9c019391b49e","sourceTree":"dd050e816903d7193d627fee87a54b55af07358c","landing":"local-merge","absentOptional":[]} -->

## Findings

### bloqueo-de-acceso-con-intentos-en-paralelo/F-10 [P2] closed - Parallel wrong passwords are counted as one by the login throttle

**File:** src/lib/auth/login.ts:27
**Found:** 2026-12-17 by /audit (scope: full; lens: security)
**Why it matters:** `attemptLogin` reads the throttle row, runs the slow password
check, and then writes an absolute failure count computed from the row it read.
Requests that arrive together all read the same count and all write the same next
value, so many guesses can cost one failure and the lock after repeated failures
can be exceeded. This password is the only barrier of a public app. Found by
reading the code path; not reproduced against a database. The slow hash and the
password's own strength limit the practical gain.
**Suggested fix:** Count the attempt atomically before verifying the password
(one upsert with `increment`, or a row lock in a transaction), and clear it on
success.
**Resolution:** Fixed 2026-12-17. `attemptLogin` stores the attempt as a failure
before verifying the password, only if the row is unchanged since it was read, and
reads again otherwise. `src/lib/auth/login.test.ts` sends 20 wrong passwords at once
against an in-memory Prisma: 20 were verified before the repair, 5 after. Closed
2026-12-17 by /audit (scope: current; all lenses): the login route was run against a
local in-memory Postgres. 10 wrong passwords at once counted as 1 failure with the
old code; now 4 answer `401` and 6 `429`, also after an expired lock. The count is
written by one conditional `UPDATE` or one `INSERT ... ON CONFLICT DO NOTHING`, and
a database error still answers `500`. Not run against the production database.
