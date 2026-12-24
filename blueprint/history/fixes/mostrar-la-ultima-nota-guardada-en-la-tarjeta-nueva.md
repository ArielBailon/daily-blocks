# Fix: Mostrar la última nota guardada en la tarjeta nueva

**Type:** Fix
**Status:** verified
**Branch:** fix/mostrar-la-ultima-nota-guardada-en-la-tarjeta-nueva
**Fixes:** F-46

## El problema

En un entreno en curso, una tarjeta nueva puede mostrar una nota fija antigua:

1. Añades un ejercicio que ya está en la sesión, o lo eliges como sustituto en otra tarjeta. El
   servidor prepara la respuesta con la nota que hay en ese momento.
2. Antes de que llegue, editas la nota en la tarjeta que ya estaba, la nota se guarda y quitas esa
   tarjeta.
3. Llega la respuesta con la nota antigua. `withShownNote` (`src/lib/fitness/draft.ts`) busca la nota
   en otra tarjeta del mismo ejercicio, pero ya no queda ninguna.

La tarjeta nueva muestra el texto antiguo y el servidor tiene el nuevo. Si la editas, el texto antiguo
con tu cambio reemplaza al nuevo. Al recargar se ve bien. Hace falta una respuesta más lenta que un
guardado y un borrado juntos.

La causa es que la cola de guardado (`src/lib/fitness/autosave.ts`) olvida una nota en cuanto el
servidor la confirma, y la tarjeta que la mostraba ya no está.

## Requisitos

- [31c] Nota fija sin guardar al quitar su ejercicio de la sesión: «descarta la nota sin guardar» (2026-12-23).

## El arreglo

- La cola recuerda la última nota que el servidor confirmó de cada ejercicio.
- La tarjeta que entra en pantalla, añadida o sustituida, elige su nota en este orden:
  1. la de otra tarjeta con el mismo ejercicio, como ahora;
  2. la última confirmada **mientras se esperaba esa respuesta**;
  3. la que trae la respuesta, como ahora.
- Solo cuentan las notas confirmadas. Una nota descartada al quitar su ejercicio no vuelve: la tarjeta
  muestra lo que tiene el servidor.

**Suposición, corrígela si no es así:** una nota guardada antes de enviar la petición no se usa, porque
la respuesta ya la trae. Así, si entretanto la cambiaste desde el celular, la web muestra la del
celular y no una más vieja recordada en la pantalla.

**No debe romper:**

- Con otra tarjeta del mismo ejercicio en pantalla, la nueva toma su texto, también si está vacío o sin
  guardar.
- El orden de los guardados, los reintentos y lo que se envía al salir de la app.
- La espera de las notas de una tarjeta que se está quitando o sustituyendo (F-43).

**Fuera de alcance:**

- El caso aún más raro en que la confirmación del guardado llega después que la tarjeta nueva, o se
  pierde. Al recargar se ve bien, como ahora.
- El servidor, la API, la app Android y F-14.

## Pasos

1. [x] Recordar las notas confirmadas y usarlas en la tarjeta que entra.
   **Hecho cuando** unos tests en `src/lib/fitness/autosave.test.ts` y `src/lib/fitness/draft.test.ts`,
   que fallan con el código actual, comprueban que:
   - una nota confirmada durante la espera se recuerda aunque se quite la tarjeta donde se escribió, y
     la tarjeta nueva la muestra, también si se dejó vacía;
   - si se confirma una nota, se edita otra vez y se quita la tarjeta antes de guardar, se recuerda la
     confirmada y no la descartada («descarta la nota sin guardar»);
   - un guardado que falla no se recuerda;
   - una nota confirmada antes de la petición no reemplaza la de la respuesta;
   - la nota de otra tarjeta en pantalla va primero.

   Y con la pantalla y la ruta reales sobre una base de datos temporal, el caso de F-46 acaba con el
   mismo texto en la tarjeta nueva y en el servidor, al añadir y al sustituir. Con el código actual
   falla en los dos.

## Verificar

- `npm test`, `npm run lint` y `npm run build` en verde.
- Tú, si quieres verlo, en un entreno de prueba (escribe en datos reales) y con las herramientas de
  desarrollo de Chrome en red lenta:
  1. Añade un ejercicio que ya esté en la sesión.
  2. Sin esperar, edita la nota fija de la tarjeta que ya estaba, espera a que desaparezca
     «Guardando…» y quita esa tarjeta.
  3. Al llegar la nueva, muestra el texto que escribiste. Recarga: es el mismo.

  Con la misma lentitud para todo es difícil acertar con el orden; la prueba fiable es la automática.
- Después, `/audit current` para cerrar F-46.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4146,"specSha256":"715564ba13a114cc7b5a7754a7fb0c40701dc536c02bb819932333da3176d940","branch":"refs/heads/fix/mostrar-la-ultima-nota-guardada-en-la-tarjeta-nueva","head":"ddfc56da4587e20f693b242957d5e172561735a3","baseRef":"refs/heads/master","baseCommit":"ddfc56da4587e20f693b242957d5e172561735a3","sourceTree":"1b19b2d25e1a9ebbca307927c19b405e8e19c3cc","landing":"local-merge","absentOptional":[]} -->

## Findings

### mostrar-la-ultima-nota-guardada-en-la-tarjeta-nueva/F-46 [P3] closed - A new card shows the old note if the card where it was edited is removed before the answer

**File:** src/components/fitness/ActiveWorkout.tsx:327
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same result. You add an exercise that is already in
the session, or substitute another one for it. Before the answer arrives, you edit its note, the note is saved and you remove the card
where you wrote it. The answer brings the older note and no other card has the new one, so the new card shows the old text while the
server has the new one. Editing it replaces the new note. Reloading shows the right one. It needs an answer slower than a save and a
removal together. Reproduced with the real screen and route on a throwaway database.
**Suggested fix:** Remember the last note saved for each exercise in this session and use it when no other card shows the exercise. A
note discarded by a removal must not come back (31c).
**Resolution:** The save queue remembers the notes the server confirmed (`watchNotes` in `src/lib/fitness/autosave.ts`), and a card
that enters without another one of its exercise takes the last one confirmed while its answer was awaited (`withShownNote` in
`src/lib/fitness/draft.ts`). A discarded note is never remembered. Tested in `autosave.test.ts` and `draft.test.ts`, and with the real
screen and route on a throwaway database, adding and substituting. Re-reviewed
2026-12-24 by /audit (scope: current; all lenses): the original case no longer happens when adding or substituting, 37 random sequences
on the real screen and route end with the same note on screen and server (one of the same 37 fails without the repair), and the new
tests catch the five mutations tried. No new defect found.
