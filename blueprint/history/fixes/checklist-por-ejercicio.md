# Fix: Checklist por ejercicio

**Type:** Fix
**Status:** verified
**Branch:** fix/checklist-por-ejercicio

## The problem

La 47a dejó la checklist del gym con ítems agrupados: en Entrada, un ítem por
día que junta 3 o 4 ejercicios ("Hombro: tijeras + rotación interna + …"), y
en Salida, 3 grupos musculares sin ejercicio concreto ("Pectoral", "Tríceps y
antebrazos"). El usuario quiere marcar cada ejercicio por separado, con su
dosis. Solo "Muñecas + codos + antebrazos" sigue siendo un único checkbox.
El contenido vive en `src/lib/fitness/gym-checklist.ts`.

## Requirements

Copiadas de `decisions.md`:

- [47] Un checkbox por ejercicio en ENTRADA: «en calentamiento por ejemplo está bien lo de muñecas codos y antebrazos, pero necesito que para cosas especificas del día de rutina, coloques por ejemplo dia de pecho tijeras con sus respectivas series y reps... lo mismo rotacion interna y externa, cada una en su propio checkbox, lo que va junto siempre es el calentamiento de muñecas codos y antebrazos que lo hago no sin importar el día.» Los ejercicios y dosis del día salen de la línea de contenido inicial de ENTRADA (2026-12-18).
- [47] Contenido inicial de ENTRADA: «Todos los días, ítem "Muñecas + codos + antebrazos": rotación de muñeca 10 por lado y dirección, flexión y extensión suave de codo sin carga 10 reps, estiramiento de flexores y extensores de antebrazo 20 s cada uno.» «Push y Upper, ítem "Hombro: tijeras + rotación interna + rotación externa a 90°": tijeras de brazos 2x10, rotación interna 2x12, rotación externa a 90° en abducción 2x12.» «Pull, ítem "Dorsal: estiramiento + retracción escapular + colgarse": estiramiento de dorsal colgado o apoyado en polea 2x20 s, retracción escapular en polea 2x12, colgarse de la barra 2x15 s.» «Legs A, ítem "Cadera y cuádriceps: balanceos + sentadilla al aire + puente": balanceo de piernas 10 por pierna, sentadilla al aire 2x10, puente de glúteo 2x10.» «Legs B, ítem "Bisagra: balanceos + buenos días + barra vacía + puente": balanceo de piernas 10 por pierna, buenos días con peso corporal 2x10, bisagra de cadera con barra vacía 2x8, puente de glúteo 2x10.»
- [47] Un checkbox por ejercicio en SALIDA: «aqui en esta seccion tambien necesito un checkbox por cada ejercico que se supone haremos, lo de estiracion de pecho en puerta con sus series y reps y o segundos en caso de que aplique» y «quita antebrazos de la salida, 1×30 s por lado» (2026-12-18). Ejercicios aprobados: Push: Pectoral en marco de puerta; Deltoide posterior cruzado; Tríceps tras nuca suave (sin forzar el codo). Pull: Dorsal colgado o en rack; Bíceps en pared; Trapecio superior (oreja al hombro). Legs A: Cuádriceps de pie; Flexor de cadera semiarrodillado; Aductores en mariposa; Gemelo en pared. Upper: Pectoral en marco de puerta; Deltoide posterior cruzado; Dorsal en rack; Tríceps tras nuca suave. Legs B: Isquios supino con banda; Glúteo en figura 4; Abductores de pie cruzado; Gemelo/sóleo en pared, rodilla flexionada; Lumbar: rodillas al pecho.
- [47] Compatibilidad con Android: `warmup`/`cooldown` y `warmupChecked`/`cooldownChecked` de `SessionDto` y `PATCH` se siguen sirviendo, calculados desde los ids, para no romper la app actual mientras migra a los endpoints nuevos: «sí».

## The fix

Solo cambia el contenido del archivo; la forma `{ id, title, description }`,
las funciones y la persistencia por id quedan igual. No hay migración.

- Título = nombre del ejercicio; descripción = dosis, con `×` y punto final
  ("2×10.", "10 por pierna.", "1×30 s por lado.").
- "Muñecas + codos + antebrazos" queda igual (mismo id, título y descripción).
- Los ids de los ítems que siguen siendo lo mismo se conservan para no perder
  marcas: `munecas-codos-antebrazos`, `pectoral`, `hombro-posterior`,
  `dorsal`, `trapecio-superior`, `aductores`, `isquios`. El resto son nuevos;
  las marcas guardadas con ids que desaparecen (`hombro`, `cadera-cuadriceps`,
  `bisagra`, `triceps-antebrazos`, …) dejan de contar, como ya prevé el
  comentario del archivo.

| Tipo | Entrada | Salida |
|---|---|---|
| push / upper | Muñecas · Tijeras de brazos 2×10 · Rotación interna 2×12 · Rotación externa a 90° en abducción 2×12 | ver Requirements (1×30 s por lado) |
| pull | Muñecas · Estiramiento de dorsal colgado o en polea 2×20 s · Retracción escapular en polea 2×12 · Colgarse de la barra 2×15 s | ídem |
| legsA | Muñecas · Balanceo de piernas 10 por pierna · Sentadilla al aire 2×10 · Puente de glúteo 2×10 | ídem |
| legsB | Muñecas · Balanceo de piernas 10 por pierna · Buenos días con peso corporal 2×10 · Bisagra con barra vacía 2×8 · Puente de glúteo 2×10 | ídem |

No debe romper: `checklistFor`, `checkedIndices`, `idsAt`, el DTO de sesión,
`PATCH` por índices ni `GET /api/v1/fitness/routine`.

## Build steps

- [x] **1. Contenido por ejercicio.**
      - Reescribir `GYM_CHECKLIST` en `src/lib/fitness/gym-checklist.ts` con
        la tabla de arriba y la Salida de Requirements.
      - Actualizar `src/lib/fitness/gym-checklist.test.ts` (conteos, títulos y
        ids) y `src/lib/fitness/sessions.test.ts` (ids esperados del caso 47).
      - Actualizar el ejemplo de `warmup`/`cooldown` en `docs/mobile-api.md`.

      *Done when:* `npx vitest run src/lib/fitness` pasa y comprueba:
      - Entrada: el primero es "Muñecas + codos + antebrazos" en los 5 tipos;
        push y upper tienen "Tijeras de brazos", "Rotación interna", "Rotación
        externa a 90° en abducción" con "2×10.", "2×12.", "2×12."; pull,
        legsA y legsB tienen sus 3 o 4 ejercicios con las dosis de la tabla.
      - Salida: los títulos exactos de Requirements por tipo, cada uno con
        descripción "1×30 s por lado."; ningún título de Salida contiene
        "antebrazo".
      - Ids kebab-case y únicos por lista; los ids conservados existen.

## Verify

`npm test`, `npm run lint` y `npm run build`. A mano: abrir Workout en una
sesión de Push y ver un checkbox por ejercicio en calentamiento y en salida.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":6106,"specSha256":"72b1226a33ee3a1c516349e258dedc85787241b31d9c9c552ffdb9f06c45d25f","branch":"refs/heads/fix/checklist-por-ejercicio","head":"afc3f8ac39f5cdbdfc614765fc3ee11d616dbaf6","baseRef":"refs/heads/master","baseCommit":"afc3f8ac39f5cdbdfc614765fc3ee11d616dbaf6","sourceTree":"11bc7eb4e3fd9a42b4648471a281bb39e91a257c","landing":"local-merge","absentOptional":[]} -->
