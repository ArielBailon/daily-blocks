# Feature: Transiciones y movimiento ligero

**From build-plan:** feature 40
**Build attempt:** 1
**Status:** verified
**Branch:** feature/transiciones-y-movimiento-ligero

## Goal

Dar continuidad visual a la app sin quitarle rapidez (`DESIGN.md`, mundo A
Esencial):

- **Pestañas:** al cambiar de pestaña, el contenido entra con un fundido y un
  desplazamiento corto en la dirección de la pestaña elegida.
- **Hojas:** suben al abrirse y bajan al cerrarse.
- **Barras flotantes:** entran y salen deslizándose.

El movimiento acompaña la acción, nunca la retrasa. Con "reducir movimiento"
activado no hay ninguna animación.

## In scope

- **Cambio de pestaña.** Al tocar una pestaña de la barra inferior o del
  segmentado de Fitness:
  - El contenido saliente (el `<main>` de la pantalla) se desvanece y se
    desplaza hacia el lado contrario.
  - El entrante aparece desde el lado de la pestaña elegida. Si la pestaña está
    a la derecha de la actual, el contenido entra desde la derecha; si está a
    la izquierda, desde la izquierda.
  - Duración entre 150 y 200 ms, con un desplazamiento de 24 px.
  - Solo se animan `translate` y `opacity`.
- **Barras fijas quietas.** La barra inferior, la FocusBar y la barra de
  descanso no se mueven durante el cambio de pestaña. Quedan por encima del
  contenido que se desliza. El segmentado de Fitness vive en el layout y no
  participa.
- **Esqueleto → contenido.** Cuando una pantalla pasa por su `loading.tsx`, el
  esqueleto entra con el mismo movimiento direccional. Cuando llega el contenido
  real, se sustituyen con un fundido cruzado corto (unos 150 ms), sin saltos de
  layout.
- **Hojas.**
  - `AddExerciseSheet` y `SubstituteSheet` suben desde abajo en el móvil y
    entran desde la derecha en pantallas `lg`, donde son un panel lateral. Al
    cerrarse hacen el recorrido inverso.
  - `PresetPicker`, que es un diálogo centrado, sube unos px con un fundido al
    abrirse y baja al cerrarse.
  - El fondo (`::backdrop`) aparece y desaparece con un fundido.
- **Barras flotantes.** `FocusBar` (en Hoy) y `RestTimerBar` (en el entreno)
  entran deslizándose desde abajo cuando aparecen y salen hacia abajo cuando
  desaparecen. Ocurre en todos los casos: iniciar o terminar el foco, empezar,
  saltar o terminar un descanso.
- **Reducir movimiento.** Con `prefers-reduced-motion: reduce`:
  - Las transiciones de vista, hojas y barras tienen duración 0.
  - Las salidas no retienen nada en pantalla.
- **Interacción durante la animación.** Los toques siguen llegando a la página
  mientras dura una transición (`::view-transition { pointer-events: none; }`).
  Ninguna navegación ni acción espera a que termine una animación.

## Out of scope

- Gestos de deslizar entre pestañas.
- Microanimaciones al marcar bloques o series.
- La vibración.
- `BreakScreen` y cualquier otro diálogo no listado.
- Morphs de elementos compartidos entre pantallas.
- Animar el cambio de fecha dentro de Hoy (`/?fecha=`) o `router.refresh()`.
- Una animación direccional para el botón "atrás" del navegador: no lleva tipo
  de transición, así que solo hace el fundido de entrada por defecto.
- Dependencias nuevas, incluido Framer Motion.

## Build loop

`workflow.stepReview: feature`: se construyen los pasos seguidos y se presenta un
único paquete de revisión al final. `workflow.checkpointCommits: disabled`: no hay
commits intermedios; `/complete` hace el commit de la feature.

## Build steps

1. [x] **Dirección entre pestañas (lógica pura).**
   - En `src/lib/navigation.ts`:
     - Exportar el orden de las pestañas de Fitness (`FITNESS_TABS`, que se
       mueve desde `FitnessTabs.tsx`).
     - Añadir `navDirection(order, from, to)`. Devuelve `"nav-forward"` si `to`
       está a la derecha de `from`, `"nav-back"` si está a la izquierda, y
       `null` si son la misma pestaña o alguna es desconocida.
   - Tests en `src/lib/navigation.test.ts`.
   - Done when: `npm test` pasa con casos para adelante, atrás, la misma
     pestaña y una pestaña desconocida.
2. [x] **Transición entre pestañas.**
   - **`ScreenTransition`:** nuevo `src/components/layout/ScreenTransition.tsx`.
     Envuelve el `<main>` de cada pantalla en `<ViewTransition>` de React con:
     - `enter`: `nav-forward`/`nav-back` según el tipo, y un fundido como
       `default`.
     - `exit`: `nav-forward`/`nav-back` según el tipo, y `none` como `default`.
     - `default="none"`.
   - **Dónde se usa:**
     - Las páginas `/`, `/historial`, `/winter-arc`, `/mas`, `/plantillas`,
       `/ajustes`, `/fitness`, `/fitness/history`, `/fitness/history/[id]`,
       `/fitness/progress` y la rutina de `/fitness/workout`.
     - El `<main>` de `ActiveWorkout`.
     - `ScreenSkeleton`. Su `exit` por defecto es un fundido, para la
       sustitución por el contenido.
   - **Enlaces:** `NavBar` y `FitnessTabs` pasan `transitionTypes` a `<Link>`
     según `navDirection`.
   - **CSS en `globals.css`:**
     - Keyframes de fundido y desplazamiento.
     - Clases `nav-forward`, `nav-back` y del fundido.
     - Anclaje de las barras fijas: `view-transition-name` por barra y
       `view-transition-class: anchored`, con la animación del grupo
       desactivada, el `z-index` por encima del contenido y la instantánea
       vieja oculta.
     - `pointer-events: none` en `::view-transition`.
     - Duraciones a 0 con reducir movimiento.
     - El fundido de `root` con la misma duración.
     - Los nombres se ponen con clases arbitrarias de Tailwind (`[view-transition-name:…]`), no con estilos en línea.
   - Done when: con `npm run build && npm run start` en Chrome:
     - Tocar una pestaña a la derecha desliza el contenido hacia la izquierda,
       y una a la izquierda hacia la derecha, en ≤ 200 ms.
     - La barra inferior no se mueve y el contenido no se pinta encima de ella.
     - El segmentado de Fitness hace lo mismo entre sus vistas.
     - El esqueleto cede al contenido con un fundido, sin saltos.
     - Con "reducir movimiento" emulado, el cambio es instantáneo.
     - `npm run lint` pasa.
3. [x] **Hojas animadas.**
   - **Clases en `globals.css`**, aplicadas a los tres `<dialog>`, con
     `@starting-style` y `transition-behavior: allow-discrete` para `display` y
     `overlay`:
     - Una de hoja: desde abajo, y desde la derecha en `lg`.
     - Una de diálogo centrado: sube unos px con fundido.
     - Fundido del `::backdrop`.
   - **`PresetPicker`:** se desmonta en cuanto se cierra (`BlockRow` lo monta
     con `pickerOpen`). Para que pueda animar su salida, llama a `onClose`
     cuando termina su transición de cierre (`transitionend`, con un tope igual
     a la duración). Con reducir movimiento lo llama al instante.
   - Done when: en Chrome las tres hojas suben al abrir y bajan al cerrar.
     Escape, el toque en el fondo, Cancelar y el envío siguen cerrándolas. El
     foco vuelve al botón que las abrió. Con reducir movimiento abren y cierran
     al instante. En Safari abren animadas; si cierran sin animación, es
     aceptable, porque Safari no soporta `overlay`.
4. [x] **Barras flotantes animadas.**
   - **`usePresence`:** hook pequeño en `src/components/layout/usePresence.ts`.
     - Mantiene montado el contenido durante la salida (150 ms) y expone si
       está saliendo.
     - Conserva el último valor mostrado.
     - Con reducir movimiento, la salida es inmediata.
   - **`FocusBar`:** sigue mostrando la última sesión mientras sale.
   - **`RestTimerBar`:** entra con `@starting-style` y sale con la clase de
     salida. `ActiveWorkout` la mantiene montada mientras sale.
   - **Anclaje:** las dos barras llevan su `view-transition-name` anclado del
     paso 2.
   - Done when: en Chrome:
     - Iniciar el foco desliza la FocusBar hacia arriba; terminarlo o
       abandonarlo la desliza hacia abajo.
     - Marcar una serie desliza la barra de descanso hacia arriba; Saltar y el
       fin del descanso la deslizan hacia abajo.
     - Durante la salida no se puede pulsar nada que ya no sea válido: la barra
       que sale no recibe toques.
     - Con reducir movimiento, todo es instantáneo.
     - `npm test`, `npm run lint` y `npm run build` pasan.

## Files / areas

- `src/lib/navigation.ts` y `src/lib/navigation.test.ts`: pestañas de Fitness y
  `navDirection`.
- `src/components/layout/ScreenTransition.tsx` (nuevo) y `ScreenSkeleton.tsx`.
- `src/components/layout/usePresence.ts` (nuevo).
- `src/components/layout/NavBar.tsx` y `src/components/fitness/FitnessTabs.tsx`:
  `transitionTypes`, nombre anclado de la barra inferior.
- Páginas: `src/app/page.tsx`, `historial`, `winter-arc`, `mas`, `plantillas`,
  `ajustes`, `fitness/page.tsx`, `fitness/history/page.tsx`,
  `fitness/history/[id]/page.tsx`, `fitness/progress/page.tsx` y
  `fitness/workout/page.tsx`.
- `src/components/fitness/ActiveWorkout.tsx`, `RestTimerBar.tsx`,
  `AddExerciseSheet.tsx` y `SubstituteSheet.tsx`.
- `src/components/focus/FocusBar.tsx` y `PresetPicker.tsx`.
- `src/app/fitness/layout.tsx`: lleva su propio `ScreenTransition`, porque React
  solo anima la entrada y la salida en un `<ViewTransition>` situado antes de
  cualquier nodo DOM del subárbol que se monta o desmonta.
- `src/lib/motion.ts` y `src/lib/motion.test.ts` (nuevos): leen `--motion-exit`
  para las esperas en JS (0 con reducir movimiento).
- `src/app/globals.css`: keyframes, clases de transición, anclaje, hojas y
  reducir movimiento.

## Data / contracts

- Sin cambios de datos, API ni esquema.
- **Tipos de transición:** exactamente dos, `"nav-forward"` y `"nav-back"`.
- **Nombres de vista:** uno por elemento visible a la vez.
  - `tab-bar` (barra inferior), `focus-bar` y `rest-bar`.
  - Ningún nombre se repite en la misma pantalla.
  - `ScreenTransition` no fija `name`, así React genera uno automático por
    instancia.
- **Duraciones:**
  - Cambio de pestaña: entrada 200 ms y salida 150 ms, simultáneas.
  - Fundido de esqueleto a contenido: 150 ms.
  - Hojas y barras: entrada 200 ms y salida 150 ms.
  - Desplazamiento de pestaña: 24 px.
  - Se definen como variables CSS en `:root`, en un solo sitio.

## Testing

- **Unitarios (Vitest):** `navDirection` y el orden de las pestañas de Fitness.
- **Sin test unitario:** `usePresence` y los componentes. El proyecto no tiene
  Testing Library ni harness de navegador, así que se verifican a mano en
  Chrome con `npm run build && npm run start` y la emulación de "reducir
  movimiento" de DevTools.
- **Safari / iOS:** prueba manual del usuario en su iPhone. `<ViewTransition>`
  necesita Safari 18 o superior; en navegadores sin soporte, la navegación
  funciona igual pero sin animación.
- **Checks finales:** `npm test`, `npm run lint` y `npm run build`.

## Notes for the AI

- **Versión de Next.** Antes de escribir, lee
  `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`. Allí está
  el patrón de `enter`/`exit` por tipo, el anclaje de barras, `pointer-events` y
  reducir movimiento. `ViewTransition` se importa de `react`; Next 16 lo trae
  sin configuración. `<Link transitionTypes>` está en `link.md`.
- **Dónde va `ScreenTransition`.** Envuelve el `<main>` de cada pantalla, no
  la página entera ni el layout: los layouts no disparan `enter`/`exit`. Así
  la FocusBar y la barra de descanso, que viven fuera del `<main>`, quedan
  fuera del deslizamiento.
- **`loading.tsx`.** La navegación primero muestra el esqueleto: la salida de
  la pantalla vieja y la entrada del esqueleto llevan el tipo direccional. La
  revelación del contenido llega después, sin tipo, y usa el `default`
  (fundido). Comprueba en el navegador que esta secuencia no hace un doble
  deslizamiento.
- **Toque inmediato.** No toques el estado `tapped` de `NavBar` ni de
  `FitnessTabs`: la pestaña se ilumina antes de que empiece cualquier
  animación.
- **Hojas.** Usa CSS nativo: `@starting-style`, `transition` sobre
  `translate`, `opacity`, `display` y `overlay` con `allow-discrete`, en las
  clases de `globals.css`, siguiendo el patrón de capas que ya tiene ese
  archivo. No lo hagas con JS de animación.
- **Proporcionalidad.** `usePresence` es la única abstracción nueva además de
  `ScreenTransition`. No añadas un sistema de animaciones general.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":12313,"specSha256":"877516d2adb159584d909ae0929869bda081931f27b9c5d8b87c2a42fe1bd660","branch":"refs/heads/feature/transiciones-y-movimiento-ligero","head":"e7e4fd0f0f483f85080abe4e4a352160ef869f76","baseRef":"refs/heads/master","baseCommit":"e7e4fd0f0f483f85080abe4e4a352160ef869f76","sourceTree":"c3a80b7838948ae715e20ef95df17b81e55f5880","absentOptional":[]} -->
