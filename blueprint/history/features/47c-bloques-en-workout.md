# Feature: Bloques en Workout

**From build-plan:** feature 47c
**Build attempt:** 1
**Branch:** feature/bloques-en-workout
**Status:** verified

## Goal

Que la pantalla de Workout muestre la checklist del gym como dos bloques,
"Entrada" al inicio y "Salida" al final, después de la caminata. Cada ítem es
un checkbox con su título y la dosis como texto secundario, y un contador de
marcados sobre el total. La web marca por id con la API de 47b, en vez de
mandar posiciones en el autoguardado, así un cambio en el archivo de
contenido ya no hace caer una marca en otro ítem (F-24, lado web).

## Requirements

Del build-plan (47c): «Bloques en Workout - "Entrada" al inicio y "Salida"
después de la caminata; checkbox con título y descripción secundaria,
contador 2/2 y 3/3, móvil y paleta de la app.»

Decisiones registradas que aplican (copiadas de `decisions.md`):

- [47] «UI web en la pantalla de Workout: bloque "Entrada" al inicio de la sesión y bloque "Salida" al final, después de la caminata. Cada ítem es un checkbox con título y la descripción en texto secundario. Debe verse bien en móvil y con la paleta de Daily Blocks. Muestra un contador tipo 2/2 y 3/3.»
- [47] Checklist de entrada y salida, contexto: «tengo 5 sesiones (Lunes Push, Martes Pull, Miércoles Legs A, Viernes Upper, Sábado Legs B). Cada sesión sigue este orden: calentamiento de entrada, series de aproximación (ya viven en el logger, no se tocan), entrenamiento de fuerza, caminata inclinada de 20 min, estiramiento de salida. Quiero una prueba de 1 semana, así que el contenido debe ser fácil de editar.» (2026-12-17).
- [47] Orden de la sesión confirmado: la caminata va antes del estiramiento de salida (2026-12-18).
- [47] La checklist solo se marca en sesiones en curso, igual que el resto del autoguardado: «sí».

## In scope

- La página de Workout carga la checklist de la sesión activa
  (`loadChecklist`) y la pasa a `ActiveWorkout`.
- `Checklist.tsx` pasa a recibir ítems `{ id, title, description, checked }`:
  título en el checkbox, descripción en texto secundario, contador
  `marcados/total`.
- Bloques con título "Entrada" (antes del primer ejercicio, donde hoy está
  "Calentamiento") y "Salida" (después de la sección "Cardio post-sesión",
  antes de Terminar/Descartar).
- Cada toque manda `PUT /api/fitness/sessions/[id]/checklist` con el id del
  ítem; las peticiones salen en orden, una tras otra. Si una falla, el ítem
  vuelve a su estado anterior y el bloque muestra el error.
- `ActiveWorkout` deja de mandar `warmupChecked`/`cooldownChecked` en el
  autoguardado; esos campos salen de `autosave.ts` porque quedan sin uso.

## Out of scope

- Historial e indicador semanal (47d).
- Cambiar la API, `SessionDto`, el `PATCH` o el contenido de la checklist.
- Android: sigue con `warmupChecked`/`cooldownChecked` hasta que migre.
- Cola offline para la checklist: el autoguardado de series no cambia; un
  toque sin conexión se revierte y se puede repetir.
- Cerrar F-24: queda abierto hasta que Android marque por id; en su
  resolución se anota que la web ya marca por id.

## Build loop

`workflow.stepReview` es `feature`: los pasos se encadenan sin parar y al
final hay un único paquete de revisión. `workflow.checkpointCommits` está
`disabled`: no hay commits por paso. `/complete` hace el commit final. No hay
migración.

## Build steps

- [x] **1. Envío en orden de las marcas.**
      - `src/lib/fitness/checklist-saver.ts` (sin React ni DOM, como
        `autosave.ts`): `createChecklistSaver(send)`, donde
        `send(body)` resuelve a `{ ok: true }` o `{ ok: false, error }` y
        nunca rechaza. Expone `mark(list, itemId, checked): Promise<result>`:
        cada llamada espera a que termine la anterior antes de enviar, y
        devuelve el resultado de su propio envío.
      - Tests en `src/lib/fitness/checklist-saver.test.ts` con un `send`
        falso controlable.

      *Done when:* `npx vitest run src/lib/fitness/checklist-saver.test.ts`
      pasa y comprueba: dos `mark` seguidos envían en el orden de llamada y
      el segundo no sale hasta que el primero resuelve; el cuerpo enviado es
      `{ list, itemId, checked }`; un fallo devuelve `{ ok: false, error }` y
      no bloquea el siguiente envío.

- [x] **2. Bloques Entrada y Salida en Workout.**
      - `src/app/fitness/workout/page.tsx`: con sesión activa, carga
        `loadChecklist(active.id)` y la pasa como prop `checklist` (si
        viniera `null`, listas vacías).
      - `src/components/fitness/Checklist.tsx`: props `title`, `items`
        (`ChecklistDto["entrada"]`), `onToggle(itemId, checked)` y `error`.
        Cada ítem: botón `role="checkbox"` con `aria-checked`, `CheckMark`,
        título (tachado y apagado si está marcado) y la descripción debajo en
        `text-[13px] text-muted-foreground`, unida con `aria-describedby`;
        alto mínimo `min-h-11`; `key` = id. Contador
        `{marcados}/{total}` como hoy. Sin ítems, no se muestra. El error se
        muestra bajo la lista con `role="alert"` y `text-status-red`.
      - `src/components/fitness/ActiveWorkout.tsx`:
        - Estado `entrada`/`salida` desde la prop; un toque cambia el ítem al
          instante y llama al saver; si falla, el ítem vuelve a como estaba y
          el bloque muestra el error. El error se borra en el siguiente envío
          correcto de ese bloque.
        - Mensaje de error: el `error` del servidor; con 404 o 409 se le
          añade " Recarga la página." (como el autoguardado); sin conexión,
          `Sin conexión. No se guardó la marca.`
        - Bloque "Entrada" donde está "Calentamiento"; bloque "Salida"
          después de la sección "Cardio post-sesión".
        - Quitar `warmupChecked`/`cooldownChecked`, `changeWarmup` y
          `changeCooldown`.
      - `src/lib/fitness/autosave.ts`: quitar `warmupChecked`/`cooldownChecked`
        de `Changes`, `toBody`, `isEmpty` y `withoutSaved`.

      *Done when:* `npm run build`, `npm run lint` y `npm test` pasan, y en
      el código:
      - Los títulos de bloque son exactamente "Entrada" y "Salida"; ya no
        existen "Calentamiento" ni "Vuelta a la calma" en `ActiveWorkout`.
      - "Salida" se renderiza después de la sección "Cardio post-sesión".
      - Cada ítem muestra título y descripción, y el contador es
        `marcados/total` (por ejemplo 2/4 en Entrada de Push con dos
        marcados, 3/3 en Salida de Push completa).
      - `ActiveWorkout` no envía `warmupChecked` ni `cooldownChecked`.
      - Con el servidor en marcha (si el navegador conectado está
        disponible): en una sesión Push en curso, marcar "Tijeras de brazos"
        sobrevive a recargar la página, y en una ventana de 390 px de ancho
        los bloques se leen sin desbordar.

## Files / areas

- `src/lib/fitness/checklist-saver.ts` y su test - nuevo.
- `src/app/fitness/workout/page.tsx` - carga la checklist.
- `src/components/fitness/Checklist.tsx` - ítems con descripción.
- `src/components/fitness/ActiveWorkout.tsx` - bloques, orden y envío.
- `src/lib/fitness/autosave.ts` - quitar los campos de marcas por posición.
- `blueprint/context/findings.md` - nota en la resolución de F-24 (sigue
  `open`).

## Data / contracts

- Lectura: `loadChecklist(id)` de `src/lib/fitness/sessions.ts` en el
  servidor (`ChecklistDto`: `sessionId`, `routineDayKey`, `entrada`,
  `salida`; cada ítem `{ id, title, description, checked }`).
- Escritura: `PUT /api/fitness/sessions/[id]/checklist`, cuerpo
  `{ "list": "entrada" | "salida", "itemId": "<id>", "checked": boolean }`.
  `200` con la checklist; `400`, `404`, `409`
  (`Esta sesión ya no está en curso.`) o `500` con `{ error }`. El cliente
  no reemplaza su estado con la respuesta: un toque más nuevo ya puede
  haberlo cambiado.
- El texto de títulos y descripciones viene del archivo del repo; React lo
  escapa (sin HTML).

## Testing

- Vitest (`npm test`, entorno node, solo `src/**/*.test.ts`): tests del
  saver. Los componentes no tienen tests en el repo.
- `verification.uiEvidence` es `when-available`: si el Chrome conectado está
  disponible y el usuario arranca el servidor, se comprueba en el navegador
  (marcar, recargar, ancho móvil). Si no, se dice que no se probó en vivo.

## Notes for the AI

- No hay comando `Verify` declarado; la alternativa es `npm run build` +
  `npm test` + `npm run lint`.
- Paleta y estilos: reutilizar `SECTION`, `SECTION_LABEL`, `ROW_LIST` de
  `components/layout/sections`, `CheckMark` y los tokens existentes
  (`text-muted-foreground`, `border-muted`, `text-status-red`). Nada de
  colores nuevos.
- El `fetch` del saver va en `ActiveWorkout` (o un hook pequeño junto a él),
  con `content-type: application/json`; el saver solo ordena.
- No tocar el `PATCH`, el esquema `sessionUpdateInput` ni `SessionDto`.
- No arrancar el servidor; pedir al usuario que lo arranque para la prueba
  en vivo.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8992,"specSha256":"14bf053a3498a57e656effb04a1f3bf161ab151ff275bfd1b255172f15147224","branch":"refs/heads/feature/bloques-en-workout","head":"ae0bea5bdab15894794d24357a4bce6674e59e87","baseRef":"refs/heads/master","baseCommit":"ae0bea5bdab15894794d24357a4bce6674e59e87","sourceTree":"070dce6470c07183f6df04349a1876ca9a96a436","landing":"local-merge","absentOptional":[]} -->
