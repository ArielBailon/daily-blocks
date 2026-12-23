# Fix: Quitar un ejercicio solo cuando el servidor lo confirma

**Type:** Fix
**Status:** verified
**Branch:** fix/quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma
**Fixes:** F-29, F-30, F-31, F-32, F-33, F-34, F-35, F-36, F-37

## El problema

«Quitar ejercicio» (`src/components/fitness/ActiveWorkout.tsx:273`) borra la tarjeta de la
pantalla antes de enviar nada e ignora el resultado. Si no hay conexión, o si falla el
guardado que va delante:

- la petición de quitar no sale, y nada la envía después;
- el aviso dice «Los cambios se guardarán al reintentar.», que aquí no es cierto, y
  desaparece con el siguiente guardado correcto;
- el ejercicio conserva en el servidor las series ya guardadas: vuelve al recargar, y
  cuenta en el historial y los récords al terminar.

Reproducido el 2026-12-23 con el hook real y la red simulada: la petición no salió en dos
minutos ni con el guardado siguiente. La parte de la pantalla está leída en el código.

**F-30 (introducido por el paso 1, encontrado en su auditoría).** Mientras se quita un
ejercicio, su tarjeta sigue en pantalla. Si entonces llega la respuesta de un cambio en
«Estado de hoy» o en el retorno, la app vuelve a poner sus series en la cola. Al confirmarse
la petición, el servidor rechaza todos los guardados con «Ejercicio inválido para esta
sesión», y ya no hay tarjeta con la que desbloquearlo.

**F-31 (introducido por los pasos 1 y 2, encontrado en su auditoría).** Quitar esperaba a que
se guardara la cola y, si fallaba, devolvía las series que había sacado:

- con dos «Quitar» cuyas respuestas se pierden, cada uno falla por las series del otro, y no
  se guarda nada más hasta recargar;
- las series devueltas podían pisar otras más nuevas, ya guardadas.

**F-32 (introducido por el paso 3, encontrado en la revisión independiente).** Al confirmarse
la petición salen de la cola las series, pero no la nota fija sin guardar de ese ejercicio. El
servidor rechaza entonces todos los guardados con «Ejercicio inválido para esta sesión».

**F-33.** Si «Quitar» falla sin conexión, arriba sigue apareciendo «Los cambios se guardarán al
reintentar.», y no se va aunque vuelva la red.

**F-34 (introducido por el paso 3).** El guardado que sale al cerrar la app incluye las series
del ejercicio que se está quitando. Si quitar llega antes, el servidor lo rechaza entero y se
pierden también las series de otros ejercicios.

**F-35 (introducido por el paso 3, encontrado en la segunda revisión independiente).** Añadir un
ejercicio, sustituirlo o cambiar el estado del día guardan antes la cola. Si esa cola lleva
series de un ejercicio que se está quitando, el servidor la rechaza y la otra acción no sale.

**F-37 (anterior a esta rama, encontrado en la tercera revisión independiente).** Al añadir un
ejercicio, el servidor crea la tarjeta con el id del ejercicio en el catálogo. Si algún entreno,
aunque sea antiguo, ya tiene una tarjeta con ese id, falla con «Error al guardar la sesión».

**F-36 (F-37 combinado con el paso 3).** Al añadir un ejercicio, quitarlo y añadirlo otra vez,
la tarjeta nueva repite el id de la quitada. La cola la toma por ella y no envía sus series: el
entreno termina sin ellas y sin avisar.

## Requisitos

- [31c] Nota fija sin guardar al quitar su ejercicio de la sesión: «descarta la nota sin guardar» (2026-12-23).
- [51, 52, 53, 54] Excepción a no hacer push hasta terminar: el arreglo de «Quitar ejercicio» (F-29 a F-37) se publica al cerrarlo: «haz push al cerrarlo» (2026-12-23).

## El arreglo

- **Esperar la respuesta.** Tras pulsar «Quitar», la tarjeta se queda atenuada y sin poder
  tocarse (`inert`). Desaparece cuando el servidor confirma. Es lo que ya hace «Máquina
  ocupada» al sustituir.
- **Si falla,** la tarjeta vuelve a estar activa con sus series y muestra «No se pudo quitar
  el ejercicio. Reintenta.». «Quitar» sigue a la vista para repetirlo.
- **La petición no espera a la cola (F-31).** Sale en cuanto pulsas «Quitar», aunque haya
  guardados pendientes o fallando.
- **Las series siguen en la cola hasta la confirmación.** Si falla, no hay nada que devolver.
  Cuando el servidor confirma, salen de ella (F-30).
- **Ningún guardado lleva los cambios de un ejercicio mientras se quita (F-35).** Esperan en la
  cola: si quitar falla, se envían entonces. Si un guardado que los llevaba ya estaba en marcha
  y falla, se repite sin ellos.
- **Su nota fija sin guardar se descarta (F-32)** al confirmar el servidor, salvo que otra
  tarjeta en pantalla sea del mismo ejercicio. Si quitar falla, la nota sigue en la cola. Si
  vuelves a añadir el ejercicio, sus notas se guardan con normalidad.
- **El aviso de arriba (F-33)** no cambia si quitar falla por la conexión o por un error del
  servidor: el fallo ya sale en la tarjeta. Sí muestra los rechazos que no se arreglan
  reintentando, como «Esta sesión ya no está en curso. Recarga la página.».
- **Al cerrar la app mientras se quita (F-34),** el guardado de salida cumple la misma regla y
  las series de los demás ejercicios se guardan.
- **Cada tarjeta añadida tiene un id nuevo (F-36, F-37).** `sessionParamsFromExercise` copia solo
  sus cuatro valores, no la fila entera. La cola no cambia.
- **Límite de 20 s** para esta petición, el mismo de los guardados. Sin él, una respuesta
  que no llega dejaría la tarjeta bloqueada. Repetir «quitar» es seguro: si ya no está, el
  servidor responde igual que si lo hubiera quitado.
- **«Terminar sesión» y «Descartar» esperan** desactivados mientras se quita, para que la
  sesión no se cierre con el ejercicio todavía dentro.

La secuencia va en `createAutosave` como `removeExercise`, con la petición inyectada, para
poder probarla. `useSessionAutosave.ts` le pasa la petición y las tarjetas que hay en pantalla,
y la pantalla solo usa el resultado.

**Qué cambia para ti:** con buena conexión, la tarjeta tarda en irse lo que tarda el
servidor en contestar, en vez de desaparecer al instante. Si no contesta, el fallo
sale a los 20 s.

**No debe romper:**

- Quitar sigue pidiendo confirmación con «Quitar» y «Cancelar».
- Las series de un ejercicio quitado no se envían después: el servidor rechazaría el
  guardado entero, también las de los demás ejercicios.
- Añadir y sustituir un ejercicio, el estado del día y el contrato del `PATCH`.

**Fuera de alcance:**

- Dejar «quitar» pendiente sin conexión y enviarlo al volver la red.
- El mismo aviso de arriba al fallar sin conexión un añadir, un sustituir o un estado del día.
- El límite de tiempo al añadir o sustituir: repetir un «añadir» que sí llegó duplicaría el
  ejercicio.
- Sustituir también saca de la cola las ediciones sin guardar y no las devuelve si falla.
  Solo ocurre en ejercicios sin series hechas, y salen con la siguiente edición de la
  tarjeta.

**Límite conocido:** si el servidor quita el ejercicio pero la respuesta se pierde, la
tarjeta sigue en pantalla. Si tenía series o una nota sin guardar, o la editas, los guardados fallan
con «Ejercicio inválido para esta sesión» hasta que pulses «Quitar» otra vez. Eso funciona
aunque pase con varios ejercicios a la vez.

**Sin comprobar en los datos reales:** las tarjetas ya creadas con F-37 conservan su id. Si la
numeración automática llega a uno de ellos, empezar un entreno o añadir un ejercicio puede fallar
una vez. Al repetirlo, la numeración ya lo ha pasado.

## Pasos

1. [x] Quitar la tarjeta solo con la confirmación del servidor.
   **Hecho cuando:**
   - Un test comprueba que `dropExercise` devuelve las series sin guardar, y nada si no
     había. Falla con el código actual.
   - Un test comprueba que, al devolverlas a la cola, el siguiente guardado las envía.
     Falla con el código actual.
   - Con el hook real y la red simulada, sin tocar datos reales:
     - sin conexión devuelve el fallo y las series vuelven a la cola;
     - si la respuesta no llega, falla a los 20 s;
     - al repetir con conexión, la petición sale y las series no se envían después.
   - La pantalla solo quita la tarjeta si el resultado es correcto. Si no, muestra «No se
     pudo quitar el ejercicio. Reintenta.».
   - Pasan `npm test`, `npm run lint` y `npm run build`.
2. [x] No dejar en la cola las series de un ejercicio ya quitado (F-30).
   **Hecho cuando:**
   - Un test comprueba que las series que entran en la cola mientras se quita el ejercicio no
     se envían después de confirmarse, y que las de otro ejercicio sí se guardan.
   - Un test comprueba que un guardado en marcha que las incluía, rechazado, se repite sin
     ellas y acaba guardado.
   - Un test comprueba que, si quitar falla, vuelven a la cola las series más nuevas.
   - Los dos primeros fallan al deshacer su parte del arreglo.
   - Con el hook real y la red simulada, la serie anotada después se guarda.
   - Pasan `npm test`, `npm run lint` y `npm run build`.
3. [x] Quitar sin esperar a la cola y sin devolver series (F-31). Sustituye la parte de los
   pasos 1 y 2 que sacaba las series antes y las devolvía al fallar, y el test de
   `dropExercise` del paso 1.
   **Hecho cuando:**
   - Un test comprueba que, si quitar falla después de guardarse series más nuevas, las viejas
     no vuelven. Falla con el código del paso 2.
   - Un test comprueba que las series que llegan después de la confirmación no se envían.
     Falla con el código del paso 2.
   - Siguen pasando los tests del paso 2.
   - Con el hook real y la red simulada:
     - con dos respuestas perdidas, «Quitar» funciona en los dos ejercicios;
     - 700 secuencias al azar acaban con los datos de la pantalla y sin bloqueos.
   - Pasan `npm test`, `npm run lint` y `npm run build`.
4. [x] Descartar la nota sin guardar del ejercicio quitado (F-32).
   **Hecho cuando:**
   - Un test comprueba que, con una nota pendiente, los guardados siguientes salen sin ella
     tras confirmarse quitar. Falla con el código del paso 3.
   - Otros comprueban que la nota se guarda si quitar falla, si otra tarjeta es del mismo
     ejercicio y si el ejercicio se vuelve a añadir; y que se descarta al quitar las dos
     tarjetas de un mismo ejercicio.
   - Con el hook real, la ruta real y la red simulada, 1500 secuencias al azar con notas
     acaban sin bloqueos y con las series y las notas de la pantalla.
5. [x] No mostrar arriba el aviso de conexión al fallar «Quitar» (F-33).
   **Hecho cuando:** con el hook real y la red simulada, quitar sin conexión no cambia el
   aviso de arriba, y una sesión cerrada sí lo muestra.
6. [x] Dejar fuera del guardado de salida el ejercicio que se está quitando (F-34).
   **Hecho cuando:**
   - Un test comprueba que, al cerrar la app mientras se quita, se guardan las series de los
     demás ejercicios y no se envían las del que se quita. Falla con el código del paso 3.
   - Un test comprueba que, si quitar falla después, esas series se guardan al volver.
   - Pasan `npm test`, `npm run lint` y `npm run build`.
7. [x] No enviar los cambios de un ejercicio mientras se quita (F-35).
   **Hecho cuando:**
   - Un test comprueba que, durante un «Quitar», la cola se guarda sin esas series y, si quitar
     falla, salen las más nuevas. Sustituye al test del paso 3 sobre las series viejas.
   - Un test comprueba que un guardado en marcha con esas series, rechazado, se repite sin ellas
     y termina bien.
   - Los dos fallan con el código del paso 6.
   - Con el hook real, la ruta real y la red simulada:
     - otra acción durante un «Quitar» funciona con ediciones recientes, con ediciones que
       quedaron sin conexión, con un guardado ya en marcha y si la acción empezó antes;
     - en 1000 secuencias al azar con buena red no falla ninguna acción;
     - siguen sin bloqueos ni datos incorrectos las 1500 secuencias del paso 4.
   - Pasan `npm test`, `npm run lint` y `npm run build`.
8. [x] Dar un id nuevo a cada tarjeta añadida (F-36, F-37).
   **Hecho cuando:**
   - Un test comprueba que `sessionParamsFromExercise` no copia el id de la fila, y otro que
     `updateDraft` crea la tarjeta sin fijar su id. Los dos fallan con el código del paso 7.
   - Con la pantalla y la ruta reales sobre una base de datos temporal en memoria:
     - añadir, quitar, volver a añadir y anotar una serie la guarda, también al terminar;
     - un ejercicio añadido en un entreno terminado se puede añadir en otro;
     - secuencias al azar con buena y mala red acaban sin datos incorrectos.
   - Pasan `npm test`, `npm run lint` y `npm run build`.

El proyecto no tiene tests de componentes, así que la parte visual se comprueba a mano.

## Verificar

En un entreno en curso (escribe en datos reales):

1. Añade un ejercicio de prueba y activa el modo avión.
2. Pulsa «Quitar ejercicio» y «Quitar»: la tarjeta se atenúa, vuelve y muestra el error.
3. Desactiva el modo avión y pulsa «Quitar» otra vez: la tarjeta desaparece.
4. Recarga la página: el ejercicio ya no está.

Tras una nueva revisión independiente, F-29 a F-37 quedan cerrados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":13137,"specSha256":"2846364d7d40978a753d8b0a962bbdc204278c5dfe03ca5ad60f56097e11bccc","branch":"refs/heads/fix/quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma","head":"5c699404081d72717533d4c706e6abb458614b76","baseRef":"refs/heads/master","baseCommit":"2dc052e7864dc1466a248d240706b218d73ebe0f","sourceTree":"e23dcfc6dbfd963089ccadea76fd52d63a4c3c42","landing":"local-merge","absentOptional":[]} -->

## Findings

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-29 [P2] closed - A removed exercise stays in the workout when the request fails

**File:** src/components/fitness/ActiveWorkout.tsx:273
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** "Quitar ejercicio" takes the card off the screen first and ignores the result of `structural`. With no
connection, or behind a save that fails, the request is never sent, and nothing sends it later. The notice says the
changes will be saved on retry, and the next good save clears it. On the server the exercise keeps its saved sets, so it
is still there after a reload, and in the history and records after "Terminar". Reproduced with the real hook: the
request was not sent in two minutes, nor with the next save. What the screen shows was only read in the code. It was
like this before this branch.
**Suggested fix:** Use the result of `structural`: if it fails, put the card back in its place and queue its sets again,
since `dropExercise` took them out of the queue.
**Resolution:** Fixed 2026-12-23: the card stays, dimmed and inert, until the server confirms the removal. If it fails, the
card works again with "No se pudo quitar el ejercicio. Reintenta." and its unsaved sets go back to the queue. The removal
has the 20 s limit of the saves, and finishing or discarding waits for it. Checked with the real hook and a simulated
network; the screen itself was not opened. A removal made offline is not sent later: the user repeats it.
Reviewed 2026-12-23 by /audit: the original defect is gone, but the repair introduced F-30, so this stays `fixed`.
Independent review 2026-12-23: the card now stays until the server confirms, and a failed removal keeps its sets. It stays
`fixed` because the misleading notice this entry describes still appears in the header (F-33).
Closed 2026-12-23 by the second independent review: with the real screen, hook and route, a removal that fails (no
connection, server error, no answer in 20 s) leaves the card working with its message and a clean header, and repeating it
removes the exercise. While it waits, the card is inert and "Terminar" and "Descartar" are disabled.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-30 [P1] closed - Changing the day state during a removal can block every save

**File:** src/components/fitness/useSessionAutosave.ts:81
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** Introduced by the F-29 repair. The card now stays on screen while the removal waits. If the answer to a
day state or return change lands in that time, `applyDayState` (`ActiveWorkout.tsx`) queues the sets of that card too.
Once the removal is confirmed, those sets are still in the queue, and the server rejects the whole save with "Ejercicio
inválido para esta sesión", every time. The card is gone, so "Quitar" cannot clear it: no later set is saved and
"Terminar" fails until a reload, which loses them. The window is about a second on a good connection and longer on a slow
one. Reproduced with the real hook and a simulated network: a set logged later was never saved.
**Suggested fix:** In `removeExercise`, call `dropExercise(id)` again when the server confirms. Tried from outside the hook:
the later set is saved and the notice clears.
**Resolution:** Fixed 2026-12-23: the exercise leaves the queue again when the server answers. If it was removed, a running
save that had its sets, and is rejected, is repeated without them. If the removal failed, its newest sets are queued
again. The sequence moved from the hook to `removeExercise` in `src/lib/fitness/autosave.ts`, where three tests cover it.
Reviewed 2026-12-23 by /audit: the reported case is gone, but the repair is not enough (F-31), so this stays `fixed`.
Closed 2026-12-23 by independent review: with the real hook, route and `updateDraft` over an in-memory database, sets that a
day state change queues during a removal are discarded once it is confirmed, and a set logged later is saved. 0 of 1500
random runs with sets and cardio ended blocked or wrong. Deleting each part of the repair makes a repository test fail.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-31 [P1] closed - A failed removal can still block every save or bring back old sets

**File:** src/lib/fitness/autosave.ts:172
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** Introduced by the F-29 and F-30 repairs. The removal waits for the queue to be saved first, and puts the
sets it took out back when it fails. Reproduced with the real hook and a simulated network, in two ways:
- **Block.** Two removals reach the server but their answers are lost, and sets of both cards are in the queue. Each
  "Quitar" first needs a save that carries the sets of the other card, which the server rejects. No later set is saved
  and "Terminar" fails until a reload, which loses them. The active spec says "Quitar" again clears it.
- **Old value.** A card has unsaved sets when it is removed, a day state change saves newer ones meanwhile, and the
  removal fails. The old sets go back to the queue and overwrite the newer ones: 36 kg saved, 40 kg in the end.
In 700 random runs, 7 ended wrong. Both need a bad signal and several things at once, so they are rare. There is also a
gap of a few milliseconds, read in the code: sets that enter the queue just after the confirmation block it as in F-30.
**Suggested fix:** Send the removal without waiting for the queue, leave the sets in it, and take them out only when the
server confirms. From then on, `queue` ignores that exercise. This also deletes the step that puts sets back. Tried on a
copy: 0 of 700 runs ended wrong, both cases are gone and the 24 tests of the queue pass.
**Resolution:** Fixed 2026-12-23 as suggested. With the real hook and a simulated network, 0 of 700 random runs end wrong or
blocked, "Quitar" works after two lost answers, and the newer sets stay. Two new tests fail on the previous code. That
"Quitar" does not wait for the queue is in the hook, so no repository test covers it.
Independent review 2026-12-23: both reported cases are gone (two lost answers, then "Quitar" again, works; older sets do not
come back). The repair introduced F-32, because the removal no longer waits for pending notes, so this stays `fixed`.
Second independent review 2026-12-23: both reported cases are still gone and 0 of 1271 random runs end blocked. It stays
`fixed` because this repair introduced F-35: the removal now overlaps the queue, which it did not do before.
Third independent review 2026-12-23: both reported cases are still gone, also after two lost answers. It stays `fixed`
because the list of removed cards that this repair added (`removedIds`) introduced F-36.
Closed 2026-12-23 by the fourth independent review: both reported cases are still gone and F-36 no longer happens. With the real
screen, hook, route and a throwaway in-memory Postgres, "Quitar" works again after a lost answer, and no random run ended blocked
by a removal (179 on a good network, 351 on a bad one). Undoing each part of the queue logic makes a repository test fail, except
one condition whose removal changed nothing visible.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-32 [P1] closed - Removing an exercise with an unsaved fixed note blocks every later save

**File:** src/lib/fitness/autosave.ts:172
**Found:** 2026-12-23 by /audit independent (scope: current; lenses: quality, tests)
**Why it matters:** Introduced by the F-31 repair. The removal no longer waits for the queue, and on confirmation only the
sets leave it (`dropExercise`, line 151). A pending `exerciseNotes` entry of that exercise stays. The server also rejects
notes of an exercise that is not in the session (`sessions.ts:573`), and rejects the whole save, so every later save fails
with "Ejercicio inválido para esta sesión". The card is gone, so nothing can clear it: later sets are not saved, "Terminar"
fails, and a reload loses them. Reproduced with the real hook, route and `updateDraft` over an in-memory database:
- a note typed with no connection, the connection returns, "Quitar" succeeds;
- a note save slower than the removal, on a working connection;
- "Quitar" within the 600 ms wait after the last note edit.
In the three cases a set logged later in another exercise was never saved. The same cases on the base commit save the set and
the note. In 1500 random runs that include notes, 245 ended blocked; without notes, 0. After a lost answer, "Quitar" again
does not clear it either, against the known limit in the spec. No test covers notes with a removal.
**Suggested fix:** When the server confirms, also take the notes of that exercise out of the queue, and ignore later ones,
unless another card has the same `exerciseId`. The queue only knows the slot id, so the caller has to pass the `exerciseId`.
Tried on a copy: 0 of 1500 runs with notes ended blocked. That loses the unsaved note, which the base commit saved: if it must
be kept, it needs another way to be saved. Add a test with a pending note.
**Resolution:** Fixed 2026-12-23. The user chose to discard the unsaved note. The queue now knows the cards on screen: when the
server confirms, it drops the sets of that card and the notes of its exercise, unless another card shows the same exercise. An
exercise added again saves its notes. With the real hook, route and `updateDraft` over an in-memory database, 0 of 1500 random
runs with notes, repeated exercises and exercises added again end blocked or wrong (558 blocked on the previous code).
Closed 2026-12-23 by the second independent review: with the real screen, hook, route and a throwaway Postgres, the three
reported cases save the later set and discard the note. An exercise added again saves its notes. 0 of 1271 random runs end
blocked, against 292 of 1226 on commit 6da5eb9. Undoing any part of the note filter makes a repository test fail.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-33 [P3] closed - A failed removal still shows that the changes will be saved on retry

**File:** src/components/fitness/useSessionAutosave.ts:45
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** The removal uses the same `send` as the saves, so with no connection the header says "Sin conexión. Los
cambios se guardarán al reintentar." next to the correct message of the card. Nothing retries a removal, and the spec lists
this notice as part of the problem. With nothing else to save, it was still there a minute after the connection returned
and the app came back to the front: `retry` does nothing with an empty queue. Reproduced with the real hook; the screen was
not opened.
**Suggested fix:** Do not set the header error for the removal request, since the card already shows its own.
**Resolution:** Fixed 2026-12-23. A failed removal no longer changes the header for a lost connection or a server error: the card
shows it. Rejections that a retry cannot fix, such as a closed session, still show there. Checked with the real hook; no
repository test covers it, and the screen was not opened.
Closed 2026-12-23 by the second independent review: with the real screen and hook, a removal that fails for the connection or
a 500 leaves the header empty and the card shows its message. A closed session still shows in the header.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-34 [P3] closed - Closing the app during a removal can lose sets of other exercises

**File:** src/lib/fitness/autosave.ts:192
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** The sets of the exercise now stay in the queue while it is removed, so the save sent on exit carries them.
If the removal reaches the server first, that save is rejected whole, also for the other exercises. If the page is closed
then, those sets are lost. Reproduced with the real hook: 9 kg in another exercise was lost, and the base commit saves it. It
needs unsaved sets of the removed exercise and the page to be closed during the request. If the app only goes to the
background and returns, the sets are sent again.
**Suggested fix:** Leave out of the exit save the exercises whose removal is in flight.
**Resolution:** Fixed 2026-12-23 as suggested. The exit save leaves out the sets and the note of an exercise being removed; they stay
queued in case the removal fails. Two new tests cover it, and with the real hook the sets of the other exercise are saved.
Closed 2026-12-23 by the second independent review: in 1378 random closes during a removal no set of another exercise was lost.
With unsaved sets on the removed card too, 0 of 536 closes lose sets, against 175 of 403 on commit 6da5eb9. If the removal
fails and the app is still open, the sets and the note are saved.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-35 [P3] closed - Adding an exercise or changing the day state during a removal can fail

**File:** src/components/fitness/useSessionAutosave.ts:72
**Found:** 2026-12-23 by /audit independent (scope: current; lenses: quality, tests)
**Why it matters:** Introduced by the F-31 repair. The sets of the card stay in the queue while the removal waits, and
`structural` saves the queue first. If the removal reaches the server before that save, the server rejects the save with
"Ejercicio inválido para esta sesión", and the add or the day state change is never sent. The spec lists both under "No debe
romper". Nothing is lost and a second tap works, but the add sheet stays open without a message of its own, and until the
removal answers the header blames an exercise the user already removed. It needs unsaved changes on the removed card and the
other action before the answer: about a second on a good connection, up to 20 s on a slow one. Reproduced with the real
screen, hook, route and a throwaway Postgres: sets changed on two cards, "Quitar" on one, then add an exercise or start a
return before the answer. Both fail, also when the sets were left over from a time without connection. On the base commit
both work. Substituting uses the same path (read in the code, not run). No test covers it.
**Suggested fix:** In `run`, leave out of each save the cards being removed, as `saveOnExit` already does, and call `attempt()`
when the removal ends, also if it failed. Tried on a copy: the four cases work and 0 of 1500 random runs end blocked. Two
tests expect the old behavior and would change ("does not bring back older sets..." and "keeps the note while another
card..."). Add a test with an action during a removal.
**Resolution:** Fixed 2026-12-23 as suggested, plus the case where the save was already running when "Quitar" was tapped:
a save that fails after a removal began is repeated without that card. With the real hook, route and `updateDraft` over an
in-memory database, the four cases work and no action fails in 1000 random runs on a good network (288 runs before).
Closed 2026-12-23 by the third independent review: with the real screen, hook, route and a throwaway Postgres, adding,
substituting and changing the day state work during a removal with fresh edits, a save already running, edits left from a
time without connection, and when the action starts first. In 330 random runs on a good network no action failed, against 96
of 236 on commit d1c99f7. Undoing any part of the repair makes a repository test fail, and it introduced no new defect.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-36 [P0] closed - Sets of an exercise removed and added again are never saved

**File:** src/lib/fitness/autosave.ts:185
**Found:** 2026-12-23 by /audit independent (scope: current; lenses: quality, tests)
**Why it matters:** Introduced by the F-31 repair (commit 6da5eb9). Once a removal is confirmed, `removedIds` keeps that card id out
of every save until the screen reloads. It assumes the server never repeats an id, but an added exercise gets its own
`Exercise.id` as the card id (F-37), so removing it and adding it again gives the same id. Its sets are then never sent, the
header shows no error, and "Terminar" completes the session without them. Reproduced with the real screen, hook, route and a
throwaway Postgres, on a perfect connection: add an exercise, "Quitar", add it again, log 61 kg x 10, finish. The screen shows
the set, no request carries it, and the completed session has the exercise with empty sets. The base commit saves them. It
happens every time the second add works. P0 because it loses logged data with no warning. Rejections of F-30 to F-32 at
least showed an error. The existing re-add test covers only the note.
**Suggested fix:** Fix F-37, so that every added card has a new id. Tried on a copy: the second add gets a new id and its sets
are saved. The queue needs no change. Repeat the sequence add, remove, add, log a set with the real route.
**Resolution:** Fixed 2026-12-23 through F-37, with no change in the queue. With the real screen, hook and route over a throwaway
in-memory Postgres, the sequence add, remove, add, log a set, finish lost the set before and saves it now. In 167 random runs
that also add exercises again, on good and bad networks, no data ended wrong.
Closed 2026-12-23 by the fourth independent review: with the real screen, hook, route and a throwaway in-memory Postgres, add,
remove, add again, log 61 kg x 10 and finish saves the set and its best mark, and the second card has another id. With the previous
`params.ts` the card takes the exercise id again. The repair touches only the copied values and introduced no new defect.

### quitar-un-ejercicio-solo-cuando-el-servidor-lo-confirma/F-37 [P1] closed - Each exercise can be added to a workout only once, because the slot takes the exercise id

**File:** src/lib/fitness/params.ts:118
**Found:** 2026-12-23 by /audit independent (scope: current; lenses: quality, tests)
**Why it matters:** It was like this before this branch (commit 3eafcef). `sessionParamsFromExercise` returns `{ ...exercise }`, and
`updateDraft` passes it a row selected with its `id` (`sessions.ts:608-622`), so the new `SessionExercise` is created with
`id = Exercise.id`. The types do not catch it. If any workout, also an old one, has a slot with that id, "Añadir ejercicio"
answers 500 with "Error al guardar la sesión". Reproduced with the real route and a throwaway Postgres: an exercise added in one
finished session cannot be added in the next one, and with low exercise ids, as the seed gives, the first add already
fails because the slots of earlier sessions use them. The Android app uses the same endpoint. An explicit id also does not
advance the sequence, so a later insert could collide with it (read in the code, not reproduced). It also causes F-36.
How many ids are taken in production was not checked.
**Suggested fix:** Return only `repMin`, `repMax`, `targetRir` and `supersetGroup: null`. Tried on a copy: added cards get new ids
from the sequence. Add a test that passes a row with `id` to `sessionParamsFromExercise`: the current ones pass objects
without it. No test covers a successful add in `updateDraft`.
**Resolution:** Fixed 2026-12-23 as suggested. Two tests cover it: one for the copied values and one for an add in `updateDraft`. With the
real route, an exercise added in a finished session can be added in the next one (500 before). Slots already created with an
exercise id keep it, and production was not checked: if the sequence reaches one of them, that insert can fail once.
Closed 2026-12-23 by the fourth independent review: 12 exercises whose ids were already used by slots were added in a row, and an
exercise added in a finished session was added in the next one. With the previous code the same probe fails. Undoing either side of
the repair makes a repository test fail. The known limit was reproduced with one old id in the way: adding answers "Error al guardar
la sesión" once and starting a workout is rejected once as if another one were in progress; the second try works in both.

## Independent review

**Status:** passed
**Target commit:** 5c699404081d72717533d4c706e6abb458614b76
**Base commit:** 2dc052e7864dc1466a248d240706b218d73ebe0f
**Base ref:** master
**Spec hash:** 2846364d7d40978a753d8b0a962bbdc204278c5dfe03ca5ad60f56097e11bccc
**Prepared by:** claude
**Builder model:** claude-opus-5-6
**Requested reviewer:** claude
**Requested model:** runtime default (exact model not known until reviewer starts)
**Requested execution:** automatic
**Requested at:** 2026-12-23T13:15:04-05:00
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-6
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-12-23T13:38:07-05:00
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `npm test`: pass (84 files, 1143 tests)
- `npm run lint`: pass
- `npm run build`: pass

### Evidence

- Real `ActiveWorkout`, `useSessionAutosave`, `PATCH` and finish routes and `updateDraft`, over a throwaway in-memory Postgres with the
  project migrations, a simulated network and a minimal DOM. Probes and mutations ran on copies outside the repository.
- Add, remove, add again, log a set and finish saves the set; an exercise added in a finished session can be added in the next one.
  The same probe fails with `params.ts` of commit d8d8bae.
- A failed removal (no connection, or no answer in 20 s) returns the card with its message and a clean header, and the repeat works.
  "Terminar" and "Descartar" are disabled meanwhile. A closed session shows in the header.
- Adding, substituting and starting a return during a removal work, with fresh edits and with a save already running.
- 179 random runs on a good network: 0 wrong. 351 on a bad network, without lost answers to substitutions (F-38): 0 blocked, 2 with an
  old set value (F-39).
- 13 mutations of the queue, `params.ts` and `updateDraft`: 12 make a repository test fail; the other had no visible effect.
- Security: the delta adds no route, input or query, and the removal still filters by session. Performance: no new query, and the
  repeated save happens only when a removal began during it.

### Findings

- Closed: F-31, F-36, F-37
- Added: F-38 (P2, open) and F-39 (P3, open), both older than this branch
- Unchanged: F-14 (P3, unverified), outside this delta; F-29, F-30, F-32, F-33, F-34 and F-35 were already closed

### Remaining risk

- No real browser was opened, so the look of the dimmed card, focus and `inert` on a phone were not checked.
- The production data was not read: how many old slots took an exercise id is unknown. Each one can make one insert fail once.
- The known limit in the spec was reproduced: after a lost answer to a removal, saves can fail until "Quitar" is repeated.
- The hook and the screen have no repository tests; the project does not test components.
