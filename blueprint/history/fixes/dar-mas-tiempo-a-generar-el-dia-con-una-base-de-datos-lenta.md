# Fix: Dar más tiempo a generar el día con una base de datos lenta

**Type:** Fix
**Status:** verified
**Branch:** fix/dar-mas-tiempo-a-generar-el-dia-con-una-base-de-datos-lenta
**Fixes:** F-14, F-15

## El problema

Al generar un día que ya tiene bloques vacíos, `generateDay` (`src/lib/daily-plan.ts`) los rellena con
la plantilla uno por uno: un `UPDATE` por bloque, dentro de una transacción. Esa transacción tiene el
límite por defecto de Prisma, 5 segundos. Si se pasa, se deshace todo y sale «Error al generar el día».

Los entrenos (`src/lib/fitness/sessions.ts`) y el foco (`src/lib/focus/service.ts`) ya lo suben a 15
segundos, porque la base de datos es remota. Aquí falta.

**Reproducido** el 2026-12-24 con la función real, una base de datos temporal y una espera añadida a
cada consulta. El día va de 06:30 a 23:30, con sus 35 bloques vacíos:

| Espera por consulta | Resultado |
|---|---|
| 0, 50 y 100 ms | los 35 bloques rellenos (4,8 s con 100 ms) |
| 150, 200 y 300 ms | falla a los 5 s y no queda ninguno relleno |

Cuándo pasa: generas el día con una plantilla vacía o casi vacía y luego lo regeneras con otra. Un día
nuevo no lo sufre, porque sus bloques se crean con una sola consulta. No se pierde nada de lo que
escribiste: el día queda como estaba.

**F-15** (encontrado en la revisión): `generateDay` mira qué bloques están vacíos una sola vez, al empezar,
y los rellena solo por su id. Lo que se guarde mientras tanto en uno que aún no ha rellenado, desde esa
pantalla, otra pestaña o el celular, queda reemplazado por la plantilla sin avisar. Ya pasaba antes, pero
con una base de datos lenta el margen ahora llega a 15 segundos.

## El arreglo

- La transacción de `generateDay` usa el mismo límite de 15 segundos, con la misma constante local y el
  mismo comentario que `sessions.ts` y `focus/service.ts`.
- **F-15:** cada bloque se rellena solo si sigue vacío en ese momento: sin actividad, sin etiqueta y sin
  marcar, la misma regla de `planDefaultContent`. No añade consultas.

**Suposición, corrígela si no es así:** basta con subir el límite. Rellenar todo con una sola consulta
sería más rápido, pero pide SQL escrito a mano para un caso raro que con una conexión normal tarda
menos de 5 segundos.

**No debe romper:** qué bloques se rellenan, se conservan o se borran, la confirmación antes de borrar
contenido, ni el reintento cuando dos peticiones crean el mismo día a la vez.

**Fuera de alcance:**

- Un bloque vacío que queda fuera del nuevo rango y se edita justo entre la lectura y el borrado, que son
  consultas casi seguidas.
- La transacción de `src/lib/presets.ts`: hace como mucho tres consultas, lejos del límite.
- Lo que espera cada cliente. Si la respuesta tarda demasiado, la app Android puede dejar de esperar
  antes que el servidor; el día queda generado y se ve al recargar.

## Pasos

1. [x] Subir a 15 segundos el límite de la transacción de `generateDay`.
   **Hecho cuando,** con la función real sobre una base de datos temporal y 35 bloques vacíos:
   - con 150, 200 y 300 ms por consulta, los 35 quedan rellenos. Con el código actual quedan 0;
   - sin espera, un bloque con texto, uno marcado y uno con etiqueta siguen igual al regenerar, y
     reducir el rango sigue pidiendo confirmación si hay contenido fuera.

   La prueba queda fuera del repositorio: un test aquí solo repetiría el valor de la opción.
2. [x] Rellenar cada bloque solo si sigue vacío (F-15).
   **Hecho cuando,** con la función real sobre una base de datos temporal:
   - un texto, una marca y una etiqueta guardados a mitad de la generación en tres bloques aún sin
     rellenar se conservan, y el resto se rellena. Con el código del paso 1 la plantilla los cambia;
   - siguen pasando todas las comprobaciones del paso 1;
   - pasan `npm test`, `npm run lint` y `npm run build`.

## Verificar

- `npm test`, `npm run lint` y `npm run build` en verde.
- A mano no se nota con una conexión normal: generar el día funciona igual que antes.
- Después, `/audit current` para cerrar F-15.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4091,"specSha256":"c36cfad8e97565dbfe33f11727c0e6eb2869c71b53d10df822dce63f44e101be","branch":"refs/heads/fix/dar-mas-tiempo-a-generar-el-dia-con-una-base-de-datos-lenta","head":"0aa949064bf1cb3ec8fc411bb9c32f38182e8354","baseRef":"refs/heads/master","baseCommit":"0aa949064bf1cb3ec8fc411bb9c32f38182e8354","sourceTree":"879f15d30c0207229dcf6d65e365bd7449856434","landing":"local-merge","absentOptional":[]} -->

## Findings

### dar-mas-tiempo-a-generar-el-dia-con-una-base-de-datos-lenta/F-14 [P3] closed - Generating a day can run many sequential updates under the default transaction limit

**File:** src/lib/daily-plan.ts:73
**Found:** 2026-12-17 by /audit (scope: full; lens: performance)
**Why it matters:** The fill loop sends one UPDATE per empty block inside an
interactive transaction that keeps Prisma's default 5 s timeout. `sessions.ts`
and `focus/service.ts` raise it to 15 s because the database is remote. A day
with many empty blocks on a slow connection could time out and roll back. The
timeout was not reproduced.
**Suggested fix:** Pass the same 15 s transaction options here.
**Resolution:** Reproduced on 2026-12-24 with the real function, a throwaway database and a delay added to each query: 35 empty
blocks failed at 5 s (P2028) from 150 ms per query and none was filled. The transaction now has the same 15 s limit, and all 35 are
filled at 150, 200 and 300 ms (14.0 s in total). Re-reviewed 2026-12-24 by /audit (scope: current; all lenses): the limit
matches `sessions.ts` and `focus/service.ts`, content, confirmation, closed days and the concurrent first generate behave as before.
The race found in the same loop was already there and is F-15.

### dar-mas-tiempo-a-generar-el-dia-con-una-base-de-datos-lenta/F-15 [P3] closed - Generating a day can overwrite text saved in an empty block while it runs

**File:** src/lib/daily-plan.ts:76
**Found:** 2026-12-24 by /audit (scope: current; lens: performance)
**Why it matters:** `generateDay` reads which blocks are empty once, at the start, and then fills them one by one by id only. An
activity, tag or check saved in one of them meanwhile, from the same screen, another tab or the phone, is not looked at again: the
template replaces its activity and tag without warning. It was like this before F-14, but a generation that used to fail at 5 s can now
run up to 15 s, so on a slow database the window is longer. On a normal one it is well under a second. Reproduced with the real function
on a throwaway database: text written to the 23:30 block halfway ended as the template text.
**Suggested fix:** Fill only if the block is still empty: `tx.block.updateMany({ where: { id, activity: "", tag: null, completed: false },
data: { activity, tag } })`. Same number of queries; the same test keeps the text with it.
**Resolution:** Each block is filled only if it is still empty when its update runs, with the same rule as `planDefaultContent`. With the
real function on a throwaway database, a text, a check and a tag saved halfway are kept and the other 32 blocks are filled; before, the
template changed all three. Re-reviewed 2026-12-26 by /audit (scope: current; all lenses): the same three edits, made halfway through on a
throwaway database, are kept with this code and lost with the code at `HEAD`. Blocks with content, the confirmation, closed days and the
15 s limit still behave as specified. No new defect found in the repair.
