# Fix: Abrir un entreno y su resumen sin la espera extra

**Type:** Fix
**Status:** verified
**Branch:** fix/abrir-un-entreno-y-su-resumen-sin-la-espera-extra
**Fixes:** F-20

## El problema

Al abrir un entreno o su resumen, la app consulta primero las semanas de descarga
y no hace nada más hasta tener la respuesta. Las necesita para dejar esas sesiones
fuera del historial, pero el resto de las lecturas no depende de ellas.

| Sitio | Qué espera sin necesidad |
|---|---|
| `src/lib/fitness/sessions.ts:244` (`toDto`) | las otras seis lecturas del entreno |
| `src/lib/fitness/session-summary.ts:85` | la lectura del historial |

Medido el 2026-12-23 desde esta PC contra la base de datos real, solo con lecturas:
un entreno de 9 ejercicios, 7 rondas, mediana. El arreglo se simuló en memoria.

| Pantalla | Hoy | Con el arreglo |
|---|---|---|
| Entreno | 1044 ms | 935 ms |
| Resumen | 1054 ms | 948 ms |

El resultado fue idéntico en las dos. Desde el servidor de producción el ahorro
debería ser menor; no está medido.

## El arreglo

- **`toDto`:** la consulta de las semanas empieza junto con las demás. Solo
  `loadHistory` espera su respuesta, porque la usa para filtrar.
- **`loadSessionSummary`:** las semanas y el historial se piden a la vez. Aquí el
  filtro se hace después, en memoria.

No cambia: las sugerencias, los datos de la respuesta, las consultas en sí ni la
app Android. Las sesiones de una semana de descarga siguen fuera del historial.

**Suposiciones:**

- No creo una función compartida para esa consulta, aunque F-20 la menciona como
  opción: obligaría a tocar otros tres archivos que no tienen esta espera.
- Las demás esperas en serie del resumen se quedan como están; F-20 no las incluye.

**Fuera de alcance:** leer el historial del entreno en una sola consulta para todos
los ejercicios bajó la apertura a 736 ms. No entra aquí porque leería todo el
historial de esos ejercicios, que crece con el tiempo. Eso corresponde a F-15.

## Pasos

1. [x] Pedir las semanas de descarga en paralelo.
   **Hecho cuando:**
   - Un test comprueba que, con la consulta de las semanas aún sin responder, ya
     han empezado las otras lecturas del entreno y la del historial del resumen.
     Falla con el código actual y pasa con el arreglo.
   - Un test comprueba que las sesiones de una semana de descarga siguen fuera: en
     el entreno, la consulta del historial excluye de lunes a domingo; en el
     resumen, no cuentan para el próximo objetivo.
   - Al repetir la medición, las dos pantallas tardan menos que el código actual,
     con el mismo resultado.
   - Pasan `npm test`, `npm run lint` y `npm run build`.

## Verificar

- Con la app corriendo, abrir el entreno en curso y el resumen de uno terminado: los
  pesos y las sugerencias son los mismos que antes.
- Tras `/audit current`, F-20 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":2868,"specSha256":"7f3d15077756bef0704876172a4dbf8a231608b9765f456ba8d9854b0d912ac5","branch":"refs/heads/fix/abrir-un-entreno-y-su-resumen-sin-la-espera-extra","head":"1740ca8d31ae7c0a55beab2bace4dd42452a0391","baseRef":"refs/heads/master","baseCommit":"1740ca8d31ae7c0a55beab2bace4dd42452a0391","sourceTree":"e3917232d9dc8ea1421091c1ae0c67220574a473","landing":"local-merge","absentOptional":[]} -->

## Findings

### abrir-un-entreno-y-su-resumen-sin-la-espera-extra/F-20 [P3] closed - Opening a workout or a summary waits for one more query in series

**File:** src/lib/fitness/sessions.ts:242
**Found:** 2026-12-17 by /audit (scope: current; lens: performance)
**Why it matters:** The F-09 repair loads the deload weeks before the parallel
reads of `toDto`, where the old lookup ran in parallel, and adds the same wait to
`session-summary.ts`. Measured from this PC against the real database: about
100 ms of the 1,060 ms that opening a workout takes. From the deployed server it
should be less, but that was not measured. The query and its mapping are also
repeated in `routine-status.ts`, `deload-state.ts` and `api-v1.ts`.
**Suggested fix:** Start the query together with the others and chain only the
history reads on it. Share one loader if those lines are touched anyway.
**Resolution:** Fixed 2026-12-23: the deload weeks are read together with the rest, and only the history of the open
session waits for them. Median from this PC, 7 rounds: open session 1,041 to 927 ms, summary 1,041 to 953 ms, with the
same result in 5 stored sessions. The query stays repeated in the other files, which do not have this wait.
Closed 2026-12-23 by /audit: nothing else waits for the weeks, deload sessions stay out of the history, and a failure in
any of these reads still rejects the load once, with no unhandled error. The repair adds no new defect.
