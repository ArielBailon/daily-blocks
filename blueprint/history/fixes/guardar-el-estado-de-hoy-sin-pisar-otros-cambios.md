# Fix: Guardar el estado de hoy sin pisar otros cambios

**Type:** Fix
**Status:** verified
**Branch:** fix/guardar-el-estado-de-hoy-sin-pisar-otros-cambios
**Fixes:** F-41, F-39

## El problema

Al guardar «Estado de hoy» o el modo retorno, el servidor recalcula los pesos sugeridos.
`applyDayState` (`src/components/fitness/ActiveWorkout.tsx:328`) los pone en las series que no has
tocado y los guarda. Falla en dos casos raros:

- **F-41, pesos de otro ejercicio:** guardas el estado y sustituyes un ejercicio. Si la respuesta
  del estado llega después de la de la sustitución, todavía habla del ejercicio antiguo. La
  tarjeta nueva toma su sugerencia y sus pesos, y se guardan. Las series no quedan marcadas como
  hechas.
- **F-39, edición perdida:** si editas una serie en los milisegundos entre la llegada de la
  respuesta y su paso a la pantalla, se guardan los valores anteriores a tu edición. La pantalla
  muestra 98 kg, el servidor no los tiene y no sale ningún error.

Los dos existían antes de los últimos arreglos y se reprodujeron con la pantalla real.

## El arreglo

Solo cambia `applyDayState`:

- **F-41:** una tarjeta se actualiza solo si la respuesta habla del ejercicio que muestra. Si no,
  se queda como está: la respuesta de la sustitución ya trajo su sugerencia. El resto de tarjetas
  se actualiza como ahora.
- **F-39:** la respuesta pasa a la pantalla en el acto (`flushSync` de React) y sus series entran
  en la cola justo después, en el mismo paso. Así ninguna edición puede colarse en medio: la
  anterior ya está incluida y la posterior se guarda encima.

**Suposición:** «en el acto» solo afecta a esta respuesta. El resto de la pantalla sigue igual.

**No debe romper:**

- Las series vacías o con la sugerencia anterior toman la nueva y se guardan. Lo que escribiste o
  completaste se conserva.
- Una tarjeta bloqueada por una sustitución sin confirmar no guarda series.
- Si la respuesta no cambia ninguna serie, no se guarda nada ni se borra un error visible.

**Fuera de alcance:**

- **El orden contrario:** guardas el estado mientras esperas una sustitución o un ejercicio
  añadido, y la respuesta del estado llega antes. Por lo que se lee en el código, la tarjeta nueva
  puede quedar con la sugerencia sin el ajuste de hoy. No se ha reproducido.
- F-40 y F-14.

## Pasos

1. [x] Aplicar la respuesta del estado solo a su ejercicio y sin pisar ediciones.
   **Hecho cuando,** con la pantalla y la ruta reales sobre una base de datos temporal en memoria
   y la red simulada:
   - F-41: con la respuesta del estado retrasada hasta después de la sustitución, la tarjeta nueva
     conserva su sugerencia y sus pesos, en pantalla y en el servidor, y las demás tarjetas toman
     los nuevos. Con el código actual falla;
   - F-39: una edición hecha entre la respuesta y su paso a la pantalla acaba guardada en el
     servidor. Con el código actual falla;
   - sin retrasos, las series sin tocar toman la nueva sugerencia y se guardan, y las escritas o
     completadas no cambian;
   - una tarjeta bloqueada no guarda series, y una respuesta sin cambios no guarda nada;
   - en secuencias al azar con mala red, que incluyan el estado y sustituciones, ninguna edición
     de series se pierde y ninguna tarjeta toma pesos de otro ejercicio;
   - pasan `npm test`, `npm run lint` y `npm run build`.

El proyecto no tiene tests de componentes, así que se prueba con simulaciones fuera del
repositorio. No cambian el servidor, la API ni la app Android.

## Verificar

En un entreno de prueba (escribe en datos reales):

1. Con todas las series sin tocar, escribe un peso en una y guarda «Estado de hoy» con valores
   bajos: las demás series sugeridas cambian y la tuya no.
2. Recarga la página: ves los mismos valores.
3. Con las herramientas de desarrollo de Chrome en red lenta, guarda el estado y sustituye enseguida
   un ejercicio sin series hechas: la tarjeta nueva no muestra los pesos del ejercicio antiguo.

Las dos situaciones originales dependen de milisegundos o del orden de las respuestas, así que a
mano no se pueden provocar con seguridad; las cubren las simulaciones.

Tras `/audit current`, F-41 y F-39 quedan cerrados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4219,"specSha256":"753a5e83ec1d65f204b977acb0e7b6b47257fd2c1a628e962ca3403cbaec8763","branch":"refs/heads/fix/guardar-el-estado-de-hoy-sin-pisar-otros-cambios","head":"1f6b655c8f09713b7a7a08f862f0aa9e8d7a68a6","baseRef":"refs/heads/master","baseCommit":"1f6b655c8f09713b7a7a08f862f0aa9e8d7a68a6","sourceTree":"d89f4f55900232cfeec88bbc09761ca465f3e34c","landing":"local-merge","absentOptional":[]} -->

## Findings

### guardar-el-estado-de-hoy-sin-pisar-otros-cambios/F-39 [P3] closed - An edit made just as a day state answer arrives can be overwritten without warning

**File:** src/components/fitness/ActiveWorkout.tsx:321
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. `applyDayState` calls `queue` inside the
`setExercises` updater, which React can run after a newer edit was queued. The old sets then replace the newer ones in the queue. The
screen keeps the new value, the server gets the old one, and no error shows: 98 kg on the screen, empty on the server. Reproduced with
the real screen and hook by placing the edit between the answer and its render; 2 of 351 random runs on a bad network ended like this
(one was traced to this cause, the other has the same symptom). The window is a few milliseconds and any later edit of that card
saves it, so it is rare.
**Suggested fix:** Queue those sets outside the updater, from the state React committed, so that a newer edit is never replaced.
**Resolution:** 2026-12-23: `applyDayState` renders the answer with `flushSync` and queues its sets right after, so no edit fits in between.
Checked with the real screen and route on a throwaway database: an edit placed in that gap is saved now and was lost before.
Re-reviewed 2026-12-23 by /audit and closed. Edits placed right before, right after and while the answer arrives are saved with the
value on the screen; the old code loses the one placed right after. A pending removal and a closed screen are safe too.

### guardar-el-estado-de-hoy-sin-pisar-otros-cambios/F-41 [P3] closed - A late day state answer gives a substituted card the weights of the old exercise

**File:** src/components/fitness/ActiveWorkout.tsx:341
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. `applyDayState` matches cards by slot and
does not check that the answer talks about the same exercise. If you save the day state, substitute an exercise before the answer
arrives, and the substitution answers first, the older answer still describes the old exercise. The new card then takes its
suggestion and weights, and they are saved: "Ej 6-4", without history, showed 40 kg x 8 from the exercise it replaced, on the screen
and on the server. The sets are not marked as done, so you can still see and correct them. It needs the two answers out of order.
**Suggested fix:** Skip a card when the `exerciseId` of the answer is not the one on the card. The day state is out of scope in this
spec, so it can be done later.
**Resolution:** 2026-12-23: `applyDayState` skips a card when the answer describes another exercise. Checked with the real screen and
route on a throwaway database, with the day state answer held until after the substitution: the old code fails, the new one does not.
Re-reviewed 2026-12-23 by /audit and closed. With the answer held until after the substitution, the new card keeps its own weights and
the other cards take the new ones, on the screen and on the server. No random run showed weights of another exercise; the old code did.
