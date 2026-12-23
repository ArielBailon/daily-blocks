# Fix: Probar la marca de retorno hasta el motor

**Type:** Fix
**Status:** verified
**Branch:** fix/probar-la-marca-de-retorno-hasta-el-motor
**Fixes:** F-22

## El problema

Las sesiones de retorno se hacen con menos peso a propósito. Cada una lleva una
marca, y el motor de progresión la usa para dos cosas: calcular el retorno sobre
el peso de antes de la pausa y no avisar «Estancado» antes de tiempo.

Hoy funciona, pero la marca pasa por cuatro sitios antes de llegar al motor y
ningún test los cubre. Si se borra en uno, todos los tests siguen pasando:

| Sitio | Qué fallaría |
|---|---|
| `sessions.ts:184` | la sugerencia de la sesión en curso |
| `session-summary.ts:111` | los próximos objetivos del resumen |
| `routine-status.ts:77` | el estado de la rutina y el aviso de descarga |
| `progression.ts:230` (`progressionInputs`) | los tres anteriores |

Los tests actuales del motor escriben el historial a mano, ya con la marca puesta.

## Requirements

De `blueprint/context/decisions.md`:

- [33] Modo retorno: las tres sesiones (85 %, 90 % y 100 %) se calculan sobre el peso de antes de la pausa, no sobre la última sesión: «sí» (2026-12-17, al añadir F-09 a la rama de F-08).
- [32, 33, 34] F-21, «Estancado» tras un retorno: «Pausar tras retorno»: no marcar «Estancado» mientras alguna de las últimas 5 sesiones del ejercicio sea de retorno; el aviso vuelve tras 5 sesiones normales (2026-12-17).

## El arreglo

Solo tests; el código de la app no cambia.

- **`progression.test.ts`:** un caso más en `progressionInputs`, con una sesión
  marcada y otra sin marcar.
- **`return-mark.test.ts` (nuevo, en `src/lib/fitness/`):** llama a las tres
  funciones reales (`loadSessionDto`, `loadSessionSummary` y `loadRoutineStatus`)
  con una base de datos simulada, como ya hace `sessions.test.ts`, y comprueba la
  sugerencia que sale.

**Suposición:** F-22 pide solo el caso de `progressionInputs`, pero ese test no
vería la marca perdida en los otros tres sitios. Por eso los cubro todos.

**Límite:** la base simulada no comprueba las consultas. Si una dejara de pedir
`returnSession`, lo detecta TypeScript en `npm run build`.

## Pasos

1. [x] Añadir los tests de la marca de retorno.
   **Hecho cuando:**
   - `progressionInputs` conserva la marca en la sesión que la tiene y no la añade
     a la otra.
   - En la sesión en curso, con 40 kg antes de la pausa y 30 kg en el primer
     retorno, el segundo retorno sugiere 35 kg (90 % de 40 kg, no de 30 kg).
   - En el resumen y en el estado de la rutina, 5 sesiones sin mejora no dan
     «Estancado» si una es de retorno, y sí lo dan si las 5 son normales.
   - Al quitar la marca en cada uno de los cuatro sitios, uno por uno, falla al
     menos un test; después el código queda como estaba.
   - Pasan `npm test`, `npm run lint` y `npm run build`.

## Verificar

- No hay nada que probar a mano: la app se comporta igual.
- `git diff` no muestra cambios en `src` fuera de los dos archivos de test.
- Tras `/audit current`, F-22 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3055,"specSha256":"7138924fd6ca4339a0dc3a2cb41044721250d75bb1d6845f32b83904759d92ec","branch":"refs/heads/fix/probar-la-marca-de-retorno-hasta-el-motor","head":"fade4a46ea03607d844d1eb2a55abe1fa77533b3","baseRef":"refs/heads/master","baseCommit":"fade4a46ea03607d844d1eb2a55abe1fa77533b3","sourceTree":"ebae577cd33e4502aeed2893de008fa52002d675","landing":"local-merge","absentOptional":[]} -->

## Findings

### probar-la-marca-de-retorno-hasta-el-motor/F-22 [P3] closed - No test notices if the return mark is lost on its way to the engine

**File:** src/lib/fitness/progression.ts:229
**Found:** 2026-12-17 by /audit (scope: current; lens: tests)
**Why it matters:** `progressionInputs` passes the `returning` mark from the
stored sessions to the engine. Removing that line leaves every test passing and
brings back the return half of F-09, because the new tests build the engine's
history by hand.
**Suggested fix:** Add one case to the `progressionInputs` tests with a
`returning` session.
**Resolution:** Note 2026-12-17 (F-21): `routine-status.ts` and `session-summary.ts` now also
carry the mark from the database, with no test either.
Fixed 2026-12-23: tests follow the mark from the stored rows to the suggestion in the open session, the summary and the
routine status, plus one `progressionInputs` case. Removing it at any of the four places fails a test.
Closed 2026-12-23 by /audit: the new tests call the three real loaders and check the final suggestion, and losing the
mark while reading fails them. Saving the mark is a separate gap (F-27). The repair adds no new defect.
