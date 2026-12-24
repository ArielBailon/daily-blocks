# API de Kairos para Android

Contrato entre este backend y la app Android (`kairos-android`). Los DTOs de
Kotlin se escriben a mano desde aquí. Describe el código actual: si un
endpoint cambia, este documento cambia en el mismo commit.

- Prefijo: `/api`. Respuestas en JSON (UTF-8).
- Fuera de este documento: la API de lectura del agente (`/api/v1/fitness/*`,
  ver `docs/fitness-api.md`) y `/api/push/*` (Web Push no aplica en Android).
  El uso de ActivityWatch de la PC sí está: ver [Tiempo de uso](#tiempo-de-uso).

## Índice

- [Convenciones](#convenciones)
- [Auth](#auth)
- [Fitness: entreno](#fitness-entreno)
- [Fitness: entreno offline](#fitness-entreno-offline)
- [Fitness: resumen, historial y progreso](#fitness-resumen-historial-y-progreso)
- [Fitness: peso, meta y descarga](#fitness-peso-meta-y-descarga)
- [Hoy](#hoy)
- [Plantillas](#plantillas)
- [Foco](#foco)
- [Biblioteca](#biblioteca)
- [Días pasados](#días-pasados)
- [Ajustes](#ajustes)
- [Tiempo de uso](#tiempo-de-uso)

## Convenciones

### Autenticación

Todas las rutas piden sesión, salvo `POST /api/auth/login`. El teléfono
inicia sesión con `client: "native"` y recibe un token que manda en cada
petición:

```
Authorization: Bearer <token>
```

- El token vive ~30 días (`expiresAt`). No se renueva solo: al vencer, el
  servidor responde 401 y la app vuelve a la pantalla de login.
- Subir `SESSION_VERSION` en el servidor revoca todos los tokens (y las
  cookies de la web).
- Sin sesión válida, cualquier ruta responde
  `401 { "error": "No autorizado", "code": "UNAUTHORIZED" }`.

### Versión de la app: `X-Client` y 426

La app manda en **todas** las peticiones:

```
X-Client: android/<versionCode>
```

`versionCode` es el entero de `build.gradle`, que solo sube. Si el servidor
tiene `MIN_ANDROID_VERSION_CODE` y la versión es menor, responde antes de
mirar la sesión (también en el login):

```json
{
  "error": "Esta versión de Kairos ya no es compatible. Instala la última versión.",
  "code": "UPGRADE_REQUIRED",
  "minVersion": 12
}
```

con status `426`. La app muestra el mensaje y no reintenta. Sin la variable
(o con un valor inválido) no hay control. Un header con otra forma
(`ios/3`, `android/abc`) se ignora.

### Errores

| Status | Cuándo | Cuerpo |
|---|---|---|
| 400 | Cuerpo o parámetros inválidos | `{ "error": "<mensaje>" }` |
| 401 | Sin sesión | `{ "error": "No autorizado", "code": "UNAUTHORIZED" }` |
| 404 | No existe (o id inválido) | `{ "error": "<mensaje>" }` |
| 409 | Conflicto de estado (sesión cerrada, día cerrado…) | `{ "error": "<mensaje>" }` |
| 426 | App demasiado vieja | ver arriba |
| 500 | Error inesperado | `{ "error": "<mensaje>" }` |

- Los mensajes están en español y se pueden mostrar tal cual.
- Un cuerpo que no es JSON responde `400 { "error": "JSON inválido" }`.
- Los ajustes (`PUT` de apariencia, Fitness y notificaciones) y los `PUT` de
  Tiempo de uso agregan `"field"` con el nombre del campo rechazado (o
  `null`).
- Login y 401/426 agregan `"code"` (ver cada sección).

### Fechas, horas y números

- **Fechas de calendario** (`date`, `today`, `week`…): `YYYY-MM-DD` del día en
  America/Guayaquil.
- **El servidor decide qué día es hoy.** La app pide `today` (por ejemplo
  `GET /api/days/today`) y lee la fecha de la respuesta; nunca calcula ni
  manda "hoy" por su cuenta. La única excepción es la subida de
  [Tiempo de uso](#tiempo-de-uso): ahí la fecha dice a qué día pertenecen
  unos totales ya medidos, no qué día es hoy.
- **Instantes** (`startedAt`, `finishedAt`, `endsAt`…): ISO 8601 en UTC
  (`2026-12-10T18:42:05.000Z`). Al enviar, se acepta cualquier ISO 8601 con
  zona (`Z` o `-05:00`).
- **Horas del día** (bloques): `HH:MM` de 24 h, solo `:00` o `:30`.
- **Pesos** en kg como número; `weightKg: 0` en una serie es peso corporal.
- **Cronómetros**: las respuestas que tienen un temporizador traen
  `serverNow`; la app calcula el desfase con su reloj y cuenta hacia atrás con
  él.

### Compatibilidad

- Todo cambio en estas rutas es **aditivo** o conserva la forma anterior
  hasta que la web y Android se actualicen.
- La app **ignora campos desconocidos** (kotlinx.serialization con
  `ignoreUnknownKeys = true`): un campo nuevo nunca la rompe.
- Un campo que deja de existir o cambia de tipo es un cambio incompatible:
  va con subir `MIN_ANDROID_VERSION_CODE`.

### Ejemplos

```bash
curl -H "Authorization: Bearer $TOKEN" -H "X-Client: android/12" \
  https://<tu-app>/api/days/today
```

## Auth

### `POST /api/auth/login`

Pública. Mismo bloqueo que la web: 5 intentos fallidos bloquean unos minutos.

Cuerpo:

| Campo | Tipo | Notas |
|---|---|---|
| `password` | string | 1–200 caracteres |
| `client` | `"native"` | Obligatorio en Android: devuelve el token en vez de poner la cookie |

```bash
curl -X POST https://<tu-app>/api/auth/login \
  -H "Content-Type: application/json" -H "X-Client: android/12" \
  -d '{"password":"…","client":"native"}'
```

`200` (con `Cache-Control: no-store`):

```json
{ "token": "eyJ2IjoxLCJzdiI6MSwiaWF0Ijo…", "expiresAt": "2027-01-09T18:00:00.000Z" }
```

| Status | `code` | `error` |
|---|---|---|
| 400 | `INVALID_BODY` | `JSON inválido`, `Escribe la contraseña`, `La contraseña es demasiado larga`, `Cliente no válido`, `Cuerpo inválido` |
| 401 | `INVALID` | `Contraseña incorrecta` |
| 429 | `LOCKED` | `Demasiados intentos. Intenta de nuevo en N min.` (+ `retryAfterMin` y cabecera `Retry-After` en segundos) |
| 503 | `NOT_CONFIGURED` | `La autenticación no está configurada` |
| 500 | `SERVER_ERROR` | `No se pudo iniciar sesión` |

### `POST /api/auth/logout`

Sin cuerpo. Responde `200 { "ok": true }` y borra la cookie de la web. Un
token no se puede revocar uno por uno: la app **borra su token guardado**
para cerrar sesión.

## Fitness: entreno

### `GET /api/fitness/workout`

La pantalla Rutina y el entreno activo. Sin parámetros.

```json
{
  "active": null,
  "todayWeekday": 4,
  "catalog": [
    { "id": 3, "name": "Press banca", "primaryMuscle": "pecho" }
  ],
  "days": [
    {
      "key": "push",
      "label": "Lun · Push",
      "subtitle": "Pecho · hombro · tríceps",
      "dayOfWeek": 1,
      "exercises": [
        { "id": 522, "name": "Press inclinado con barra", "sets": 3, "reps": "8", "rir": 2, "note": null }
      ]
    }
  ]
}
```

- `active`: la sesión en curso como `SessionDto` (abajo) o `null`.
- `todayWeekday`: 1 = lunes … 7 = domingo.
- `catalog`: ejercicios activos para "Añadir ejercicio" y "Sustituir";
  `primaryMuscle` es una clave de músculo (`pecho`, `espalda`, `deltLat`,
  `deltPost`, `deltFront`, `biceps`, `triceps`, `cuads`, `isquios`,
  `gluteo`, `aductores`, `pantorrilla`, `abdomen`, `trapecio`, `antebrazo`)
  o `null`.
- `days`: la rutina en orden. `key` es `push | pull | legsA | upper | legsB`;
  `reps` es texto (`"8"`, `"12–15"`); `exercises[].id` es el id de la fila de
  rutina, no del ejercicio.

Errores: `500 Error al leer la rutina`.

### `SessionDto`

Lo devuelven `POST /sessions`, `GET`/`PATCH /sessions/[id]` (según el caso),
`finish`, `discard` y `workout.active`.

```json
{
  "id": 51,
  "name": "Lun · Push",
  "date": "2026-12-14",
  "status": "IN_PROGRESS",
  "startedAt": "2026-12-14T11:02:13.000Z",
  "finishedAt": null,
  "durationMin": null,
  "routineDayKey": "push",
  "warmup": ["Muñecas + codos + antebrazos", "Tijeras de brazos", "Rotación interna", "Rotación externa a 90° en abducción"],
  "cooldown": ["Pectoral en marco de puerta", "Deltoide posterior cruzado", "Tríceps tras nuca suave (sin forzar el codo)"],
  "warmupChecked": [0],
  "cooldownChecked": [],
  "cardioDone": false,
  "walk": { "inclinePct": 10, "speedKmh": 5.5, "distanceKm": null, "durationMin": 20 },
  "restTimer": { "endsAt": "2026-12-14T11:20:00.000Z", "version": 4 },
  "returnSession": null,
  "readiness": { "sleep": 4, "energy": 3, "pain": 1 },
  "deload": false,
  "paceSecPerSet": 165,
  "sessionWarnMin": 75,
  "plates": { "barKg": 20, "platesKg": [25, 20, 15, 10, 5, 2.5, 1.25] },
  "exercises": [
    {
      "id": 301,
      "exerciseId": 3,
      "slug": "press-inclinado-barra",
      "name": "Press inclinado con barra",
      "primaryMuscle": "pecho",
      "order": 1,
      "target": "3 × 8 · RIR 2",
      "note": null,
      "restSec": 180,
      "supersetGroup": null,
      "loadStep": 2.5,
      "fixedNotes": "Banco en 30°",
      "isPR": false,
      "bestWeight": null,
      "bestReps": null,
      "previous": [{ "setNumber": 1, "weightKg": 60, "reps": 8 }],
      "protected": false,
      "replacedFrom": null,
      "substitutes": [7, 12],
      "barbell": true,
      "suggestion": {
        "status": "UP_WEIGHT",
        "sets": [{ "weightKg": 62.5, "reps": 8 }],
        "reason": "Todas las series llegaron a 8: sube a 62.5 kg",
        "mode": "NORMAL",
        "targetRir": 2
      },
      "sets": [
        { "setNumber": 1, "weightKg": 62.5, "reps": 8, "completed": true, "rir": 2 },
        { "setNumber": 2, "weightKg": null, "reps": null, "completed": false, "rir": null }
      ]
    }
  ]
}
```

| Campo | Notas |
|---|---|
| `status` | `IN_PROGRESS`, `COMPLETED` o `DISCARDED` |
| `routineDayKey` | `null` si el día de rutina se borró |
| `warmup` / `cooldown` | títulos de la checklist de entrada y de salida del tipo de sesión (47); `[]` en una sesión sin día de rutina |
| `warmupChecked` / `cooldownChecked` | posiciones marcadas de `warmup` / `cooldown`, ascendentes. El servidor guarda ids estables de cada ítem y calcula las posiciones con la lista actual. Para marcar por id, con títulos y descripciones, usa [la checklist de la sesión](#get-apifitnesssessionsidchecklist) |
| `walk` | caminata post-sesión; cada campo `null` si falta |
| `restTimer` | descanso activo o `null` |
| `returnSession` | 1–3 en modo retorno, si no `null` |
| `readiness` | sueño, energía y dolor 1–5 (dolor 5 = peor) o `null` |
| `deload` | la fecha cae en una semana de descarga |
| `paceSecPerSet` | segundos por serie de las últimas 10 sesiones, o `null` |
| `exercises[].id` | id del slot de la sesión (se usa en `PATCH` y `rest-timer`) |
| `exercises[].loadStep` | escalón de kg de los botones +/−; `null` = sin botones de kg |
| `exercises[].protected` | al terminar se pregunta el dolor de codo (`elbowPain`) |
| `exercises[].substitutes` | ids de ejercicio candidatos, en orden |
| `exercises[].suggestion.status` | `UP_WEIGHT`, `ADD_REP`, `HOLD`, `DELOAD_LOAD`, `STALLED` |
| `exercises[].suggestion.mode` | `DELOAD`, `RETURN`, `PROTECTED`, `READINESS`, `NORMAL` |
| `exercises[].sets[].rir` | 0–3 (3 = "3+") o `null` |

### `POST /api/fitness/sessions`

Inicia una sesión. **Necesita red** (crea ids y sugerencias).

Cuerpo: `{ "routineDayKey": "push" }` (`push | pull | legsA | upper | legsB`).

`201` + `SessionDto`.

| Status | `error` |
|---|---|
| 400 | `Día de rutina inválido`, `JSON inválido` |
| 404 | `Día de rutina no encontrado` |
| 409 | `Ya hay una sesión en curso` |
| 500 | `Error al crear la sesión` |

### `GET /api/fitness/sessions/[id]`

`200` + `SessionDto`. `404 Sesión no encontrada` (id inválido o
inexistente); `500 Error al leer la sesión`.

### `PATCH /api/fitness/sessions/[id]`

Autoguardado del entreno. Todos los campos son opcionales, pero al menos uno
es obligatorio. Solo para sesiones `IN_PROGRESS`.

| Campo | Tipo | Notas |
|---|---|---|
| `exercises` | `[{ id, sets: [Set] }]` | Hasta 40. **Reemplaza todas las series** del slot `id`; 1–30 series. `setNumber` es la posición + 1 |
| `cardioDone` | boolean | |
| `walk` | `{ inclinePct?, speedKmh?, distanceKm?, durationMin? }` | `null` borra un campo. Rangos abajo |
| `exerciseNotes` | `[{ exerciseId, notes }]` | Notas fijas del ejercicio (no de la sesión); máx. 500 caracteres; `""` o `null` borran |
| `addExercise` | `{ exerciseId }` | **Necesita red** |
| `removeExercise` | `{ id }` | id del slot; lo borra con sus series |
| `replaceExercise` | `{ id, exerciseId }` | Máquina ocupada. **Necesita red**. Repetir la misma sustitución es seguro: si el slot ya tiene ese ejercicio, responde `200` y no toca sus series |
| `readiness` | `{ sleep, energy, pain }` o `null` | 1–5 cada uno |
| `returnSession` | `1` o `null` | Retorno manual |

`Set`:

| Campo | Tipo | Notas |
|---|---|---|
| `weightKg` | number o `null` | 0–1000 |
| `reps` | int o `null` | 0–1000 |
| `completed` | boolean | |
| `rir` | int o `null` | 0–3, opcional |
| `completedAt` | ISO 8601 | Opcional; hora del ✓ en el teléfono (ver entreno offline) |

Rangos de `walk`: `inclinePct` 0–30 en pasos de 0.5; `speedKmh` 0.5–20 en
pasos de 0.1; `distanceKm` 0–50 en pasos de 0.01; `durationMin` 1–180
entero.

Respuesta `200`:

- `{ "ok": true }` para el autoguardado normal (la app ya tiene el estado).
- `SessionDto` completo cuando el cuerpo trae `addExercise`,
  `replaceExercise`, `readiness` o `returnSession` (hacen falta ids nuevos o
  cambian las sugerencias).

| Status | `error` |
|---|---|
| 400 | Mensaje de validación (por ejemplo `Cada ejercicio necesita al menos una serie`, `La hora debe ser una fecha ISO 8601`, `No hay cambios que guardar`), `Ejercicio inválido para esta sesión` |
| 404 | `Sesión no encontrada` |
| 409 | `Esta sesión ya no está en curso.`, `Este ejercicio ya tiene series hechas` (sustituir un slot con series hechas por otro ejercicio) |
| 500 | `Error al guardar la sesión` |

Un `PATCH` rechazado no guarda nada, aunque parte del cuerpo fuera válida.

### `GET /api/fitness/sessions/[id]/checklist`

Checklist del gym de la sesión (47): las listas "Entrada" y "Salida" de su
tipo de sesión, con lo marcado. Funciona en cualquier estado de la sesión.
El contenido vive en el servidor y puede cambiar entre sesiones: la app lo
pide, no lo guarda como fijo.

`200`:

```json
{
  "sessionId": 12,
  "routineDayKey": "push",
  "entrada": [
    {
      "id": "munecas-codos-antebrazos",
      "title": "Muñecas + codos + antebrazos",
      "description": "Rotación de muñeca 10 por lado y dirección, flexión y extensión suave de codo sin carga 10 reps, estiramiento de flexores y extensores de antebrazo 20 s cada uno.",
      "checked": true
    },
    { "id": "tijeras-brazos", "title": "Tijeras de brazos", "description": "2×10.", "checked": false },
    { "id": "rotacion-interna", "title": "Rotación interna", "description": "2×12.", "checked": false },
    { "id": "rotacion-externa-90", "title": "Rotación externa a 90° en abducción", "description": "2×12.", "checked": false }
  ],
  "salida": [
    { "id": "pectoral", "title": "Pectoral en marco de puerta", "description": "1×30 s por lado.", "checked": false },
    { "id": "hombro-posterior", "title": "Deltoide posterior cruzado", "description": "1×30 s por lado.", "checked": false },
    { "id": "triceps-nuca", "title": "Tríceps tras nuca suave (sin forzar el codo)", "description": "1×30 s por lado.", "checked": false }
  ]
}
```

| Campo | Notas |
|---|---|
| `routineDayKey` | `null` en una sesión sin día de rutina; entonces `entrada` y `salida` son `[]` |
| `entrada` / `salida` | Ítems en el orden en que se muestran. `id` es estable (minúsculas y guiones); `title` es el texto del checkbox y `description` el texto secundario (la dosis) |
| `checked` | Si el ítem está marcado en esta sesión |

| Status | `error` |
|---|---|
| 404 | `Sesión no encontrada` (id inválido o inexistente) |
| 500 | `Error al leer la checklist` |

### `PUT /api/fitness/sessions/[id]/checklist`

Marca o desmarca **un** ítem por su id. Solo para sesiones `IN_PROGRESS`.

Cuerpo:

```json
{ "list": "entrada", "itemId": "tijeras-brazos", "checked": true }
```

| Campo | Tipo | Notas |
|---|---|---|
| `list` | `"entrada"` o `"salida"` | |
| `itemId` | string | 1–100 caracteres; un `id` de esa lista |
| `checked` | boolean | `true` marca, `false` desmarca |

`200` + la checklist completa, igual que el `GET`.

- **Idempotente:** mandar dos veces lo mismo deja lo mismo. Se puede
  reintentar sin miedo.
- Cada `PUT` cambia un solo ítem; dos toques seguidos sobre ítems distintos
  no se pisan.
- Los `warmupChecked` / `cooldownChecked` de `SessionDto` reflejan el cambio.
  Un `PATCH` con esos campos sigue reemplazando la lista entera.

| Status | `error` |
|---|---|
| 400 | `JSON inválido`, `La lista debe ser entrada o salida`, `El ítem debe ser un texto`, `Marcado debe ser verdadero o falso`, `Campo desconocido`, `Ítem inválido para esta sesión` (el id no está en esa lista) |
| 404 | `Sesión no encontrada` |
| 409 | `Esta sesión ya no está en curso.` |
| 500 | `Error al guardar la checklist` |

### `DELETE /api/fitness/sessions/[id]`

Borra una sesión en cualquier estado. `204` sin cuerpo;
`404 Sesión no encontrada`; `500 Error al eliminar la sesión`.

### `POST /api/fitness/sessions/[id]/finish`

Termina la sesión: calcula PRs, duración y limpia el descanso.

Cuerpo opcional (vacío también vale):

| Campo | Tipo | Notas |
|---|---|---|
| `elbowPain` | int 0–10 o `null` | Si algún ejercicio es `protected` |
| `finishedAt` | ISO 8601 | Hora de fin en el teléfono (ver entreno offline) |

`200` + `SessionDto` (`status: "COMPLETED"`). **Idempotente:** si la sesión ya
estaba `COMPLETED`, responde lo mismo sin cambiar nada (no recalcula PRs ni
duración, ignora el cuerpo).

| Status | `error` |
|---|---|
| 400 | `Completa al menos una serie para terminar`, `JSON inválido`, mensajes de validación |
| 404 | `Sesión no encontrada` |
| 409 | `Esta sesión ya no está en curso.` (descartada) |
| 500 | `Error al terminar la sesión` |

Después, el resumen se lee con `GET …/summary`.

### `POST /api/fitness/sessions/[id]/discard`

Descarta la sesión en curso. Sin cuerpo. `200` + `SessionDto`
(`status: "DISCARDED"`).

| Status | `error` |
|---|---|
| 404 | `Sesión no encontrada` |
| 409 | `Esta sesión ya no está en curso.` |
| 500 | `Error al descartar la sesión` |

### `POST /api/fitness/sessions/[id]/rest-timer`

Descanso entre series. El servidor guarda el fin del descanso y el descanso
real de cada serie (`restSecActual`, que usa el resumen).

| `op` | Campos | Efecto |
|---|---|---|
| `done` | `sessionExerciseId`, `setNumber` (1–30) | ✓ de una serie: guarda el descanso real desde el ✓ anterior y empieza el descanso de ese ejercicio (o ninguno tras el A1 de un superset) |
| `adjust` | `deltaSec`: `30` o `-30` | Mueve el fin del descanso activo |
| `skip` | — | Termina el descanso |

Todas aceptan `"notify": false`. **Android lo manda siempre**: el aviso de fin
lo da el teléfono (alarma local). Con `notify: false` el servidor no programa
Web Push y cancela el pendiente.

```json
{ "op": "done", "sessionExerciseId": 301, "setNumber": 2, "notify": false }
```

`200`:

```json
{
  "restTimer": { "endsAt": "2026-12-14T11:23:00.000Z", "version": 5 },
  "version": 5,
  "serverNow": "2026-12-14T11:20:00.000Z",
  "push": false
}
```

- `restTimer` es `null` cuando no queda descanso. `version` sube en cada
  cambio: ignora una respuesta con `version` menor que la que ya tienes.
- `push`: si el servidor programó un aviso (siempre `false` con
  `notify: false`).

| Status | `error` |
|---|---|
| 400 | `Operación de descanso inválida`, `Ejercicio inválido para esta sesión`, mensajes de validación |
| 404 | `Sesión no encontrada` |
| 409 | `Esta sesión ya no está en curso.` |
| 500 | `Error al actualizar el descanso` |

## Fitness: entreno offline

Solo el entreno funciona sin red. Reglas del servidor para la cola de la app:

- **Iniciar sesión, añadir ejercicio y sustituirlo necesitan red.** Todo lo
  demás se encola.
- **`PATCH` con el último estado.** `exercises[].sets` reemplaza todas las
  series del slot, así que reenviar el último estado de un ejercicio da el
  mismo resultado: la cola guarda solo el último por ejercicio.
- **Horas del teléfono:** `sets[].completedAt` y `finish.finishedAt` se
  aceptan si caen entre `startedAt` de la sesión y la hora del servidor + 2
  min; se guardan recortadas a la hora del servidor. Fuera de ese rango no es
  error: el servidor usa su hora (para una serie, la que ya tenía guardada si
  existe). Un formato inválido sí es `400`.
- **`finish` va al final** de la cola, con `finishedAt` del teléfono. Si se
  pierde la respuesta, reenviarlo devuelve `200` con la misma sesión.
- **El descanso no se encola.** Una serie marcada sin red queda sin descanso
  real y el resumen no la promedia.

## Fitness: resumen, historial y progreso

### `GET /api/fitness/dashboard`

Pantalla Fitness · Resumen. Sin parámetros.

```json
{
  "todayKey": "2026-12-10",
  "todayWeekday": 4,
  "goal": {
    "startKg": 80, "goalLowKg": 69, "goalHighKg": 70,
    "targetRateKgPerWeek": 0.5, "phase": "CUT", "startedOn": "2026-10-30"
  },
  "weights": [{ "date": "2026-12-10", "kg": 74.4 }],
  "stats": { "streak": 4, "thisWeek": 3, "total": 16 },
  "active": null,
  "days": [{ "key": "push", "label": "Lun · Push", "subtitle": "Pecho · hombro · tríceps", "dayOfWeek": 1 }],
  "topPRs": [
    { "exerciseId": 14, "name": "Prensa de piernas", "slug": "prensa-piernas", "weightKg": 150, "reps": 8, "date": "2026-11-26" }
  ],
  "deload": { "kind": "none" }
}
```

- `weights`: los pesos recientes en orden cronológico (para la gráfica).
- `active`: `{ id, name }` de la sesión en curso o `null`.
- `topPRs`: mejores marcas por 1RM estimado.
- `deload`: `{ "kind": "none" }`,
  `{ "kind": "suggest", "reasons": ["…"], "startDate": "YYYY-MM-DD" }` o
  `{ "kind": "scheduled" | "running", "id", "startDate", "endDate" }`.

Errores: `500 Error al leer el resumen`.

### `GET /api/fitness/sessions`

Historial de sesiones terminadas, de la más nueva a la más vieja, por páginas.

| Parámetro | Notas |
|---|---|
| `limit` | 1–50, por defecto 10 |
| `cursor` | el `nextCursor` de la página anterior |

```json
{
  "sessions": [
    {
      "id": 48,
      "name": "Mié · Legs A",
      "date": "2026-12-09",
      "durationMin": 106,
      "totalSets": 28,
      "exercises": [
        {
          "name": "Prensa de piernas",
          "isPR": false,
          "bestWeight": 100,
          "bestReps": 10,
          "sets": [{ "weightKg": 100, "reps": 10 }]
        }
      ]
    }
  ],
  "nextCursor": 45
}
```

`nextCursor` es `null` en la última página. Errores: `400` (`limit debe ser
al menos 1`, `limit no puede superar 50`, `cursor inválido`…),
`500 Error al leer el historial`.

### `GET /api/fitness/sessions/[id]/summary`

Resumen de una sesión terminada (detalle del historial y pantalla
post-sesión).

```json
{
  "id": 48,
  "name": "Mié · Legs A",
  "date": "2026-12-09",
  "durationMin": 106,
  "walk": { "inclinePct": 10, "speedKmh": 5.5, "distanceKm": 1.8, "durationMin": 20 },
  "sets": 28,
  "reps": 280,
  "prs": [{ "name": "Elevación de talones de pie", "best": "100×12" }],
  "tonnage": { "kg": 18450, "previous": 17200, "diffKg": 1250, "diffPct": 7.3 },
  "rest": { "avgSec": 150, "targetSec": 160 },
  "next": [
    { "name": "Prensa de piernas", "status": "UP_WEIGHT", "sets": "102.5×10 · 10 · 10", "reason": "…" }
  ]
}
```

- `walk`: `null` si la caminata no se marcó.
- `tonnage.previous`: `null` sin sesión anterior del mismo día de rutina
  (entonces no hay `diffKg` ni `diffPct`); `diffPct` puede ser `null`.
- `rest`: `null` sin descansos medidos.

| Status | `error` |
|---|---|
| 404 | `Sesión no encontrada` (id inválido, inexistente o descartada) |
| 409 | `La sesión sigue en curso` |
| 500 | `Error al leer el resumen de la sesión` |

### `GET /api/fitness/progress`

Pantalla Fitness · Progreso.

| Parámetro | Notas |
|---|---|
| `semana` | Cualquier día `YYYY-MM-DD` de la semana pedida. Sin valor, inválido o en el futuro → la semana actual (sin `400`) |

```json
{
  "week": "2026-11-30",
  "currentWeek": "2026-12-07",
  "isCurrent": false,
  "previousWeek": "2026-11-23",
  "nextWeek": "2026-12-07",
  "muscles": [{ "key": "pecho", "label": "Pecho", "mev": 8, "mavLow": 12, "mavHigh": 20 }],
  "done": { "pecho": 9, "espalda": 12 },
  "planned": { "pecho": 14, "espalda": 16 },
  "exercises": [
    {
      "exerciseId": 3,
      "slug": "elevaciones-laterales-maquina",
      "name": "Elevaciones laterales en máquina",
      "sessions": [
        { "sessionId": 40, "date": "2026-11-30", "bestWeight": 50, "bestReps": 12, "e1rm": 70, "maxWeight": 50 }
      ],
      "pr": { "weightKg": 50, "reps": 12, "date": "2026-11-30" }
    }
  ]
}
```

- Todas las semanas son lunes. `nextWeek` es `null` en la semana actual.
- `muscles`: los 15 grupos en el orden de la web; `done` y `planned` traen
  una clave por grupo (series directas 1, indirectas 0.5).
- `exercises`: más sesiones primero, luego por nombre; `sessions` en orden
  cronológico, todas (la web dibuja las últimas 12).

Errores: `500 Error al leer el progreso`.

## Fitness: peso, meta y descarga

### `GET /api/fitness/bodyweight`

| Parámetro | Notas |
|---|---|
| `from`, `to` | `YYYY-MM-DD`, opcionales |
| `limit` | 1–500; se quedan los más recientes |

`200 { "entries": [{ "date": "2026-12-10", "kg": 74.4 }] }` en orden
cronológico. Errores: `400` (`Fecha inválida (usa YYYY-MM-DD)`, mensajes de
`limit`), `500 Error al leer el peso`.

### `PUT /api/fitness/bodyweight`

Registra o corrige el peso de un día.

| Campo | Tipo | Notas |
|---|---|---|
| `kg` | number | 20–300 |
| `date` | `YYYY-MM-DD` | Opcional; por defecto hoy. No futuro |

`200 { "date": "2026-12-10", "kg": 74.4 }`.

| Status | `error` |
|---|---|
| 400 | `El peso debe ser de al menos 20 kg`, `El peso no puede superar 300 kg`, `No se puede registrar el peso de un día futuro`, `Fecha inválida (usa YYYY-MM-DD)` |
| 500 | `Error al guardar el peso` |

### `GET /api/fitness/goal`

`200` con la meta (`startKg`, `goalLowKg`, `goalHighKg`,
`targetRateKgPerWeek`, `phase` `CUT | BULK`, `startedOn`), como en
`dashboard.goal`. Error: `500 Error al leer la meta`.

### `PATCH /api/fitness/goal`

Cualquier subconjunto de `startKg`, `goalLowKg`, `goalHighKg` (20–300),
`targetRateKgPerWeek` (0.05–2) y `phase` (`CUT | BULK`). `200` con la meta
completa.

| Status | `error` |
|---|---|
| 400 | `No hay cambios que guardar`, `La meta baja no puede ser mayor que la meta alta`, `El ritmo no puede superar 2 kg por semana`, `Fase inválida`, otros de validación |
| 500 | `Error al guardar la meta` |

### `POST /api/fitness/deload`

Programa una semana de descarga para la semana que viene (el servidor elige
el lunes). Sin cuerpo.

- `201 { "id": 7, "startDate": "2026-12-14" }` si la crea.
- `200` con lo mismo si ya estaba programada para ese lunes.

| Status | `error` |
|---|---|
| 409 | `Ya hay una descarga programada` (otra semana) |
| 500 | `Error al programar la descarga` |

### `DELETE /api/fitness/deload/[id]`

Cancela una descarga programada o en curso. `200 { "ok": true }`.

| Status | `error` |
|---|---|
| 404 | `Descarga no encontrada` |
| 409 | `Esa descarga ya terminó` |
| 500 | `Error al cancelar la descarga` |

## Hoy

### `GET /api/days/[date]`

El día de la pantalla Hoy. `date` es `today` (recomendado) o una fecha
`YYYY-MM-DD` igual o posterior a hoy. Antes de leer, el servidor cierra los
días pasados.

```json
{
  "date": "2026-12-10",
  "today": "2026-12-10",
  "isToday": true,
  "generated": true,
  "closed": false,
  "startTime": "06:30",
  "endTime": "23:30",
  "blocks": [
    { "id": 3124, "startTime": "06:30", "activity": "Wake up", "completed": true, "tag": null }
  ],
  "focusSession": null
}
```

- Sin plan: `generated: false`, `blocks: []` y el rango por defecto
  (`06:30`–`23:30`).
- `blocks` en orden de `startTime`; `tag` es `DEEP`, `GYM`, `WALK`,
  `JOB_HUNTING`, `SCREENS_OFF` o `null`.
- `focusSession`: la sesión de foco activa (`FocusSessionDto`, ver Foco) o
  `null`. Es global, no solo de este día.
- Solo se marcan bloques con `isToday: true`.

| Status | `error` |
|---|---|
| 400 | `Fecha inválida`, `Los días pasados se leen en /api/days?from=&to=` |
| 500 | `Error al leer el día` |

### `POST /api/days/[date]/generate`

Genera (o regenera) el día desde una plantilla. Solo hoy o el futuro.

| Campo | Tipo | Notas |
|---|---|---|
| `startTime`, `endTime` | `HH:MM` (`:00`/`:30`) | Inicio menor que fin |
| `presetId` | int | Opcional; por defecto la plantilla predeterminada |
| `confirmRemoval` | boolean | Confirma borrar bloques con contenido fuera del nuevo rango |

`200`:

```json
{
  "startTime": "06:30",
  "endTime": "23:30",
  "blocks": [{ "id": 3200, "startTime": "06:30", "activity": "Wake up", "completed": false, "tag": null }]
}
```

| Status | `error` |
|---|---|
| 400 | `Fecha inválida`, `Solo se puede planificar hoy o un día futuro`, `Las horas deben terminar en :00 o :30`, `La hora de inicio debe ser menor que la de fin`, `JSON inválido` |
| 404 | `La plantilla elegida ya no existe` |
| 409 | `Este día ya está cerrado y no se puede editar.` |
| 409 | `Hay N bloques con contenido fuera del nuevo rango.` + `"needsConfirmation": true, "count": N`: reenviar con `confirmRemoval: true` |
| 500 | `Error al generar el día` |

### `PATCH /api/days/[date]/blocks/[id]`

Edita un bloque. Al menos un campo.

| Campo | Tipo | Notas |
|---|---|---|
| `activity` | string | Hasta 200 caracteres (se recortan espacios) |
| `completed` | boolean | Solo en bloques de hoy |
| `tag` | etiqueta o `null` | `DEEP`, `GYM`, `WALK`, `JOB_HUNTING`, `SCREENS_OFF` |

`200 { "id", "startTime", "activity", "completed", "tag" }`.

| Status | `error` |
|---|---|
| 400 | `Fecha inválida`, `Solo se puede planificar hoy o un día futuro`, `Solo se pueden marcar bloques de hoy`, `No hay cambios que guardar`, `Etiqueta inválida`, `La actividad no puede superar 200 caracteres`, `JSON inválido` |
| 404 | `Bloque no encontrado` |
| 409 | `Este día ya está cerrado y no se puede editar.` |
| 500 | `Error al guardar el bloque` |

### `DELETE /api/days/[date]/blocks`

Vacía el día (borra todos sus bloques). `204` sin cuerpo.

| Status | `error` |
|---|---|
| 400 | `Fecha inválida`, `Solo se puede planificar hoy o un día futuro` |
| 409 | `Este día ya está cerrado y no se puede editar.` |
| 500 | `Error al vaciar el día` |

## Plantillas

`Preset`: `{ "id", "name", "isDefault", "blocks": [{ "startTime", "activity", "tag" }] }`
con `blocks` ordenados por `startTime`.

### `GET /api/presets`

`200 { "presets": [Preset] }`. Error: `500 Error al leer las plantillas`.

### `POST /api/presets`

| Campo | Tipo | Notas |
|---|---|---|
| `name` | string | 1–50 caracteres, único |
| `copyFromId` | int | Opcional; copia los bloques de otra plantilla |

`201` + `Preset`.

| Status | `error` |
|---|---|
| 400 | `El nombre no puede estar vacío`, `El nombre no puede superar 50 caracteres`, `JSON inválido` |
| 404 | `Plantilla no encontrada` (`copyFromId`) |
| 409 | `Ya existe una plantilla con ese nombre` |
| 500 | `Error al crear la plantilla` |

### `PATCH /api/presets/[id]`

Al menos un campo: `name` (1–50), `blocks` (hasta 48, horas `:00`/`:30` sin
repetir, `activity` hasta 200, `tag` o `null`) o `isDefault: true`. `200` +
`Preset`.

| Status | `error` |
|---|---|
| 400 | `No hay cambios que guardar`, `Hay horas repetidas`, `Máximo 48 bloques`, `Solo se puede marcar como predeterminada`, otros de validación |
| 404 | `Plantilla no encontrada` |
| 409 | `Ya existe una plantilla con ese nombre` |
| 500 | `Error al guardar la plantilla` |

### `DELETE /api/presets/[id]`

`200 { "ok": true }`.

| Status | `error` |
|---|---|
| 404 | `Plantilla no encontrada` |
| 409 | `No se puede eliminar la plantilla predeterminada. Marca otra primero.` |
| 500 | `Error al eliminar la plantilla` |

## Foco

El servidor decide los tiempos; la app solo cuenta hacia atrás con
`serverNow` y avisa con alarmas locales.

`FocusSessionDto`:

```json
{
  "id": 88,
  "status": "WORKING",
  "preset": "DEEP_2",
  "blockIds": [3130, 3131],
  "workMinutes": 50,
  "breakMinutes": 10,
  "startedAt": "2026-12-10T14:00:00.000Z",
  "workEndsAt": "2026-12-10T14:50:00.000Z",
  "breakEndsAt": "2026-12-10T15:00:00.000Z",
  "pausedAt": null,
  "breakSkipped": false,
  "actualWorkSeconds": 0,
  "endedAt": null,
  "blocksMarked": false,
  "serverNow": "2026-12-10T14:10:00.000Z"
}
```

- `status`: `WORKING`, `PAUSED`, `BREAK`, `COMPLETED`, `ABANDONED`.
- `preset`: `CLASSIC` (25/5), `DEEP_2` (50/10), `DEEP_3` (80/10) o `CUSTOM`.
- `blockIds`: bloques de hoy que cubre la sesión (se marcan al terminar el
  trabajo: `blocksMarked`).

### `GET /api/focus/active`

`200 { "session": FocusSessionDto | null }`. Leer también cierra una sesión
cuyo tiempo ya pasó. Error: `500 Error al leer la sesión de foco`.

### `POST /api/focus/sessions`

Empieza foco en un bloque de hoy.

```json
{ "preset": "DEEP_2", "blockId": 3130 }
```

```json
{ "preset": "CUSTOM", "blockId": 3130, "workMinutes": 40, "breakMinutes": 5 }
```

- Presets fijos: sin minutos (mandarlos es `400`).
- `CUSTOM`: `workMinutes` 5–120, `breakMinutes` 0–30.

`201`:

```json
{ "session": { "id": 88, "status": "WORKING" }, "coverage": { "requested": 2, "covered": 2, "trimmed": false } }
```

(`session` es el `FocusSessionDto` completo.) `coverage.trimmed` es `true`
cuando el día no tenía bloques suficientes después del elegido.

| Status | `error` |
|---|---|
| 400 | `Solo se puede iniciar foco en bloques de hoy`, `Con un preset fijo no se envían minutos`, `El preset debe ser uno de: CLASSIC, DEEP_2, DEEP_3, CUSTOM`, límites de minutos, `JSON inválido` |
| 404 | `Bloque no encontrado` |
| 409 | `Ya hay una sesión de foco en curso`, `Este día ya está cerrado y no se puede editar.` |
| 500 | `Error al iniciar la sesión de foco` |

### `PATCH /api/focus/sessions/[id]`

Cuerpo: `{ "action": "pause" | "resume" | "finish" | "abandon" | "skipBreak" }`.
`200 { "session": FocusSessionDto }`.

| Status | `error` |
|---|---|
| 400 | `Acción inválida`, `JSON inválido` |
| 404 | `Sesión no encontrada` |
| 409 | `Solo se puede pausar mientras se trabaja`, `La sesión no está en pausa`, `Solo se puede terminar mientras se trabaja`, `Solo se puede abandonar mientras se trabaja`, `La sesión no está en descanso`, `La sesión ya terminó` |
| 500 | `Error al actualizar la sesión de foco` |

## Biblioteca

Tres listas independientes: libros, entertainment y resources. Las tres
funcionan igual:

- `GET` devuelve la lista completa, de la fila más antigua a la más nueva.
- `POST` responde `201` con la fila creada. Repetirlo crea otra fila: no hay
  control de duplicados.
- `PATCH` acepta cualquier subconjunto de los campos, al menos uno, y responde
  `200` con la fila completa. Se puede repetir sin riesgo.
- `DELETE` responde `200 { "ok": true }`. Repetirlo es `404`.
- `rating` es un entero de 0 a 10, o `null` si no tiene. Mandar `null` lo quita.
- A los textos se les recortan los espacios de los extremos.

`type` es una clave; el nombre en pantalla lo pone la app:

| Lista | `type` | Nombre |
|---|---|---|
| Entertainment | `SERIES` | Serie |
| Entertainment | `MOVIE` | Película |
| Entertainment | `ANIME` | Anime |
| Entertainment | `MANGA` | Manga |
| Entertainment | `OTHER` | Otro |
| Resources | `STUDY` | Estudio |
| Resources | `GUIDE` | Guía |
| Resources | `ARTICLE` | Artículo |
| Resources | `OTHER` | Otro |

### `GET /api/library/books`

```json
{
  "books": [
    { "id": 3, "title": "Deep Work", "author": "Cal Newport", "read": true, "rating": 8 }
  ]
}
```

`author` es `""` si no se anotó. Error: `500 Error al leer los libros`.

### `POST /api/library/books`

| Campo | Tipo | Notas |
|---|---|---|
| `title` | string | Obligatorio, 1–200 caracteres |
| `author` | string | Opcional, hasta 200 caracteres; por defecto `""` |
| `read` | boolean | Opcional; por defecto `false` |
| `rating` | int o `null` | Opcional; por defecto `null` |

`201` + el libro.

| Status | `error` |
|---|---|
| 400 | `El título debe ser texto`, `El título no puede estar vacío`, `El título no puede superar 200 caracteres`, `El autor debe ser texto`, `El autor no puede superar 200 caracteres`, `Leído debe ser verdadero o falso`, `El rating debe ser un entero de 0 a 10`, `JSON inválido` |
| 500 | `Error al añadir el libro` |

### `PATCH /api/library/books/[id]`

Los campos de `POST`, todos opcionales. `200` + el libro.

| Status | `error` |
|---|---|
| 400 | `No hay cambios que guardar`, los de `POST`, `JSON inválido` |
| 404 | `Libro no encontrado` |
| 500 | `Error al guardar el libro` |

### `DELETE /api/library/books/[id]`

| Status | `error` |
|---|---|
| 404 | `Libro no encontrado` |
| 500 | `Error al eliminar el libro` |

### `GET /api/library/entertainment`

```json
{
  "entertainment": [
    {
      "id": 4, "title": "Dark", "type": "SERIES", "watched": true, "rating": 9,
      "opinion": "Buenísima.\nVerla dos veces."
    }
  ]
}
```

`opinion` conserva sus saltos de línea y es `""` si no hay. Error:
`500 Error al leer la lista`.

### `POST /api/library/entertainment`

| Campo | Tipo | Notas |
|---|---|---|
| `title` | string | Obligatorio, 1–200 caracteres |
| `type` | clave | Obligatorio: `SERIES`, `MOVIE`, `ANIME`, `MANGA`, `OTHER` |
| `watched` | boolean | Opcional; por defecto `false` |
| `rating` | int o `null` | Opcional; por defecto `null` |
| `opinion` | string | Opcional, hasta 2000 caracteres; por defecto `""` |

`201` + la fila.

| Status | `error` |
|---|---|
| 400 | `El título debe ser texto`, `El título no puede estar vacío`, `El título no puede superar 200 caracteres`, `Tipo inválido`, `Vista debe ser verdadero o falso`, `El rating debe ser un entero de 0 a 10`, `La opinión debe ser texto`, `La opinión no puede superar 2000 caracteres`, `JSON inválido` |
| 500 | `Error al añadir el título` |

### `PATCH /api/library/entertainment/[id]`

Los campos de `POST`, todos opcionales. `200` + la fila.

| Status | `error` |
|---|---|
| 400 | `No hay cambios que guardar`, los de `POST`, `JSON inválido` |
| 404 | `Título no encontrado` |
| 500 | `Error al guardar el título` |

### `DELETE /api/library/entertainment/[id]`

| Status | `error` |
|---|---|
| 404 | `Título no encontrado` |
| 500 | `Error al eliminar el título` |

### `GET /api/library/resources`

```json
{
  "resources": [
    { "id": 3, "link": "https://nextjs.org/docs", "type": "GUIDE" }
  ]
}
```

Error: `500 Error al leer los links`.

### `POST /api/library/resources`

| Campo | Tipo | Notas |
|---|---|---|
| `link` | string | Obligatorio, hasta 2048 caracteres, sin espacios |
| `type` | clave | Obligatorio: `STUDY`, `GUIDE`, `ARTICLE`, `OTHER` |

`201` + la fila. Un link sin `http://` o `https://` se rechaza, no se
completa. Se permiten links repetidos.

| Status | `error` |
|---|---|
| 400 | `El link debe ser texto`, `El link no puede estar vacío`, `El link no puede superar 2048 caracteres`, `El link debe ser una dirección http:// o https://`, `Tipo inválido`, `JSON inválido` |
| 500 | `Error al añadir el link` |

### `PATCH /api/library/resources/[id]`

Los campos de `POST`, todos opcionales. `200` + la fila.

| Status | `error` |
|---|---|
| 400 | `No hay cambios que guardar`, los de `POST`, `JSON inválido` |
| 404 | `Link no encontrado` |
| 500 | `Error al guardar el link` |

### `DELETE /api/library/resources/[id]`

| Status | `error` |
|---|---|
| 404 | `Link no encontrado` |
| 500 | `Error al eliminar el link` |

## Días pasados

### `GET /api/days`

Los días con plan de cualquier rango, pasados o no. La app Android no usa
esta ruta desde la versión 1.5, que quitó la pantalla Historial; queda aquí
como referencia. La usan el foco de la web y los clientes con `API_READ_TOKEN`.

| Parámetro | Notas |
|---|---|
| `from`, `to` | `YYYY-MM-DD`, obligatorios, uno de cada; rango de 120 días como máximo |

```json
{
  "days": [
    {
      "date": "2026-12-09",
      "blocks": [{ "startTime": "06:30", "activity": "Wake up", "completed": true, "tag": null }],
      "miscTasks": ["Llamar al banco"],
      "focusSessions": [
        {
          "id": 87, "preset": "CLASSIC", "status": "COMPLETED", "blockCount": 1,
          "workMinutes": 25, "breakMinutes": 5,
          "startedAt": "2026-12-09T15:00:00.000Z", "endedAt": "2026-12-09T15:30:00.000Z",
          "breakSkipped": false, "actualWorkSeconds": 1500
        }
      ]
    }
  ]
}
```

Solo aparecen los días con plan, del más viejo al más nuevo.

| Status | `error` |
|---|---|
| 400 | `Indica una sola fecha en from y en to`, `Las fechas deben tener el formato AAAA-MM-DD`, `from no puede ser posterior a to`, `El rango no puede superar 120 días` |
| 500 | `Error al leer los días` |

## Ajustes

Los `PUT` responden `400 { "error", "field" }` con el campo rechazado.

### `GET /api/appearance`

`200 { "background": "#0a0a0c", "foreground": "#f8fafc", "accent": "#38bdf8" }`
(minúsculas). La app arma su tema con estos tres colores.

### `PUT /api/appearance`

Los tres colores, nada más: `{ "background", "foreground", "accent" }` en
`#rrggbb`. `200` con la paleta guardada.

| Status | `error` |
|---|---|
| 400 | `Color inválido: usa #rrggbb` (con `field`), `JSON inválido` (`field: null`), campo desconocido |
| 500 | `Error al guardar la paleta` |

### `GET /api/fitness/settings`

```json
{
  "restCompoundMainSec": 180,
  "restCompoundSecondarySec": 150,
  "restIsolationSec": 90,
  "restSmallSec": 60,
  "loadStepBarbellKg": 2.5,
  "loadStepDumbbellKg": 2,
  "loadStepMachineKg": 5,
  "loadStepCableKg": 2.5,
  "returnAfterDays": 10,
  "barWeightKg": 20,
  "plateSizesKg": [25, 20, 15, 10, 5, 2.5, 1.25],
  "sessionWarnMin": 75
}
```

Error: `500 Error al leer los ajustes`.

### `PUT /api/fitness/settings`

Cualquier subconjunto de los campos de arriba (al menos uno; un campo
desconocido es `400`). `200` con todos los ajustes. Los valores del ejemplo
de `GET` son los de fábrica.

| Campo | Rango |
|---|---|
| `rest*Sec` | entero 0–900 |
| `loadStep*Kg` | 0.25–50, múltiplo de 0.25 |
| `returnAfterDays` | entero 1–90 |
| `barWeightKg` | 1–50, múltiplo de 0.25 |
| `plateSizesKg` | 1–10 valores de 0.25–50, múltiplos de 0.25, sin repetir |
| `sessionWarnMin` | entero 20–240 |

Errores: `400` (`No hay cambios` y los mensajes de cada rango, con `field`),
`500 Error al guardar los ajustes`.

### `GET /api/notifications/settings`

`200 { "blockLeadMin": 5, "mutedTags": [], "timeZone": "America/Guayaquil" }`.
Error: `500 Error al leer los ajustes de avisos`.

En Android, los avisos de bloque son locales: la app lee `blockLeadMin`
(minutos antes del bloque, 0 = al empezar) y `mutedTags` (etiquetas sin
aviso) para programar sus alarmas. `timeZone` solo lo usa el Web Push del
servidor.

### `PUT /api/notifications/settings`

Cualquier subconjunto: `blockLeadMin` (entero 0–60), `mutedTags` (etiquetas
sin repetir), `timeZone` (zona IANA). `200` con los ajustes. Guardar también
reprograma los Web Push de la web.

| Status | `error` |
|---|---|
| 400 | `No hay cambios`, `La antelación va de 0 a 60 min`, `Etiqueta desconocida`, `Hay etiquetas repetidas`, `Zona horaria desconocida` (con `field`), `JSON inválido` |
| 500 | `Error al guardar los ajustes de avisos` |

## Tiempo de uso

Totales diarios del celular y de la PC (ActivityWatch) por app y categoría,
hoy y los 7 días anteriores. Cada dispositivo se guarda y se muestra por
separado, sin suma. Nunca hay títulos de ventana ni URLs.

- **Quién llama:** la sesión abre las cuatro rutas. La PC usa
  `Authorization: Bearer <USAGE_PC_TOKEN>`, que solo abre
  `PUT /api/usage/days/[date]/pc` y `PUT /api/usage/rules`; con ese token,
  cualquier otra ruta o método responde 401.
- **La fecha la manda el que mide:** `date` es el día del calendario en que
  midió (`YYYY-MM-DD` en America/Guayaquil). El servidor la acepta solo entre
  hoy − 7 y hoy, con su propio reloj.
- **Reemplazo completo:** cada subida trae el día entero y reemplaza lo
  guardado de ese dispositivo y ese día, sin sumar.
- **Gana la medición más nueva:** si lo guardado tiene un `measuredAt` más
  nuevo, la subida no lo pisa y responde `200` con `stored: false`. Con el
  mismo `measuredAt`, vuelve a guardar. Reintentar es seguro.
- **Subir solo si cambió:** el cliente compara una huella local del día (sin
  `measuredAt`) con la de su última subida con éxito; el servidor no lo
  detecta.
- Los segundos son enteros de 0 a 86 400. Los campos desconocidos se
  ignoran.

### `PUT /api/usage/days/[date]/[device]`

`device` es `phone` o `pc`.

```json
{
  "measuredAt": "2026-12-16T22:41:05.000Z",
  "totalSeconds": 8521,
  "unlocks": 47,
  "apps": [{ "name": "YouTube", "seconds": 3100 }],
  "categories": [{ "path": ["Media", "Video"], "seconds": 3100 }]
}
```

- `measuredAt`: ISO 8601 con zona; no antes de la medianoche de `date` en
  Guayaquil ni después de ahora + 5 min.
- `unlocks`: entero de 0 a 10 000 o `null` (solo `phone`; con `pc`, `null` u
  omitido).
- `apps`: hasta 500; `name` de 1 a 200 caracteres.
- `categories`: hasta 500; `path` de 1 a 10 partes de 1 a 100 caracteres.

`200`:

```json
{ "date": "2026-12-16", "device": "phone", "stored": true, "updatedAt": "2026-12-16T22:41:06.120Z" }
```

`updatedAt` es el de la fila guardada (la anterior si `stored: false`).

| Status | `error` (con `field`) |
|---|---|
| 400 | `Fecha inválida`, `Fecha fuera de rango` (`date`); `Dispositivo inválido` (`device`); `JSON inválido`, `Cuerpo inválido` (`null`); `measuredAt inválido`, `measuredAt fuera de rango`; `Segundos inválidos`; `Apps inválidas`, `Demasiadas apps`, `Nombre de app inválido`; `Categorías inválidas`, `Demasiadas categorías`, `Categoría inválida`; `Desbloqueos inválidos`, `Desbloqueos solo aplica al celular` |
| 401 | Sin sesión, o `USAGE_PC_TOKEN` con `phone` |
| 500 | `Error al guardar el uso` |

### `GET /api/usage/days/[date]`

Solo sesión. `date` es `today` o una fecha de hoy − 7 a hoy.

```json
{
  "date": "2026-12-16",
  "today": "2026-12-16",
  "serverNow": "2026-12-16T22:43:00.000Z",
  "phone": {
    "totalSeconds": 8521,
    "unlocks": 47,
    "apps": [{ "name": "YouTube", "seconds": 3100 }],
    "categories": [{ "path": ["Media", "Video"], "seconds": 3100 }],
    "measuredAt": "2026-12-16T22:41:05.000Z",
    "updatedAt": "2026-12-16T22:41:06.120Z"
  },
  "pc": null
}
```

- `apps` y `categories` van ordenados de mayor a menor.
- Un dispositivo sin datos ese día es `null`.
- `serverNow` sirve para el "actualizado hace N min".

| Status | `error` |
|---|---|
| 400 | `Fecha inválida`, `Fecha fuera de rango` |
| 500 | `Error al leer el uso` |

### `PUT /api/usage/rules`

Sesión o `USAGE_PC_TOKEN`. Reemplaza las reglas de categorías de la PC, para
que el celular clasifique con las mismas: las de ActivityWatch y, al final, las
de apps de Kairos (con la misma profundidad gana la última). Las de sitios y
videos se aplican solo en la PC. La web muestra `Media` como "Games /
Distract" y `Uncategorized` como "Sin categoría"; los nombres guardados no
cambian.

```json
{ "rules": [{ "path": ["Work", "Programming"], "regex": "GitHub|Stack Overflow", "ignoreCase": true }] }
```

- De 1 a 300 reglas; `path` igual que en las categorías; `regex` de 1 a 500
  caracteres; `ignoreCase` booleano obligatorio.
- El servidor no compila las expresiones: el que las usa salta las
  inválidas.

`200 { "rules": [...], "updatedAt": "2026-12-16T22:41:06.120Z" }`.

| Status | `error` (con `field`) |
|---|---|
| 400 | `Debe haber de 1 a 300 reglas`, `Regla inválida`, `Categoría inválida` (`rules`); `JSON inválido`, `Cuerpo inválido` (`null`) |
| 401 | Sin sesión ni `USAGE_PC_TOKEN` |
| 500 | `Error al guardar las reglas` |

### `GET /api/usage/rules`

Solo sesión.

```json
{
  "rules": [{ "path": ["Work", "Programming"], "regex": "GitHub|Stack Overflow", "ignoreCase": false }],
  "source": "pc",
  "updatedAt": "2026-12-16T22:41:06.120Z"
}
```

Sin reglas subidas, devuelve las reglas por defecto de ActivityWatch con
`"source": "default"` y `"updatedAt": null`.

| Status | `error` |
|---|---|
| 500 | `Error al leer las reglas` |
