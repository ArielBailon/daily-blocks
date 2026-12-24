# Fix: Guardar bien las notas al cambiar un ejercicio

**Type:** Fix
**Status:** verified
**Branch:** fix/guardar-bien-las-notas-al-cambiar-un-ejercicio
**Fixes:** F-43, F-44, F-45, F-47

## El problema

- **F-43, guardados parados:** tienes el mismo ejercicio en dos tarjetas y sustituyes una. Mientras
  esperas la respuesta, editas la nota fija de la otra y la quitas. La tarjeta que espera sigue
  mostrando el ejercicio antiguo, así que la cola envía esa nota, pero el servidor ya no tiene el
  ejercicio y rechaza todos los guardados con «Ejercicio inválido para esta sesión».
  - Al llegar la respuesta, el reintento sale antes de que cambie la tarjeta y también falla
    (`src/components/fitness/useSessionAutosave.ts:117`).
  - Se arregla solo con la siguiente edición. Si la respuesta se perdió, los guardados siguen
    parados hasta que «Reintentar» funciona y editas algo.
- **F-44, nota antigua:** añades un ejercicio que ya está en la sesión, o lo eliges como sustituto,
  y editas su nota antes de que llegue la respuesta. La tarjeta nueva muestra la nota antigua
  (`src/components/fitness/ActiveWorkout.tsx:326` y `:411`). Si la editas, reemplazas la nueva.
- **F-45, comentario incorrecto:** en `src/components/fitness/ActiveWorkout.tsx:352`, el comentario
  explica la comprobación del ejercicio con un caso que ya no puede darse.
- **F-47, serie desmarcada que cuenta como hecha** (encontrado en la revisión): desmarcas la única
  serie hecha de una tarjeta, ese guardado falla y eliges un sustituto. La app descarta las series
  sin guardar de la tarjeta (`src/components/fitness/useSessionAutosave.ts:107`), así que el servidor
  aún la tiene hecha y rechaza la sustitución. La pantalla la muestra sin marcar, pero al terminar
  se guarda como hecha.

## Requisitos

- [31c] Nota fija sin guardar al quitar su ejercicio de la sesión: «descarta la nota sin guardar» (2026-12-23).

## El arreglo

- **F-43:** la cola de guardado (`src/lib/fitness/autosave.ts`) sabe qué tarjetas esperan una
  sustitución, como ya sabe cuáles se están quitando. Desde que sale la petición hasta saber qué
  tiene el servidor, una nota que solo muestra esa tarjeta espera en la cola y no frena lo demás:
  - **se sustituyó:** la cola pasa al ejercicio nuevo antes de reintentar. Si ninguna tarjeta
    muestra ya el antiguo, su nota se descarta, como al quitarlo;
  - **se rechazó:** el ejercicio sigue en la sesión y la nota se guarda;
  - **no se sabe:** la nota sigue esperando hasta que «Reintentar» lo aclare.
- **F-44:** la tarjeta que entra en pantalla, añadida o sustituida, toma la nota de otra tarjeta con
  el mismo ejercicio, si la hay. Es la regla que ya sigue la edición: todas las tarjetas de un
  ejercicio muestran el mismo texto.
- **F-45:** el comentario explica el motivo real: el servidor puede tener ya el sustituto de una
  tarjeta bloqueada.
- **F-47:** las series sin guardar de la tarjeta ya no se descartan. Se guardan antes de enviar la
  sustitución, como los demás cambios. Si ese guardado falla, no se sustituye y siguen en la cola.
  `dropExercise` queda sin uso y se quita.

**Qué cambia para ti:** si terminas la sesión con una tarjeta aún sin confirmar y una nota esperando
por ella, esa nota no se guarda.

**No debe romper:**

- Una nota escrita antes de sustituir se guarda antes de enviar la sustitución.
- Con el mismo ejercicio en otra tarjeta que no espera nada, su nota se guarda enseguida.
- Los reintentos y los errores visibles al quitar, sustituir y salir de la app.
- La nota descartada de un ejercicio quitado no vuelve si lo añades otra vez.

**Fuera de alcance:** F-14, el servidor, la API y la app Android.

## Pasos

1. [x] Dejar en espera las notas de una tarjeta que se está sustituyendo.
   **Hecho cuando** unos tests en `src/lib/fitness/autosave.test.ts`, que fallan con el código
   actual, comprueban que:
   - durante la espera, y también sin saber el resultado, los demás cambios se guardan y la nota no
     se envía, tampoco al salir de la app;
   - si se sustituyó, la nota se descarta y no vuelve al añadir otra vez el ejercicio; si queda otra
     tarjeta con él, se guarda;
   - si se rechazó, la nota se guarda sin necesidad de otra edición.

   Y con la pantalla y la ruta reales sobre una base de datos temporal en memoria, el caso de F-43
   acaba sin errores y con todo guardado, con buena red y con la respuesta perdida.
2. [x] Mostrar la nota actual en la tarjeta nueva y corregir el comentario.
   **Hecho cuando:**
   - al añadir o elegir como sustituto un ejercicio que ya está en la sesión, con su nota editada
     durante la espera, las dos tarjetas y el servidor tienen la nota nueva. Con el código actual
     falla;
   - si ninguna otra tarjeta tiene el ejercicio, la nueva muestra la nota del servidor;
   - el comentario describe el caso de la tarjeta bloqueada;
   - secuencias al azar con buena y mala red acaban sin notas distintas entre pantalla y servidor,
     sin series perdidas y sin guardados parados;
   - pasan `npm test`, `npm run lint` y `npm run build`.
3. [x] Guardar las series de una tarjeta antes de sustituir su ejercicio (F-47).
   **Hecho cuando,** con la pantalla y la ruta reales sobre una base de datos temporal en memoria:
   - si desmarcas la única serie hecha, falla el guardado y vuelve la red, elegir un sustituto
     funciona y no queda ninguna serie hecha en el servidor. Con el código actual falla;
   - si la red sigue fallando, no se sustituye, y la serie desmarcada se guarda cuando vuelve, sin
     otra edición de esa tarjeta;
   - siguen pasando los casos de sustitución y de notas y las secuencias al azar;
   - `dropExercise` ya no existe y pasan `npm test`, `npm run lint` y `npm run build`.

   El cambio está en el hook, que no tiene tests en el proyecto: se prueba fuera del repositorio.

## Verificar

En un entreno de prueba (escribe en datos reales), con las herramientas de desarrollo de Chrome en
red lenta:

1. Añade un ejercicio que ya esté en la sesión y edita enseguida la nota fija de la tarjeta que ya
   estaba: al llegar la nueva, las dos muestran el mismo texto.
2. Recarga: el texto es el que escribiste.
3. Con ese ejercicio en dos tarjetas, sustituye una y, sin esperar, edita la nota de la otra y
   quítala: no sale ningún error arriba. Una serie anotada en otra tarjeta sigue ahí al recargar.

Tras `/audit current`, F-43, F-44, F-45 y F-47 quedan cerrados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":6483,"specSha256":"bdbba85f2cdbdae6ab910957de64e88eb732935ab8437612edf34dc394a7369d","branch":"refs/heads/fix/guardar-bien-las-notas-al-cambiar-un-ejercicio","head":"4d44143ea3b838ffd3b5456155495d09282163a6","baseRef":"refs/heads/master","baseCommit":"4d44143ea3b838ffd3b5456155495d09282163a6","sourceTree":"2281e94812fd71cca68a673aec597d449539e631","landing":"local-merge","absentOptional":[]} -->

## Findings

### guardar-bien-las-notas-al-cambiar-un-ejercicio/F-43 [P3] closed - With the same exercise twice, a note can block saves until the next edit

**File:** src/components/fitness/useSessionAutosave.ts:117
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. The session has the same exercise on
two cards. While one copy is being substituted, you edit the note of the other copy and remove it. The waiting card still shows the
old exercise, so its note stays in the queue, but the server no longer has it and rejects every save with "Ejercicio inválido para
esta sesión". When the substitution answers, `replaceExercise` retries before the new card is on the screen, so that save is rejected
too. Reproduced with the real screen and route on a throwaway database, on a good network. Nothing is lost: the next edit, finishing
the session or coming back to the app saves everything.
**Suggested fix:** Retry after the cards on the screen are updated.
**Resolution:** Repaired 2026-12-23, not yet re-reviewed. The save queue knows which cards wait for a substitution
(`startReplace` and `endReplace` in `src/lib/fitness/autosave.ts`): a note that only they show waits, and the queue changes the
card's exercise before it sends what is left. Covered by new tests in `autosave.test.ts` and by the real screen and route on a
throwaway database, with a good network and with a lost answer.
Re-reviewed 2026-12-23 by /audit and closed. With the real screen, hook, route and a throwaway database, the case ends without
errors and with everything saved, on a good network, after a lost answer and after a rejection; the previous code failed. Adding the
exercise again while the card is locked also works now, and with the previous code the session could not be finished.

### guardar-bien-las-notas-al-cambiar-un-ejercicio/F-44 [P3] closed - A note edited while its exercise is being added or substituted in shows the old text on the new card

**File:** src/components/fitness/ActiveWorkout.tsx:326
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. You add an exercise that is already
in the session, or substitute another one for it, and edit its note before the answer arrives. The new card takes the note of the
answer, which is older: one card shows the new text, the other the old one, and the server has the new one. Editing the old text
later replaces the new note. Reloading shows the right one. Reproduced with the real screen and route on a throwaway database.
**Suggested fix:** When the new card enters the screen, take the note of another card with the same exercise if there is one.
**Resolution:** Repaired 2026-12-23, not yet re-reviewed. A card that enters the screen takes the note of another card with the same
exercise (`withShownNote` in `src/lib/fitness/draft.ts`), when adding and when substituting. Covered by new tests in
`draft.test.ts` and by the real screen and route on a throwaway database.
Re-reviewed 2026-12-23 by /audit and closed. When adding and when substituting, both cards and the server end with the new
note; the previous code failed. The case where the edited card is removed before the answer is F-46.

### guardar-bien-las-notas-al-cambiar-un-ejercicio/F-45 [P3] closed - A comment in applyDayState describes a case that can no longer happen

**File:** src/components/fitness/ActiveWorkout.tsx:352
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** This branch introduces it. The comment says that a late answer may describe the exercise that a substitution
replaced, but a substitution can no longer start while the day state is being saved. The check is still needed for the opposite case:
a locked card whose substitution did reach the server. A wrong reason can make someone delete a check that is needed.
**Suggested fix:** Say in the comment that the server may already have the substitute of a locked card.
**Resolution:** Repaired 2026-12-23, not yet re-reviewed. The comment now says that the server may already have the substitute of a
locked card.
Re-reviewed 2026-12-23 by /audit and closed. The comment matches the only case that reaches the check.

### guardar-bien-las-notas-al-cambiar-un-ejercicio/F-47 [P2] closed - Unticking a set is lost if its save fails and the exercise is then substituted

**File:** src/components/fitness/useSessionAutosave.ts:107
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same result. The F-38 spec left out of scope the
unsaved edits that a failed substitution drops, but it did not describe this result. You untick the only completed set of a card, that
save fails and you then choose a substitute. `replaceExercise` drops the card's unsaved sets first, so the server still has the set as
completed and answers 409 "Este ejercicio ya tiene series hechas". The screen shows the set unticked, choosing a substitute again fails
the same way, and finishing saves it as completed, so it counts for the history and the next suggestions. Reloading shows the set
ticked again. Reproduced with the real screen and route on a throwaway database.
**Suggested fix:** Do not drop those sets: `flush()` runs next and saves them before the substitution. `dropExercise` in
`src/lib/fitness/autosave.ts` and its test are then unused and can go. No current requirement is lost. Tried on a temporary copy: this
case ends well, and the earlier substitution and note checks and 58 random runs still pass.
**Resolution:** Repaired 2026-12-23, not yet re-reviewed. `replaceExercise` no longer drops the card's unsaved sets: `flush()` saves
them before the substitution, and if that fails they stay in the queue. `dropExercise` and its test are gone. Checked with the real
screen and route on a throwaway database: the case ends with no completed set on the server. In random runs with a bad network and
unticked sets, the earlier code left 5 of 57 with a wrong tick and the new code none of 59.
Re-reviewed 2026-12-23 by /audit and closed. With the real screen, hook, route and a throwaway database, the case ends with no completed
set on the server, and while the network keeps failing nothing is substituted and the unticked set is saved later. In new random runs
with unticked sets, notes and the app hidden, the new code left no wrong tick or note; the earlier code did.
