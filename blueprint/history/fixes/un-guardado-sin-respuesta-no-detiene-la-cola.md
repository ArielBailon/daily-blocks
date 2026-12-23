# Fix: Un guardado sin respuesta no detiene la cola

**Type:** Fix
**Status:** verified
**Branch:** fix/un-guardado-sin-respuesta-no-detiene-la-cola
**Fixes:** F-19, F-28

## El problema

Los guardados del entreno van de uno en uno y el `fetch` de
`src/components/fitness/useSessionAutosave.ts:19` no tiene límite de tiempo. Si uno no
recibe respuesta (señal muy débil, o el teléfono suspende la petición), esperan detrás:

- las series que anotes después,
- el reintento al volver a la app,
- el botón «Terminar».

La pantalla se queda en «Guardando…» hasta que el navegador abandona la petición. Los
valores siguen en la cola, pero solo en memoria.

Reproducido el 2026-12-23 con la cola real y un servidor local que no contesta la primera
petición:

| | Hoy | Con un límite (1 s en la prueba) |
|---|---|---|
| «Terminar» y el reintento | seguían esperando a los 4 s, cuando acabó la prueba | reciben el fallo |
| Peticiones enviadas | 1 | 2 |
| Valores más nuevos | sin enviar | guardados en el siguiente intento |

No está reproducido en un teléfono. F-19 aconsejaba esperar a que pasara en el gym.

**F-28 (encontrado en la auditoría del paso 1).** Si vuelves a la app o editas mientras un
guardado está colgado, ese intento se une al que va a fallar. Al cumplirse el límite sale
el aviso y no se vuelve a enviar nada hasta otra edición, ocultar la app o «Terminar».

## El arreglo

- `createAutosave` (`src/lib/fitness/autosave.ts`) crea la señal
  `AbortSignal.timeout(20_000)` en cada envío, también en la copia de salida, y la pasa a
  `send`. El hook la pasa al `fetch`.
- Un guardado que supera el límite se trata como cualquier fallo de red: los valores
  siguen en la cola y se ve «Sin conexión. Los cambios se guardarán al reintentar.». Sale
  con la siguiente edición, al volver a la app o al pulsar «Terminar».
- Si la respuesta correcta se corta a la mitad, también se ve ese aviso. Antes el guardado
  fallaba sin mostrar nada (encontrado al implementar).
- **F-28:** si la app vuelve o vence la espera de una edición mientras un guardado está en
  marcha y ese guardado falla, la cola lo intenta una vez más.

**Por qué 20 s:** el servidor puede seguir trabajando aunque el navegador abandone. Su
transacción espera hasta 2 s para empezar y dura como máximo 15 s (`TX_OPTIONS`). Con un
límite menor, un guardado viejo podría escribirse después del nuevo y pisarlo.

**No debe romper:**

- La espera de 600 ms, un guardado a la vez y el último valor como el último escrito.
- El envío inmediato con `keepalive` al salir de la app.
- «Terminar» no cierra la sesión si el guardado falla.
- Los textos de error y el contrato del `PATCH`.

**Fuera de alcance:**

- Añadir, quitar o sustituir un ejercicio, y el estado del día (`structural`): no detienen
  la cola. Además, repetir un «añadir» que sí llegó duplicaría el ejercicio.
- Las peticiones propias de «Terminar» y «Descartar», la checklist y los ajustes de
  entrenamiento, que tampoco tienen límite.
- Reintentar cada cierto tiempo sin que edites ni vuelvas a la app.

**Límites conocidos:**

- Con la copia de salida de por medio, la espera puede sumar dos límites (unos 40 s).
- Un guardado que hoy termina bien después de 20 s pasará a fallar y se enviará otra vez.
  Repetirlo no duplica nada, porque cada envío reemplaza las series del ejercicio.
- Si la red entrega tarde una petición ya abandonada, podría pisar un valor más nuevo. Es
  poco probable y ya puede pasar hoy cuando es el navegador el que abandona.

## Pasos

1. [x] Poner el límite de 20 s a los envíos de la cola.
   **Hecho cuando:**
   - Un test comprueba que un guardado sin respuesta falla al cumplirse el límite,
     «Terminar» recibe el fallo y el siguiente intento guarda los valores más nuevos.
     Falla con el código actual.
   - Un test comprueba lo mismo con la copia de salida: al cumplirse su límite, la cola
     sigue. Falla con el código actual.
   - Un test comprueba que cada envío pide un límite de `20_000` ms.
   - Siguen pasando los demás tests de `autosave.test.ts`.
   - Al repetir la prueba con el servidor local que no contesta, la petición se corta.
   - Pasan `npm test`, `npm run lint` y `npm run build`.
2. [x] Reintentar una vez si se pidió guardar durante un guardado que falla (F-28).
   **Hecho cuando:**
   - Un test comprueba que, al volver a la app durante un guardado colgado, los valores se
     envían otra vez al cumplirse el límite. Falla con el código actual.
   - Un test comprueba lo mismo con una edición. Falla con el código actual.
   - Un test comprueba que, si el nuevo intento también falla, no hay un tercero.
   - Pasan `npm test`, `npm run lint` y `npm run build`.

## Verificar

- En tu Chrome, con un entreno en curso y la red en «Offline» en DevTools: anota una
  serie, comprueba el aviso «Sin conexión…», vuelve a «Online», anota otra y comprueba
  que el aviso desaparece. Es el mismo camino que sigue un guardado que supera el límite.
  Escribe en el entreno real.
- Tras `/audit current`, F-19 y F-28 quedan cerrados.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5139,"specSha256":"208dbe464fdc6a38fa097eae6d0a2dc2c097534a56931d7769d009a3d2797f08","branch":"refs/heads/fix/un-guardado-sin-respuesta-no-detiene-la-cola","head":"143dcf793ee06e84d92adc5825eea3619cb3c412","baseRef":"refs/heads/master","baseCommit":"143dcf793ee06e84d92adc5825eea3619cb3c412","sourceTree":"3a9302c53eeb6458d1de09810abb40ab817d171a","landing":"local-merge","absentOptional":[]} -->

## Findings

### un-guardado-sin-respuesta-no-detiene-la-cola/F-19 [P3] closed - A save that never answers holds the whole queue

**File:** src/components/fitness/useSessionAutosave.ts:19
**Found:** 2026-12-17 by /audit (scope: current; lens: performance)
**Why it matters:** The autosave `fetch` has no time limit, and saves run one at a
time. On a very weak signal, or when the phone suspends a request, one hung save
keeps the next ones, the retry on return and "Terminar" waiting until the browser
gives up. Nothing is lost, since the values stay queued. Regular saves already
worked this way; after F-08, saves started on exit wait as well. Not reproduced
on a phone.
**Suggested fix:** If it shows up at the gym, pass
`signal: AbortSignal.timeout(...)` to that `fetch`, so a hung save fails and is
retried. Do not add it before that.
**Resolution:** Reproduced 2026-12-23 with the real queue and a local server that never answers the first request; not on a
phone. Fixed 2026-12-23, by the user's choice before it showed up at the gym: every save of the queue, exit copies
included, fails after 20 s, longer than the server's transaction can last (2 s to start plus 15 s). The values stay
queued and go out with the next edit, on return or with "Terminar". An answer cut halfway now shows the "Sin conexión"
notice too. `structural` changes, the checklist and the finish and discard requests still have no limit.
Closed 2026-12-23 by /audit: 1,500 random runs of the queue against a simulated server that answers, fails, stays silent
or stores up to 17 s late ended with the newest values and no stuck queue. With a 5 s limit, 68 of 600 runs ended with an
old value, so the 20 s are needed. What the queue does after the failure is F-28.

### un-guardado-sin-respuesta-no-detiene-la-cola/F-28 [P2] closed - A retry asked during a hung save is lost when that save fails

**File:** src/lib/fitness/autosave.ts:173
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** While a save runs, `flush()` returns that same save. If the app comes back, or an edit's 600 ms end,
during a save that then fails, that attempt ends with it and nothing is sent again. This is the main case of F-19: the
phone suspends a request, the user returns, and at 20 s the notice "Los cambios se guardarán al reintentar" stays with no
retry. The active spec says the values go out on return. Reproduced with the real queue: two minutes later there was
still one request and status `error`, after a return and after an edit. The values stay queued, and go out with the next
edit, when the app is hidden or with "Terminar". It already happened with any failed save; the limit only makes it end.
**Suggested fix:** In `retry` and in the timer of `queue`, note whether a save was already running and, if it fails, call
`flush()` once more. Add a test for each.
**Resolution:** Fixed 2026-12-23 as suggested: an attempt asked during a save that fails is made once more, and not a third
time. Tests for the return, the edit and the second failure.
Closed 2026-12-23 by /audit: both cases now send the values and end saved, and the tests fail if either retry is undone.
One narrow case stays: an edit followed within 600 ms by "Terminar", or by adding, replacing or removing an exercise,
during a hung save. That action fails with its notice, and the values go out with the next edit, on return or on exit.
