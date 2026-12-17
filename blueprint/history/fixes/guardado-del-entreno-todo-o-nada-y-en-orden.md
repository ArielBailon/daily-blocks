# Fix: Guardado del entreno todo o nada y en orden

**Type:** Fix
**Status:** verified
**Branch:** fix/guardado-del-entreno-todo-o-nada-y-en-orden
**Fixes:** F-12

## The problem

`updateDraft` (`src/lib/fitness/sessions.ts:452`), que atiende
`PATCH /api/fitness/sessions/[id]`, tiene dos fallos. Los dos están reproducidos
con el código actual y un Postgres 17 local y temporal.

**1. Un guardado rechazado puede quedar a medias.** La función hace `return` con
el rechazo dentro de la transacción, y eso confirma lo ya escrito. Un envío con un
ejercicio que no es de la sesión respondió "inválido", pero guardó el
calentamiento, el cardio, la nota fija y las series del primer ejercicio.

**2. No espera a las otras operaciones de la misma sesión.** El descanso
(`applyRestOp`) bloquea la fila de la sesión; `updateDraft` y `finishSession` no.

| A la vez | Resultado |
|---|---|
| Dos guardados del mismo ejercicio | Uno falla con `500` en 60 de 60 |
| Un guardado y "Terminar" | El mejor peso queda calculado con las series viejas en 60 de 60 |
| Un guardado y un ✓ que registra el descanso | El descanso real se pierde en 1 de 60 |

Los dos guardados a la vez ocurren en la web al ocultar la app con un guardado en
curso, por la copia de salida de F-08. La cola reintenta, así que no se pierden
series, pero puede salir "Error al guardar la sesión". El caso de "Terminar" no
estaba en F-12. La web espera a que no quede nada pendiente antes de terminar, así
que hace falta otro dispositivo o la app Android.

## The fix

1. **Todo o nada.** Dentro de la transacción de `updateDraft`, un rechazo lanza un
   error propio en vez de hacer `return`. Así la base de datos lo deshace todo.
   Fuera de la transacción, ese error se convierte en el mismo resultado de hoy.
   Cualquier otro error sigue llegando a la ruta, que responde `500`.
2. **En orden.** `updateDraft` y `finishSession` empiezan con el mismo
   `SELECT … FOR UPDATE` sobre la fila de la sesión que ya usa `applyRestOp`. La
   instrucción pasa a una función pequeña que usan las tres.

Sin migración, dependencias ni cambios en los clientes.

**No debe romper:**

- Los códigos y mensajes del PATCH: `404` "Sesión no encontrada", `409` "Esta
  sesión ya no está en curso.", `409` "Este ejercicio ya tiene series hechas" y
  `400` "Ejercicio inválido para esta sesión".
- Terminar otra vez una sesión ya terminada responde con éxito y no escribe nada.
- Lo que hace cada campo del PATCH cuando el envío es válido.

**Fuera de alcance:**

- Un guardado enviado antes de marcar el ✓ que llega después de registrar el
  descanso. Lleva la serie sin marcar y borra ese descanso real, aunque las
  operaciones vayan en orden.
- `generateDay` y las demás transacciones de la app.

**Suposiciones:**

- **Consecuencia de "todo o nada":** si quitas un ejercicio en otro dispositivo
  mientras la web tiene cambios suyos sin guardar, el envío entero se rechaza.
  Hoy se guardan los ejercicios que van antes en la lista. En los dos casos la web
  muestra "Ejercicio inválido para esta sesión" y no puede seguir guardando hasta
  que recargues.
- Un guardado puede esperar unos milisegundos a que termine otra operación de la
  misma sesión.

## Build steps

- [x] **1. Guardado todo o nada y en orden.** Cambiar `sessions.ts`, crear
      `src/lib/fitness/sessions.test.ts` y añadir a `docs/mobile-api.md` que un
      `PATCH` rechazado no guarda nada.
      - Escribir primero los tests y verlos fallar con el código actual. Usan un
        Prisma simulado que distingue si la transacción se confirma o se deshace.
      - Done when pasan estos casos:
        1. Con una nota fija válida y un ejercicio ajeno en el mismo envío, el
           resultado es `invalid` y la transacción se deshace.
        2. Lo mismo al añadir un ejercicio inexistente, al sustituir por uno
           inválido (`invalid`) y al sustituir uno con series hechas (`started`).
        3. Sesión inexistente y sesión cerrada siguen dando `not-found` y
           `closed`.
        4. Un envío válido se confirma y da `{ ok: true }`.
        5. Un error inesperado de la base de datos no se convierte en un rechazo.
        6. `updateDraft`, `finishSession` y `applyRestOp` bloquean la fila antes de
           leer la sesión.
      - Done when, repitiendo la reproducción en el Postgres temporal, el envío
        rechazado no guarda nada y las tres carreras de la tabla dan 0 fallos.
      - Done when `npm test`, `npm run lint`, `npx tsc --noEmit` y
        `npm run build` pasan.
      - Resultado: 7 de los 11 tests nuevos fallaban con el código anterior. En el
        Postgres temporal, el envío rechazado ya no guarda nada y las tres carreras
        dan 0 de 60. Como la del descanso es muy estrecha, también se forzó el orden
        exacto: el descanso se perdía 10 de 10 veces y ahora se conserva 10 de 10.
        Pasan los 915 tests del proyecto. El punto 3 de Verify queda para después de
        desplegar.

## Verify

1. `npm test`, desde una ruta con `C:` en mayúscula.
2. La reproducción con Postgres 17 en un contenedor Docker local y temporal, que
   se borra al terminar. No usa la base de datos real ni queda en el repo.
3. Después de desplegar, en un entreno real: marca series, usa el descanso, oculta
   y vuelve a abrir la app, y termina. El resumen muestra las series y los PR
   correctos.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5420,"specSha256":"3a213417fd0fdd65bab5b3c8f30c9ce0f4902b13b999f13a6748a80e5d5acec7","branch":"refs/heads/fix/guardado-del-entreno-todo-o-nada-y-en-orden","head":"1250e678bba341c67fff787b406ca1cae3093421","baseRef":"refs/heads/master","baseCommit":"1250e678bba341c67fff787b406ca1cae3093421","sourceTree":"f2634f15386ab75765e313b4d84bbafe9785c1cc","landing":"local-merge","absentOptional":[]} -->

## Findings

### guardado-del-entreno-todo-o-nada-y-en-orden/F-12 [P2] closed - A rejected workout update can be half saved, and it is not serialized with the rest timer

**File:** src/lib/fitness/sessions.ts:438
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** Two problems in `updateDraft`. First, it returns
`{ ok: false }` from inside the `$transaction` callback after earlier writes;
returning does not roll back, so a request answered with 400 or 409 can still
have saved notes, checklist values, an added exercise or the first exercises of
the batch. The comment "a bad request changes nothing" holds only for the notes
check. Second, `applyRestOp` locks the session row with `FOR UPDATE` and
`updateDraft` does not, yet `updateDraft` reads the sets, deletes them and
inserts them again. A rest "done" operation that commits between the read and the
insert loses its `restSecActual`, and two overlapping PATCHes can collide on the
set's unique key. Found by reading the code; the race was not reproduced.
**Suggested fix:** Take the same row lock at the start of `updateDraft`, and
throw a typed error (mapped back to the result outside the transaction) instead
of returning once something may have been written.
**Resolution:** Fixed 2026-12-17. A rejection in `updateDraft` is now thrown inside
the transaction, which undoes every write, and mapped back to the same result
outside it. `updateDraft` and `finishSession` take the session row lock that
`applyRestOp` already used. `sessions.test.ts` covers it (7 of its 11 tests failed
before). On a temporary local Postgres 17, before the fix: a rejected request kept
its earlier writes, two parallel saves failed one of them 60 of 60 times, a save
next to finish left an outdated best weight 60 of 60 times, and a forced order lost
the rest 10 of 10 times. After it, none of them happens. Closed 2026-12-17
by /audit (scope: current; all lenses): every write to a session or its sets either
takes the row lock first or is a single statement that takes it, so the locks cannot
wait on each other in a cycle. On Postgres, a rejected request returned its usual
reason with nothing written, so the thrown rejection is mapped back as intended.
