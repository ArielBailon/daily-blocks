# Feature: Contenido y guardado

**From build-plan:** feature 47a
**Build attempt:** 1
**Status:** verified
**Branch:** feature/contenido-y-guardado

## Goal

Mover el contenido de calentamiento y salida de la base de datos a un archivo
del repo, con ítems de id estable, título y descripción para los 5 tipos de
sesión, y guardar las marcas de cada sesión por id en vez de por posición. La
web y la app Android siguen funcionando con los campos actuales de la API. Es
la base de 47b (API), 47c (Workout) y 47d (Historial).

## Requirements

Decisiones registradas que aplican (copiadas de `decisions.md`):

- [47] Checklist de entrada y salida, contexto: «tengo 5 sesiones (Lunes Push, Martes Pull, Miércoles Legs A, Viernes Upper, Sábado Legs B). Cada sesión sigue este orden: calentamiento de entrada, series de aproximación (ya viven en el logger, no se tocan), entrenamiento de fuerza, caminata inclinada de 20 min, estiramiento de salida. Quiero una prueba de 1 semana, así que el contenido debe ser fácil de editar.» (2026-12-17).
- [47] «No dupliques modelos.»
- [47] «Contenido como datos, no hardcodeado en componentes: una definición por tipo de sesión con dos listas (entrada y salida). Cada ítem tiene id estable, título corto y una descripción con los ejercicios que lo componen. Usa un seed o archivo de configuración para poder editarlo sin migrar.»
- [47] «Persistencia: por cada sesión realizada, guarda qué ítems de entrada y salida quedaron marcados, con fecha y tipo de sesión. Migración de Prisma incluida.»
- [47] Contenido inicial de ENTRADA: «Todos los días, ítem "Muñecas + codos + antebrazos": rotación de muñeca 10 por lado y dirección, flexión y extensión suave de codo sin carga 10 reps, estiramiento de flexores y extensores de antebrazo 20 s cada uno.» «Push y Upper, ítem "Hombro: tijeras + rotación interna + rotación externa a 90°": tijeras de brazos 2x10, rotación interna 2x12, rotación externa a 90° en abducción 2x12.» «Pull, ítem "Dorsal: estiramiento + retracción escapular + colgarse": estiramiento de dorsal colgado o apoyado en polea 2x20 s, retracción escapular en polea 2x12, colgarse de la barra 2x15 s.» «Legs A, ítem "Cadera y cuádriceps: balanceos + sentadilla al aire + puente": balanceo de piernas 10 por pierna, sentadilla al aire 2x10, puente de glúteo 2x10.» «Legs B, ítem "Bisagra: balanceos + buenos días + barra vacía + puente": balanceo de piernas 10 por pierna, buenos días con peso corporal 2x10, bisagra de cadera con barra vacía 2x8, puente de glúteo 2x10.»
- [47] Contenido inicial de SALIDA: «SALIDA (3 ítems por sesión, estáticos de 30 s por lado)» «Push: Pectoral; Hombro posterior; Tríceps y antebrazos (tríceps suave, brazo arriba, sin forzar el codo).» «Pull: Dorsal; Bíceps y antebrazos; Trapecio superior.» «Legs A: Cuádriceps y flexor de cadera; Aductores; Pantorrilla.» «Upper: Pectoral y hombro posterior; Dorsal; Tríceps y antebrazos.» «Legs B: Isquios; Glúteo y abductores; Pantorrilla y lumbar.»
- [47] Contenido en un archivo del repo, no en la base de datos: se edita el archivo y se hace push; sale la tabla `RoutineDayMobility`: «sí» (2026-12-17).
- [47] Compatibilidad con Android: `warmup`/`cooldown` y `warmupChecked`/`cooldownChecked` de `SessionDto` y `PATCH` se siguen sirviendo, calculados desde los ids, para no romper la app actual mientras migra a los endpoints nuevos: «sí».
- [47] Las marcas antiguas (índices sobre textos que desaparecen) se descartan; el historial solo muestra Entrada/Salida desde el inicio de la prueba, con una fecha `desde` en el archivo de contenido: «sí».
- [47] La checklist solo se marca en sesiones en curso, igual que el resto del autoguardado: «sí».
- [47] Las listas de la prueba reemplazan las actuales: salen "5 min bici/elíptica", las aproximaciones y la respiración 90/90 del final: «sí».

## In scope

- Archivo de contenido `src/lib/fitness/gym-checklist.ts`: por cada tipo de
  sesión (`push`, `pull`, `legsA`, `upper`, `legsB`), listas `entrada` y
  `salida` de ítems `{ id, title, description }` con el contenido de la
  prueba, y funciones puras para leerlo y traducir índices a ids y al revés.
- Dos columnas nuevas en `WorkoutSession` con los ids marcados:
  `entryChecked` y `exitChecked` (`String[]`, default vacío). La fecha y el
  tipo de sesión ya están en la sesión (`date` y `routineDay.key`).
- `SessionDto` y `PATCH /api/fitness/sessions/[id]` mantienen `warmup`,
  `cooldown`, `warmupChecked` y `cooldownChecked` con el mismo tipo,
  calculados desde el archivo y los ids.
- `GET /api/v1/fitness/routine` (`loadRoutine`) mantiene `warmup` y
  `cooldown` por día, ahora desde el archivo.
- Sale el contenido viejo: `RoutineDayMobility`, `MobilityType`,
  `RoutineDay.mobility`, `warmupChecked`/`cooldownChecked` (columnas `Int[]`),
  `warmup`/`cooldown`/`DRILL_9090` de `seed-data.ts` y su escritura en
  `prisma/seed.ts`.
- Notas en `docs/mobile-api.md` y `docs/fitness-api.md` sobre qué significan
  ahora esos campos.

## Out of scope

- Endpoints `GET`/`PUT /api/fitness/sessions/[id]/checklist` y su contrato
  completo (47b).
- Cambios visuales en Workout: renombrar a "Entrada"/"Salida", descripción
  secundaria, mover "Salida" después de la caminata (47c). Hasta entonces
  Workout muestra solo los títulos en los bloques actuales.
- Historial, indicador semanal y la fecha `desde` (47d).
- `docs/rutina.json`: es una copia exportada de la rutina que ningún código
  lee; se deja como está.
- Cambiar el autoguardado web (`autosave.ts`, `ActiveWorkout.tsx`): sigue
  enviando índices.

## Build loop

`workflow.stepReview` es `feature`: los pasos se encadenan sin parar y al
final hay un único paquete de revisión. `workflow.checkpointCommits` está
`disabled`: no hay commits por paso. `/complete` hace el commit final. Los dos
pasos de migración paran a pedir permiso antes de tocar la base de datos real.

## Build steps

- [x] **1. Archivo de contenido.**
      - Crear `src/lib/fitness/gym-checklist.ts` con:
        - `type ChecklistItem = { id: string; title: string; description: string }`.
        - `GYM_CHECKLIST: Record<RoutineDayKey, { entrada: ChecklistItem[]; salida: ChecklistItem[] }>`,
          donde `RoutineDayKey` es `(typeof ROUTINE_DAY_KEYS)[number]` de
          `src/lib/validation/fitness.ts`. Un comentario arriba explica cómo
          editarlo: cambiar título o descripción es libre; cambiar un `id`
          hace que las marcas guardadas con el id viejo dejen de contar.
        - `checklistFor(key: string | null)`: las dos listas del tipo, o dos
          listas vacías si `key` es `null` o no existe.
        - `checkedIndices(items, ids)`: posiciones (ascendentes) de los ítems
          cuyo id está en `ids`; los ids que no están en `items` se ignoran.
        - `idsAt(items, indices)`: ids de esas posiciones en el orden de
          `items`, sin repetidos; las posiciones fuera de la lista se ignoran.
      - Contenido (ids en minúsculas ASCII con guiones; títulos y
        descripciones de la decisión, ver Notes):

        | Tipo | Entrada (ids) | Salida (ids) |
        |---|---|---|
        | push | `munecas-codos-antebrazos`, `hombro` | `pectoral`, `hombro-posterior`, `triceps-antebrazos` |
        | pull | `munecas-codos-antebrazos`, `dorsal` | `dorsal`, `biceps-antebrazos`, `trapecio-superior` |
        | legsA | `munecas-codos-antebrazos`, `cadera-cuadriceps` | `cuadriceps-flexor-cadera`, `aductores`, `pantorrilla` |
        | upper | `munecas-codos-antebrazos`, `hombro` | `pectoral-hombro-posterior`, `dorsal`, `triceps-antebrazos` |
        | legsB | `munecas-codos-antebrazos`, `bisagra` | `isquios`, `gluteo-abductores`, `pantorrilla-lumbar` |

        Los ítems repetidos ("Muñecas + codos + antebrazos", "Hombro: …")
        se definen una vez como constante y se reutilizan.
      - Tests en `src/lib/fitness/gym-checklist.test.ts`.

      *Done when:* `npx vitest run src/lib/fitness/gym-checklist.test.ts`
      pasa y comprueba:
      - Los 5 tipos existen; cada uno tiene 2 ítems de entrada y 3 de salida;
        el primero de entrada es "Muñecas + codos + antebrazos".
      - Ids con forma `^[a-z0-9]+(-[a-z0-9]+)*$`, únicos dentro de cada
        lista; títulos y descripciones no vacíos.
      - Los títulos literales: "Muñecas + codos + antebrazos", "Hombro:
        tijeras + rotación interna + rotación externa a 90°", "Dorsal:
        estiramiento + retracción escapular + colgarse", "Cadera y
        cuádriceps: balanceos + sentadilla al aire + puente", "Bisagra:
        balanceos + buenos días + barra vacía + puente", y los de salida de
        cada tipo ("Pectoral", "Hombro posterior", "Tríceps y antebrazos",
        "Dorsal", "Bíceps y antebrazos", "Trapecio superior", "Cuádriceps y
        flexor de cadera", "Aductores", "Pantorrilla", "Pectoral y hombro
        posterior", "Isquios", "Glúteo y abductores", "Pantorrilla y
        lumbar").
      - `checklistFor(null)` y `checklistFor("otro")` dan listas vacías.
      - `checkedIndices` ignora ids desconocidos y devuelve posiciones
        ascendentes; `idsAt` ignora posiciones fuera de rango y repetidas.

- [x] **2. Migración aditiva (con permiso).**
      - En `prisma/schema.prisma`, `WorkoutSession` suma
        `entryChecked String[] @default([])` y
        `exitChecked String[] @default([])`, con un comentario (47: ids de
        `gym-checklist.ts`). No se borra nada todavía.
      - `npx prisma validate --config prisma7.config.ts` pasa.
      - Crear el archivo sin aplicarlo:
        `npx prisma migrate dev --config prisma7.config.ts --create-only --name gym_checklist`.
        Si pide reset de la base de datos, parar y avisar.
      - Mostrar el SQL. Debe contener solo dos `ADD COLUMN` en
        `"WorkoutSession"`, sin `DROP` ni `ALTER COLUMN`.
      - **Esperar un sí explícito**, porque `.env` apunta a la base de datos
        real. Después: `npx prisma migrate deploy --config prisma7.config.ts`
        y `npx prisma generate --config prisma7.config.ts`.
      - La migración es aditiva: el código desplegado en master sigue
        funcionando.

      *Done when:* existe
      `prisma/migrations/<timestamp>_gym_checklist/migration.sql` igual al SQL
      aprobado, y `npx prisma migrate status --config prisma7.config.ts` dice
      que la base de datos está al día.

- [x] **3. Leer y guardar por id.**
      - `src/lib/fitness/sessions.ts`:
        - `sessionInclude.routineDay` deja de incluir `mobility` (solo hace
          falta `key`).
        - El DTO calcula, con `checklistFor(row.routineDay?.key ?? null)`:
          `warmup` y `cooldown` = títulos de `entrada` y `salida`;
          `warmupChecked` = `checkedIndices(entrada, row.entryChecked)`;
          `cooldownChecked` = `checkedIndices(salida, row.exitChecked)`.
        - `updateDraft` lee también `routineDay: { select: { key: true } }`
          en la lectura de estado que ya hace. Si llega `warmupChecked`,
          guarda `entryChecked = idsAt(entrada, input.warmupChecked)`; igual
          para `cooldownChecked` → `exitChecked`. Reemplaza la lista entera,
          como hoy. Las posiciones fuera de la lista se ignoran, sin 400: un
          envío offline con el contenido anterior no debe tumbar el
          autoguardado de las series.
      - `src/lib/fitness/api-v1.ts` `loadRoutine`: sin `mobility` en el
        include; `warmup`/`cooldown` de cada día = títulos de
        `checklistFor(d.key)`.
      - `src/lib/fitness/seed-data.ts`: quitar `warmup`, `cooldown` de
        `RoutineDaySeed` y de los 5 días de `ROUTINE`, y `DRILL_9090`.
        `prisma/seed.ts`: quitar `routineDayMobility.deleteMany` y
        `createMany`.
      - `src/lib/fitness/sessions.test.ts`: el mock guarda el `data` de
        `workoutSession.update` y la lectura de sesión devuelve
        `routineDay: { key: "push" }`. Nuevo test: `updateDraft(1,
        { warmupChecked: [1], cooldownChecked: [0, 2, 9] })` guarda
        `entryChecked: ["hombro"]` y `exitChecked: ["pectoral",
        "triceps-antebrazos"]`.

      *Done when:*
      - `npm test`, `npm run lint` y `npx tsc --noEmit` pasan.
      - El test nuevo de `sessions.test.ts` falla antes del cambio y pasa
        después.
      - Buscar `mobility|MobilityType|DRILL_9090` en `src` (sin
        `src/generated`) y `prisma/seed.ts` no da resultados.

- [x] **4. Migración que borra lo viejo (archivo, sin aplicar).**
      - En `prisma/schema.prisma`: borrar `enum MobilityType`,
        `model RoutineDayMobility`, `RoutineDay.mobility`, y
        `warmupChecked`/`cooldownChecked` de `WorkoutSession`.
      - `npx prisma validate --config prisma7.config.ts` pasa.
      - `npx prisma migrate dev --config prisma7.config.ts --create-only --name drop_routine_mobility`.
        Si pide reset, parar y avisar.
      - Mostrar el SQL. Debe borrar solo: las columnas `warmupChecked` y
        `cooldownChecked` de `"WorkoutSession"`, la tabla
        `"RoutineDayMobility"` (con su FK) y el tipo `"MobilityType"`.
      - **No se aplica en local.** La aplica `npm run vercel-build`
        (`prisma migrate deploy`) al desplegar master, cuando el código nuevo
        ya no lee esas columnas. Así el master desplegado no se rompe antes de
        tiempo.
      - `npx prisma generate --config prisma7.config.ts`.
      - Nota de implementación: `migrate dev --create-only` se negó a seguir
        sin terminal interactiva por el aviso de borrado de datos. El SQL se
        generó con `npx prisma migrate diff --from-schema <schema del paso 2>
        --to-schema prisma/schema.prisma --script`, tras comprobar con
        `--from-config-datasource` que la base de datos coincide con ese
        schema, y se guardó en la carpeta con fecha UTC.

      *Done when:*
      - Existe `prisma/migrations/<timestamp>_drop_routine_mobility/migration.sql`
        con solo esos borrados.
      - `npx prisma migrate status --config prisma7.config.ts` muestra
        exactamente esa migración pendiente.
      - `npm test`, `npm run lint` y `npm run build` pasan.

- [x] **5. Documentación del contrato actual.**
      - `docs/mobile-api.md`:
        - En `SessionDto`, el ejemplo usa los títulos nuevos de Push.
        - Una nota dice que `warmup`/`cooldown` son los títulos de la
          entrada y salida del tipo de sesión, que `warmupChecked`/
          `cooldownChecked` son posiciones en esas listas calculadas desde
          ids guardados, y que vienen vacías en sesiones sin día de rutina.
        - En `PATCH`, la fila de `warmupChecked`/`cooldownChecked` añade que
          las posiciones fuera de la lista se ignoran.
        - Se anuncia que 47b añade endpoints con ids, títulos y
          descripciones.
      - `docs/fitness-api.md`: el ejemplo de `warmup`/`cooldown` de la rutina
        usa títulos nuevos.

      *Done when:* `docs/mobile-api.md` y `docs/fitness-api.md` ya no
      contienen "5 min bici o elíptica suave" ni "Pectoral en marco de
      puerta", y las notas de arriba están en `docs/mobile-api.md`.

## Files / areas

- Nuevos: `src/lib/fitness/gym-checklist.ts`,
  `src/lib/fitness/gym-checklist.test.ts`, dos carpetas en
  `prisma/migrations/`.
- Editados: `prisma/schema.prisma`, `prisma/seed.ts`,
  `src/lib/fitness/sessions.ts`, `src/lib/fitness/sessions.test.ts`,
  `src/lib/fitness/api-v1.ts`, `src/lib/fitness/seed-data.ts`,
  `docs/mobile-api.md`, `docs/fitness-api.md`.
- Sin cambios: `ActiveWorkout.tsx`, `Checklist.tsx`, `autosave.ts`,
  `src/lib/validation/fitness.ts` (el `checklist` de índices 0-50 se
  mantiene).

## Data / contracts

- `WorkoutSession.entryChecked` / `exitChecked`: `text[]`, default `{}`,
  ids de `GYM_CHECKLIST[routineDay.key].entrada` / `.salida`. Puede contener
  ids que ya no existan en el archivo; al leer se ignoran.
- `SessionDto` no cambia de forma:
  - `warmup`, `cooldown`: `string[]` de títulos.
  - `warmupChecked`, `cooldownChecked`: `number[]` de posiciones
    ascendentes.
- `PATCH /api/fitness/sessions/[id]` no cambia de forma ni de validación
  (`int[]` 0-50, hasta 50). Solo para sesiones `IN_PROGRESS` (409 si no,
  como hoy).
- `GET /api/v1/fitness/routine`: `days[].warmup` y `days[].cooldown` son
  títulos.
- Datos que se pierden, ya aprobado: las marcas por índice de las sesiones
  existentes y las filas de `RoutineDayMobility`. Una sesión en curso al
  desplegar pierde sus marcas de calentamiento y salida (no sus series).

## Testing

- Vitest: `gym-checklist.test.ts` (nuevo) y un caso nuevo en
  `sessions.test.ts`.
- Verificación final: `npm test`, `npm run lint`, `npm run build`.
- Recorrido manual opcional con `npm run dev` (escribe en la base de datos
  real): iniciar o abrir la sesión de hoy en `/fitness/workout`. Los bloques
  actuales muestran los títulos nuevos (2 en "Calentamiento", 3 en "Vuelta a
  la calma"), y una marca sigue ahí al recargar. No se hizo prueba en
  navegador al escribir la spec.

## Notes for the AI

- Descripciones de ENTRADA: el texto de la decisión tras los dos puntos,
  palabra por palabra; solo se pone en mayúscula la primera letra y se añade
  punto final. Ejemplo: "Rotación de muñeca 10 por lado y dirección, flexión
  y extensión suave de codo sin carga 10 reps, estiramiento de flexores y
  extensores de antebrazo 20 s cada uno."
- Descripciones de SALIDA: la decisión solo da títulos y "estáticos de 30 s
  por lado". Cada ítem lleva "Estático de 30 s por lado." y "Tríceps y
  antebrazos" lleva "Tríceps suave, brazo arriba, sin forzar el codo.
  Estático de 30 s por lado." El usuario puede afinarlas luego en el archivo.
- Entre 47a y 47c, Android y la web ven solo títulos. Es aceptado: las
  descripciones llegan con 47b y 47c.
- Ventana al desplegar: `vercel-build` aplica la migración que borra antes del
  `next build`. Durante ese minuto el deploy anterior, que aún lee
  `warmupChecked`, puede fallar al abrir una sesión. Avisar al usuario en
  `/complete`: no tener una sesión en curso al hacer push.
- No usar `prisma migrate reset` ni `db push`. No ejecutar `npm run db:seed`.
- No hay comando `Verify` declarado; la alternativa es build + tests.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":18304,"specSha256":"4b4e74cd83475615051edac6e8cd87dececd0efc738d1a2882e10bd4039239e6","branch":"refs/heads/feature/contenido-y-guardado","head":"ef0a618ab54392d8d8f0dab1a6c9e6a84a4f183d","baseRef":"refs/heads/master","baseCommit":"ef0a618ab54392d8d8f0dab1a6c9e6a84a4f183d","sourceTree":"ced26a17b98254c69480287fa259e9565cf943c8","landing":"local-merge","absentOptional":[]} -->
