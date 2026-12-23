# Fix: Sustituir un ejercicio aunque se pierda la respuesta

**Type:** Fix
**Status:** verified
**Branch:** fix/sustituir-un-ejercicio-aunque-se-pierda-la-respuesta
**Fixes:** F-38

## El problema

«Máquina ocupada» (`src/components/fitness/ActiveWorkout.tsx:354`) trata igual un rechazo del
servidor y una respuesta que no llega: «No se pudo sustituir el ejercicio. Reintenta.». Si el
servidor sí hizo el cambio pero su respuesta se perdió, él tiene el ejercicio nuevo y la tarjeta
sigue mostrando el antiguo:

- **Ejercicio equivocado:** las series que anotas en «Press inclinado con barra» se guardan en
  «Press de pecho en máquina», también su récord, sin ningún error.
- **Guardados bloqueados:** si editas la nota fija de esa tarjeta, todos los guardados fallan
  con «Ejercicio inválido para esta sesión».
- **Reintentar no sirve:** elegir otra vez el mismo sustituto da 400, porque el servidor rechaza
  cambiar un ejercicio por él mismo (`src/lib/fitness/sessions.ts`).

La revisión independiente del arreglo anterior lo reprodujo con la pantalla y la ruta reales. Al
leer el código hay dos huecos más en el mismo flujo:

- Mientras se espera la respuesta puedes cerrar la hoja y anotar series en la tarjeta antigua.
- La petición no tiene límite de tiempo, así que la espera puede no acabar.

## El arreglo

**Regla:** desde que eliges el sustituto hasta saber qué tiene el servidor, esa tarjeta no se
puede editar.

- **Repetir es seguro.** Si la tarjeta ya tiene el ejercicio pedido, el servidor responde bien,
  con la sesión completa y sin tocar sus series, aunque ya haya alguna hecha.
- **Mientras se espera,** la tarjeta queda atenuada y sin poder tocarse (`inert`), como al
  quitar. «Terminar sesión» y «Descartar» esperan desactivados. La petición tiene el mismo
  límite de 20 s que los guardados.
- **Si se sabe que no se sustituyó,** todo sigue como ahora: la tarjeta se desbloquea y la hoja
  muestra «No se pudo sustituir el ejercicio. Reintenta.». Son estos casos:
  - el servidor lo rechaza (400, 404 o 409);
  - fallan los guardados que van delante, y la petición no llega a salir;
  - el móvil está sin conexión (`navigator.onLine` es falso), y no se envía.

  Si ya habías cerrado la hoja, ese mismo aviso sale en la tarjeta.
- **Si no se sabe** (se corta la red, pasan 20 s o hay un error 500), la hoja se cierra y la
  tarjeta sigue bloqueada con «No se sabe si se sustituyó por <ejercicio>. Reintenta.» y un botón
  «Reintentar», que repite la misma petición. Las demás tarjetas funcionan con normalidad y
  «Terminar sesión» vuelve a estar activo.
- **El aviso de arriba** no dice «Los cambios se guardarán al reintentar.» por esta petición: el
  fallo ya sale en la hoja o en la tarjeta.

**Qué cambia para ti:** con señal débil, esa tarjeta puede quedar bloqueada hasta que
«Reintentar» reciba respuesta. A cambio, ninguna serie acaba en otro ejercicio.

**Alternativa descartada:** al fallar, leer la sesión y actualizar la tarjeta. La lectura puede
llegar antes de que el servidor termine el cambio y dar por bueno el ejercicio antiguo. Repetir
la misma petición espera su turno en el servidor y deja un resultado seguro.

**No debe romper:**

- Volver al ejercicio original desde «Máquina ocupada».
- El 409 `Este ejercicio ya tiene series hechas` al cambiar a un ejercicio distinto.
- Añadir y quitar ejercicios, el estado del día y sus esperas.
- La app Android: el cambio del contrato solo convierte un 400 en una respuesta correcta.

**Fuera de alcance:**

- F-39 y el estado del día.
- El límite de tiempo al añadir: repetir un «añadir» que sí llegó duplicaría el ejercicio.
- Las ediciones sin guardar que salen de la cola al sustituir y no vuelven si falla.
- Cómo trata la app Android una respuesta perdida.

## Pasos

1. [x] Aceptar en el servidor una sustitución ya hecha.
   **Hecho cuando:**
   - Un test comprueba que `updateDraft` acepta sustituir por el ejercicio que la tarjeta ya
     tiene, con y sin series hechas, y que no escribe nada. Falla con el código actual.
   - Siguen pasando los tests de sustituto desconocido, tarjeta de otra sesión y series hechas.
   - `docs/mobile-api.md` y `/docs` dicen que repetir la misma sustitución es seguro.
2. [x] Bloquear la tarjeta hasta saber el resultado.
   **Hecho cuando,** con la pantalla y la ruta reales sobre una base de datos temporal en
   memoria y la red simulada:
   - si se pierde la respuesta, la tarjeta queda bloqueada con su mensaje; «Reintentar» muestra
     el ejercicio nuevo y las series anotadas después se guardan en él;
   - si la petición no llegó al servidor, «Reintentar» hace la sustitución;
   - sin respuesta, la espera acaba a los 20 s;
   - un rechazo, un guardado previo fallido y el móvil sin conexión desbloquean la tarjeta con
     el error en la hoja;
   - cerrar la hoja durante la espera no permite editar la tarjeta, y abrir la de otra tarjeta
     no la cierra al llegar la respuesta;
   - secuencias al azar con respuestas perdidas al sustituir acaban sin bloqueos y con cada
     serie en el ejercicio que mostraba la pantalla, salvo lo ya descrito en F-39;
   - pasan `npm test`, `npm run lint` y `npm run build`.

El proyecto no tiene tests de componentes, así que el paso 2 se prueba con simulaciones fuera del
repositorio y la parte visual, a mano.

## Verificar

En un entreno de prueba (escribe en datos reales):

1. Activa el modo avión, pulsa «Máquina ocupada» y elige un sustituto: la hoja muestra el error y
   la tarjeta se puede seguir usando.
2. Desactiva el modo avión y elige el mismo sustituto: la tarjeta cambia de ejercicio.
3. Con las herramientas de desarrollo de Chrome, corta la red justo después de elegir un
   sustituto: la tarjeta queda bloqueada con «Reintentar». Con la red de vuelta, ese botón
   muestra el ejercicio nuevo.
4. Anota una serie, termina y revisa el resumen: la serie está en el ejercicio nuevo.

Tras `/audit current`, F-38 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":6039,"specSha256":"920c4c075a102a143b3a5190c2938660133253a2a618f8c0ded6bf3cb97c57e2","branch":"refs/heads/fix/sustituir-un-ejercicio-aunque-se-pierda-la-respuesta","head":"374a2afe66f9b9aa42a2a27bd9e00e041cc9515b","baseRef":"refs/heads/master","baseCommit":"c6d4ec8db2b975af9ddfbe2e10b884126fe6450a","sourceTree":"7dc152a8750da60ddd650b3ca58c5e34e202398e","landing":"local-merge","absentOptional":[]} -->

## Findings

### sustituir-un-ejercicio-aunque-se-pierda-la-respuesta/F-38 [P2] closed - After a lost answer to a substitution, sets go to the other exercise and a note blocks every save

**File:** src/components/fitness/ActiveWorkout.tsx:354
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. If "Máquina ocupada" reaches the server but
its answer is lost, the server already has the new exercise and the card still shows the old one, with "No se pudo sustituir el
ejercicio. Reintenta.". Reproduced with the real screen, hook, route and a throwaway in-memory Postgres:
- **Wrong exercise.** Close the sheet, log a set and finish: the screen says "Press inclinado con barra" and the set and its best
  mark are saved in "Press de pecho en máquina", with no error.
- **Blocked saves.** Edit the fixed note of that card: every save fails with "Ejercicio inválido para esta sesión", so later sets of
  other exercises are not saved. "Quitar" on that card clears it (on the base commit it did not). A reload loses them.
- **Retry.** Picking the same substitute again answers 400, because the server rejects replacing an exercise with itself.
P2 because it needs an answer lost after the server saved the change. The spec leaves other limits of substituting out of scope, but
not this one.
**Suggested fix:** When a substitution fails without an answer, read the session again (the `GET` route exists) and refresh that
card. Also accept a substitution whose exercise is already in the slot as done, so that a retry works.
**Resolution:** 2026-12-23: `updateDraft` accepts a substitution that is already done and writes nothing. The card is locked
from the pick until the server state is known; after a lost answer it stays locked with «Reintentar», which repeats the same
request. Checked with two server tests and with the real screen and route on a throwaway database.
Re-reviewed 2026-12-23 by /audit independent at 374a2af and closed. With the real screen, hook, route and an in-memory Postgres, ten
kinds of answer (lost, not sent, 500, 500 after saving, no answer, late, rejected) left the card either unlocked with the exercise
the server has, or locked with "Reintentar", which then showed the right exercise. Saves of other cards kept working and the sets
logged afterwards were saved in the new exercise. In 342 random runs no card stayed locked and no set was saved in an exercise other than the one shown; 8 of 16 runs on the
base commit ended wrong. The two new server tests fail on the base code.

## Independent review

**Status:** passed
**Target commit:** 374a2afe66f9b9aa42a2a27bd9e00e041cc9515b
**Base commit:** c6d4ec8db2b975af9ddfbe2e10b884126fe6450a
**Base ref:** master
**Spec hash:** 920c4c075a102a143b3a5190c2938660133253a2a618f8c0ded6bf3cb97c57e2
**Prepared by:** claude
**Builder model:** claude-opus-5-6
**Requested reviewer:** claude
**Requested model:** runtime default (exact model not known until reviewer starts)
**Requested execution:** automatic
**Requested at:** 2026-12-23T16:14:33-05:00
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-6
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-12-23T16:32:16-05:00
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `npm test`: pass (84 files, 1145 tests)
- `npm run lint`: pass
- `npm run build`: pass
- Probes outside the repository, with the real screen, hook and route on an in-memory Postgres: pass, with the defects listed under Findings
- `sessions.test.ts` of the target on the server code of the base commit: the two new tests fail, as they should

### Evidence

- Ten kinds of answer to a substitution (normal, lost, not sent, 500, 500 after saving, no answer before and after saving, late, 400, 401): the card ends unlocked with the exercise the server has, or locked with "Reintentar". The retry then showed the right exercise and the next set was saved in it. The time limits were shortened in the probes.
- Offline and a failed earlier save: no substitution is sent, the card is unlocked and the sheet shows the error. Picking again works.
- Closing the sheet during the wait keeps the card locked, and the answer does not close the sheet of another card.
- Repeating on the server: 200 with sets done and with the exercise no longer active, and the sets do not change. Another exercise still gives 409 and an unknown card 400. Two requests at once both give 200.
- 342 random runs with network failures, removals, additions, day states and the page hidden: no card stayed locked and no set was saved in an exercise other than the one shown. Ten ended with another difference: eight an old note on the second card of a repeated exercise, one F-39, and one an old connection message after a failed addition. On the base commit 8 of 16 runs ended wrong. Two more batches (113 runs, failures in every kind of request) are not counted: the probe compared before pending saves had ended, or lost the answer to a removal, which this change does not cover. A corrected batch of 68 is in the 342.
- Security: the route, its session check and its input validation do not change, and the slot is still looked up inside the session. Performance: no new query; a repeat skips the writes.

### Findings

- F-38 (P2): closed
- F-40 (P3): open, introduced by this change
- F-41 (P3): open, it already existed at the base commit

### Remaining risk

- A lost request that reaches the server after "Reintentar" and after a second substitution of the same card undoes that second one, and the next sets go to the wrong exercise. Reproduced only by delaying the first request on purpose; the base commit has the same limit.
- With the same exercise twice in the session, a lost substitution of one copy plus a new note on the other copy and its removal blocks saves with "Ejercicio inválido para esta sesión". "Reintentar" does not clear it, but the next edit does and saves everything. `replaceExercise` in `useSessionAutosave.ts` retries before the cards on screen are updated.
- Two substitutions answered out of order can leave a card that offers its own exercise as a substitute. Picking it changes nothing on the server.
- No browser check: the locked look, `inert` and focus were not seen in a real browser. The probes use a minimal DOM. The manual steps of the spec remain for the user.
- F-14 (P3, unverified) and F-39 (P3, open) are still pending and outside this change.
