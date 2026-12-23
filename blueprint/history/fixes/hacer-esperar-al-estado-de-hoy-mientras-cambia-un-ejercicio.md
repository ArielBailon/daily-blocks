# Fix: Hacer esperar al estado de hoy mientras cambia un ejercicio

**Type:** Fix
**Status:** verified
**Branch:** fix/hacer-esperar-al-estado-de-hoy-mientras-cambia-un-ejercicio
**Fixes:** F-42, F-40

## El problema

- **F-42, tarjeta sin el ajuste de hoy:** puedes guardar «Estado de hoy» o el modo retorno
  mientras esperas una sustitución o un ejercicio añadido (`applyDayState`,
  `src/components/fitness/ActiveWorkout.tsx:328`). Si la respuesta del estado llega primero, la
  tarjeta nueva muestra 50 kg × 9 cuando el servidor sugiere 40 kg × 8, y esos pesos se guardan
  con su primera serie. Si la sustitución se rechaza, la pantalla y el servidor quedan con pesos
  distintos hasta que editas la tarjeta.
- **F-40, aviso que no se va:** si cierras la hoja durante la espera y el servidor rechaza la
  sustitución, la tarjeta muestra «No se pudo sustituir el ejercicio. Reintenta.»
  (`src/components/fitness/ExerciseCard.tsx:544`). Al completar una serie, «Máquina ocupada»
  desaparece y el aviso se queda sin nada que reintentar.

## El arreglo

- **F-42:** el estado de hoy no coincide con una sustitución ni con un añadido.
  - Mientras se espera una sustitución o un añadido, «Guardar», «Activar retorno» y «Quitar» (el
    del retorno) están desactivados.
  - Mientras se guarda el estado, están desactivados los ejercicios de las hojas «Añadir
    ejercicio» y «Sustituir», y el botón «Reintentar» de una sustitución sin confirmar. Las hojas
    se pueden abrir y cerrar.
  - Guardar el estado tiene el mismo límite de 20 s que los demás guardados. Hoy no tiene ninguno,
    y una respuesta que no llega bloquearía también las sustituciones. Al pasar el límite sale el
    aviso de siempre, «No se pudo guardar. Reintenta.», y repetirlo es seguro.
- **F-40:** el aviso de la tarjeta sale solo mientras no hay ninguna serie completada, igual que
  «Máquina ocupada».

**Qué cambia para ti:** con señal débil, esos botones pueden quedar desactivados unos segundos. Se
ven atenuados, sin mensaje nuevo, como ya pasa con «Terminar sesión».

**Suposición:** una tarjeta bloqueada con «Reintentar» no desactiva el estado de hoy, solo una
petición en marcha. Al reintentar, la respuesta ya trae el ajuste.

**No debe romper:**

- Anotar series, escribir notas y quitar ejercicios durante cualquiera de esas esperas.
- El formulario de «Estado de hoy» se puede rellenar, cancelar u omitir como ahora.
- Las protecciones de F-41, F-39 y F-38.

**Fuera de alcance:**

- El límite de tiempo al añadir: repetir un «añadir» que sí llegó duplicaría el ejercicio. Si esa
  respuesta no llega, el estado de hoy queda desactivado hasta que el navegador corta la petición
  o recargas.
- Una sustitución sin confirmar que el servidor rechaza al reintentar, con un cambio de estado en
  medio: los pesos en pantalla se guardan con la siguiente edición de esa tarjeta.
- F-14.

## Pasos

1. [x] Evitar que el estado de hoy coincida con una sustitución o un añadido, y limitar su espera.
   **Hecho cuando,** con la pantalla y la ruta reales sobre una base de datos temporal en memoria
   y la red simulada:
   - con una sustitución o un añadido en espera, los botones del estado están desactivados; al
     llegar la respuesta se activan, y guardar el estado deja la tarjeta nueva con la sugerencia
     del servidor. Con el código actual se puede guardar durante la espera y falla;
   - con el estado en espera, no se puede elegir un ejercicio en ninguna de las dos hojas ni pulsar
     «Reintentar»; al llegar la respuesta, sí;
   - si el estado, la sustitución o el añadido fallan, los botones vuelven a activarse;
   - sin respuesta, guardar el estado acaba a los 20 s con «No se pudo guardar. Reintenta.»;
   - durante esas esperas se pueden anotar series y quitar ejercicios, y todo se guarda.
2. [x] Mostrar el aviso de la tarjeta solo si se puede reintentar.
   **Hecho cuando:**
   - tras un rechazo con la hoja cerrada, la tarjeta muestra «No se pudo sustituir el ejercicio.
     Reintenta.» y, al completar una serie, el aviso desaparece. Con el código actual se queda;
   - secuencias al azar con mala red, que pulsan solo botones activos, acaban sin series perdidas,
     sin pesos de otro ejercicio y con la sugerencia del servidor en cada tarjeta;
   - pasan `npm test`, `npm run lint` y `npm run build`.

El proyecto no tiene tests de componentes, así que se prueba con simulaciones fuera del
repositorio y la parte visual, a mano. No cambian el servidor, la API ni la app Android.

## Verificar

En un entreno de prueba (escribe en datos reales), con las herramientas de desarrollo de Chrome en
red lenta:

1. Elige un sustituto en «Máquina ocupada» y cierra la hoja: los botones de «Estado de hoy» están
   atenuados hasta que cambia la tarjeta.
2. Pulsa «Activar retorno» y abre «+ Añadir ejercicio» enseguida: los ejercicios están atenuados
   hasta que termina de guardarse.
3. Añade el ejercicio: su peso sugerido lleva ya el ajuste del retorno.

El rechazo de una sustitución (F-40) no se puede provocar a mano con facilidad; lo cubren las
simulaciones.

Tras `/audit current`, F-42 y F-40 quedan cerrados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5225,"specSha256":"22769f5f80f279375a5d6e96c3c956f2f1e1b4224fe3e7292688212d04cd6e3f","branch":"refs/heads/fix/hacer-esperar-al-estado-de-hoy-mientras-cambia-un-ejercicio","head":"6339c4112141a68075b79cc54783bf7820eca9c2","baseRef":"refs/heads/master","baseCommit":"6339c4112141a68075b79cc54783bf7820eca9c2","sourceTree":"e1839eda1f258647eb7411ee4162b6423781bbcb","landing":"local-merge","absentOptional":[]} -->

## Findings

### hacer-esperar-al-estado-de-hoy-mientras-cambia-un-ejercicio/F-40 [P3] closed - The "could not substitute" message can stay on a card for the rest of the workout

**File:** src/components/fitness/ExerciseCard.tsx:544
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** This branch introduces it: before, the message only existed inside the sheet. If you close the sheet during the
wait and the server rejects the change, or if "Reintentar" is rejected, the card shows "No se pudo sustituir el ejercicio.
Reintenta.". Only opening "Máquina ocupada" again clears it, and that button disappears once a set is done. Reproduced with the real
screen: after the rejection, a set was logged and saved, and the message stayed with nothing left to retry. No data is affected.
**Suggested fix:** Clear `replacement` when a set of that card changes, or show the message only while no set is done.
**Resolution:** 2026-12-23: the card shows the message only while no set is done, like "Máquina ocupada". Checked with the real screen on a
throwaway database: after a rejection with the sheet closed, the message shows and leaves with the first set done.
Re-reviewed 2026-12-23 by /audit and closed. The message uses the same condition as "Máquina ocupada", so it never shows without a way
to retry, and a set logged after the rejection is saved.

### hacer-esperar-al-estado-de-hoy-mientras-cambia-un-ejercicio/F-42 [P3] closed - A day state saved while a substitution or an addition waits does not reach that card

**File:** src/components/fitness/ActiveWorkout.tsx:328
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. It is the opposite order of F-41 and
the spec leaves it out of scope. Reproduced with the real screen and route on a throwaway database, holding the first answer until
after the day state:
- **Substitution or added exercise.** The new card shows 50 kg x 9 without the adjustment of today, while the server suggests
  40 kg x 8 and the other cards show it. Those weights are saved with the first set logged on that card.
- **Rejected substitution.** The unlocked card shows the new weights, but the server keeps the old ones until a set of that card is
  edited, because a locked card does not queue its sets.
Reloading before logging a set shows the right suggestion in the first case. It needs the day state to be saved during that wait.
**Suggested fix:** Do not let them overlap: disable the day state buttons while a substitution or an addition waits, and those two
while the day state is being saved.
**Resolution:** 2026-12-23: the day state buttons are disabled while a substitution or an addition waits, and both sheets and "Reintentar" while
the day state is being saved, which now has the 20 s limit. Checked with the real screen and route on a throwaway database, pressing
the real buttons: every card ends with the suggestion of the server.
Re-reviewed 2026-12-23 by /audit and closed. The two requests cannot overlap from the screen, also with a double tap or a sheet left
open. In 104 random runs on a good or bad network where the suggestions could be compared, every card had the one of the server.
