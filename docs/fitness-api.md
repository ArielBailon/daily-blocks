# API de lectura de Fitness

API de solo lectura con el historial de entrenamiento y peso, pensada para
consultar el progreso desde otra herramienta (por ejemplo, un agente que
analice los datos).

- Referencia interactiva: `/docs` (pide la sesión de la app), generada desde
  `src/lib/openapi/`. Su documento OpenAPI 3.1 está en `/api/openapi.json`.
- Prefijo: `/api/v1/fitness`
- Solo `GET`.
- Autenticación: cabecera `Authorization: Bearer <API_READ_TOKEN>` (variable de
  entorno de la app; si no está definida, el acceso por token está apagado). En
  el navegador también vale la sesión de `/login`. Sin credenciales válidas
  responde `401 { "error": "No autorizado" }`. El token solo sirve para `GET`
  aquí y en `GET /api/days` y `GET /api/arc/stats`; con él no se puede escribir.
- No se envían cabeceras CORS, así que los navegadores de otros orígenes no
  pueden leerla; se consume desde un servidor o un cliente HTTP.

```bash
curl -H "Authorization: Bearer $API_READ_TOKEN" https://<tu-app>/api/v1/fitness/summary
```
- Respuestas en JSON. Errores: `{ "error": "mensaje en español" }` con `400`
  (parámetros inválidos), `404` (ejercicio inexistente) o `500`.

## Convenciones

- **Fechas de calendario** (`date`, `from`, `to`, `week`): `YYYY-MM-DD` en la
  zona America/Guayaquil. No dependen de UTC.
- **Marcas de tiempo** (`startedAt`, `finishedAt`): ISO 8601 en UTC.
- **Pesos**: kg, como número. `weightKg: 0` en una serie significa peso corporal.
- **Semana**: lunes a domingo.
- **e1RM**: estimación de 1RM con Epley, `peso × (1 + reps / 30)`.
- **Valores sin datos**: se devuelven como `null` (por ejemplo, sin registros de
  peso no se inventa un valor).
- **Series**: solo se incluyen series completadas, de sesiones terminadas
  (`COMPLETED`), salvo en `volume`, que también cuenta la sesión en curso.

## Resumen

`GET /api/v1/fitness/summary`

Estado actual del peso y del entrenamiento. Sin parámetros.

```bash
curl https://<tu-dominio>/api/v1/fitness/summary
```

```json
{
  "asOf": "2026-10-30",
  "bodyWeight": { "currentKg": 76.1, "lastEntryDate": "2026-10-30" },
  "goal": {
    "startKg": 80,
    "goalLowKg": 69,
    "goalHighKg": 70,
    "targetRateKgPerWeek": 0.5,
    "phase": "CUT",
    "startedOn": "2026-10-30"
  },
  "remainingKg": 6.1,
  "pace": { "last2WeeksKgPerWeek": -0.5, "last4WeeksKgPerWeek": -0.48 },
  "projection": {
    "atTargetRate": { "weeks": 14, "arrivalDate": "2027-01-31" },
    "atCurrentPace": { "weeks": 14, "arrivalDate": "2027-02-04" },
    "targetKg": 69.5
  },
  "streakDays": 1,
  "sessions": { "thisWeek": 1, "total": 2 },
  "topPRs": [
    {
      "exercise": "press-inclinado-barra",
      "name": "Press inclinado con barra",
      "weightKg": 62.5,
      "reps": 8,
      "e1rm": 79.17,
      "date": "2026-10-30"
    }
  ],
  "adherence": { "windowWeeks": 4, "scheduled": 20, "done": 2, "ratio": 0.1, "extraSessions": 0 },
  "deload": { "kind": "scheduled", "startDate": "2026-12-07", "endDate": "2026-12-13" }
}
```

- `remainingKg`: kg hasta el borde de la meta (`goalHighKg` en CUT, `goalLowKg`
  en BULK); `0` si ya está dentro.
- `pace.*KgPerWeek`: cambio promedio por semana entre el primer y el último
  registro de la ventana. Negativo es bajar. `null` si hay menos de dos
  registros en días distintos.
- `projection.atTargetRate`: semanas (redondeadas hacia arriba) y fecha de
  llegada al punto medio de la meta (`targetKg`) al ritmo objetivo.
  `atCurrentPace` usa el ritmo real de 4 semanas y es `null` si el ritmo va en
  contra de la meta. `projection` es `null` sin registros de peso.
- `streakDays`: días de entreno consecutivos. Los días programados (lun, mar,
  mié, vie, sáb) sin sesión cortan la racha, los de descanso no, y hoy sin
  entrenar todavía no corta.
- `topPRs`: hasta 5 ejercicios con mejor e1RM histórico.
- `adherence`: en las últimas 4 semanas, `scheduled` son los días programados,
  `done` los que tuvieron sesión y `ratio` es `done / scheduled`.
  `extraSessions` cuenta sesiones en días de descanso. Hoy solo cuenta como
  programado si ya tiene sesión.
- `deload`: semana de descarga (lunes a domingo). Uno de:
  - `{ "kind": "none" }`: no hay ninguna ni se sugiere.
  - `{ "kind": "suggest", "reasons": [...], "startDate" }`: la app sugiere una
    para la semana que empieza en `startDate` (3 o más ejercicios `STALLED`,
    estado medio de 2 o menos en 14 días, dolor de codo mayor a 3/10 en 14
    días, o 6 semanas con 3 o más sesiones desde la última descarga). Nunca se
    programa sola. No hay sugerencia mientras haya una
    programada o en curso, ni en los 21 días siguientes a la última.
  - `{ "kind": "scheduled" | "running", "startDate", "endDate" }`: programada
    o en curso. Esa semana cada sesión tiene la mitad de series y −10 % de peso.

## Sesiones

`GET /api/v1/fitness/sessions?from=YYYY-MM-DD&to=YYYY-MM-DD`

Sesiones terminadas con sus ejercicios y series, en orden cronológico.

| Parámetro | Descripción |
|---|---|
| `from` | Opcional. Por defecto, 30 días antes de `to`. |
| `to` | Opcional. Por defecto, hoy. |

El rango no puede superar 366 días.

```bash
curl "https://<tu-dominio>/api/v1/fitness/sessions?from=2026-10-19&to=2026-10-30"
```

```json
{
  "from": "2026-10-19",
  "to": "2026-10-30",
  "sessions": [
    {
      "id": 12,
      "date": "2026-10-23",
      "name": "Vie · Upper",
      "startedAt": "2026-10-30T18:23:58.822Z",
      "finishedAt": "2026-10-30T18:24:07.294Z",
      "durationMin": 1,
      "cardioDone": true,
      "walk": { "inclinePct": 10, "speedKmh": 5.5, "distanceKm": 2.1, "durationMin": 20 },
      "readiness": { "sleep": 3, "energy": 4, "pain": 1 },
      "returnSession": null,
      "elbowPain": 2,
      "deload": false,
      "tonnageKg": 1420,
      "exercises": [
        {
          "exercise": "press-inclinado-barra",
          "name": "Press inclinado con barra",
          "target": "3 × 8–10 · RIR 2",
          "params": { "repMin": 8, "repMax": 10, "targetRir": 2 },
          "replacedFrom": null,
          "isPR": false,
          "bestSet": { "weightKg": 60, "reps": 8, "e1rm": 76 },
          "sets": [
            { "setNumber": 1, "weightKg": 60, "reps": 8, "rir": 2, "restSec": null },
            { "setNumber": 2, "weightKg": 60, "reps": 8, "rir": 2, "restSec": 172 },
            { "setNumber": 3, "weightKg": 57.5, "reps": 8, "rir": 1, "restSec": 185 }
          ]
        }
      ]
    }
  ]
}
```

`isPR` es `true` cuando la mejor serie superó el e1RM máximo previo de ese
ejercicio. La primera vez que se hace un ejercicio nunca es PR.

- `cardioDone`: `true` si se marcó la caminata post-sesión como hecha.
- `walk`: métricas de la caminata post-sesión: `inclinePct` (0–30 %, pasos de
  0.5), `speedKmh` (0.5–20 km/h, pasos de 0.1), `distanceKm` (0–50 km, pasos
  de 0.01) y `durationMin` (1–180). Cada una es `null` si no se registró. Una
  sesión nueva las precarga de la última caminata hecha, así que pueden tener
  valor aunque `cardioDone` sea `false`.
- `readiness`: check de estado al empezar, cada valor de 1 a 5. En `sleep` y
  `energy` 5 es lo mejor; en `pain` 1 es sin dolor y 5 lo peor. `null` si no
  se registró.
- `returnSession`: `1`, `2` o `3` si la sesión fue de retorno tras un parón (o
  activado a mano); `null` si no.
- `elbowPain`: dolor de codo de 0 a 10, preguntado al terminar si la sesión
  tenía ejercicios `PROTECTED`; `null` si no se preguntó o se omitió.
- `deload`: `true` si la fecha cae en una semana de descarga.
- `tonnageKg`: Σ kg × reps de las series completadas, redondeado al kg. Las
  series con peso corporal (`0`) no suman.
- `params`: rango de reps y RIR objetivo del día para ese ejercicio, tal como
  estaban al empezar la sesión. `null` en sesiones anteriores a que existieran.
- `replacedFrom`: slug del ejercicio original cuando se sustituyó por máquina
  ocupada; `null` si no.
- `rir`: repeticiones en reserva tras la serie, de 0 a 3 (`3` es "3+"); `null`
  si no se registró.
- `restSec`: segundos de descanso medidos antes de esa serie; `null` sin dato.

## Peso corporal

`GET /api/v1/fitness/bodyweight?from=YYYY-MM-DD&to=YYYY-MM-DD`

| Parámetro | Descripción |
|---|---|
| `from` | Opcional. Por defecto, 90 días antes de `to`. |
| `to` | Opcional. Por defecto, hoy. |

```bash
curl "https://<tu-dominio>/api/v1/fitness/bodyweight?from=2026-10-01"
```

```json
{
  "from": "2026-10-01",
  "to": "2026-10-30",
  "entries": [
    { "date": "2026-10-02", "kg": 78 },
    { "date": "2026-10-16", "kg": 77.1 },
    { "date": "2026-10-23", "kg": 76.7 },
    { "date": "2026-10-30", "kg": 76.1 }
  ]
}
```

Orden cronológico, un registro por fecha, hasta 500 entradas.

## Volumen semanal

`GET /api/v1/fitness/volume?week=YYYY-MM-DD`

| Parámetro | Descripción |
|---|---|
| `week` | Opcional. Cualquier fecha; se normaliza al lunes de su semana. Por defecto, la semana actual. |

```bash
curl "https://<tu-dominio>/api/v1/fitness/volume?week=2026-10-26"
```

```json
{
  "week": "2026-10-26",
  "weekEnd": "2026-11-01",
  "muscles": [
    {
      "key": "pecho",
      "label": "Pecho",
      "done": 6,
      "planned": 15,
      "mev": 8,
      "mavLow": 12,
      "mavHigh": 20,
      "status": "below_mev"
    }
  ]
}
```

- `done`: series completadas en la semana. Una serie directa cuenta 1 y una
  indirecta 0.5. Incluye la sesión en curso y excluye las descartadas.
- `planned`: series semanales de la rutina para ese músculo.
- `status`: `below_mev` si `done < mev`, `above_mav` si `done > mavHigh`, y
  `in_mav` en cualquier otro caso (entre `mev` y `mavHigh`).
- Hay un elemento por cada uno de los 14 grupos musculares.

## Progresión de un ejercicio

`GET /api/v1/fitness/progression?exercise=<slug>&limit=N`

| Parámetro | Descripción |
|---|---|
| `exercise` | Obligatorio. Slug del ejercicio (se obtiene de `routine` o `sessions`). |
| `limit` | Opcional. Últimas N sesiones, de 1 a 200. Por defecto, 20. |

```bash
curl "https://<tu-dominio>/api/v1/fitness/progression?exercise=press-inclinado-barra&limit=5"
```

```json
{
  "exercise": {
    "slug": "press-inclinado-barra",
    "name": "Press inclinado con barra",
    "muscles": { "pecho": 1, "triceps": 0.5, "deltFront": 0.5 }
  },
  "sessions": [
    {
      "date": "2026-10-23",
      "bestSet": { "weightKg": 60, "reps": 8 },
      "e1rm": 76,
      "maxWeightKg": 60
    },
    {
      "date": "2026-10-30",
      "bestSet": { "weightKg": 62.5, "reps": 8 },
      "e1rm": 79.17,
      "maxWeightKg": 62.5
    }
  ]
}
```

Una entrada por sesión, en orden cronológico. `bestSet` es la serie con mayor
e1RM y `maxWeightKg` el mayor peso de la sesión. Un ejercicio sin sesiones
devuelve `sessions: []`; un slug inexistente devuelve `404`.

## Rutina

`GET /api/v1/fitness/routine`

Rutina vigente con sus puntos de referencia de volumen. Sin parámetros.

```bash
curl https://<tu-dominio>/api/v1/fitness/routine
```

```json
{
  "days": [
    {
      "key": "push",
      "label": "Lun · Push",
      "subtitle": "Pecho · hombro · tríceps",
      "dayOfWeek": 1,
      "exercises": [
        {
          "order": 1,
          "exercise": "press-inclinado-barra",
          "name": "Press inclinado con barra",
          "sets": 3,
          "reps": "8",
          "rir": 2,
          "note": null,
          "muscles": { "pecho": 1, "triceps": 0.5, "deltFront": 0.5 },
          "repMin": 8,
          "repMax": 10,
          "progressionSpeed": "NORMAL",
          "category": "COMPOUND_MAIN",
          "equipment": "BARBELL",
          "restSec": 180,
          "loadStepKg": 2.5,
          "substitutes": []
        }
      ],
      "warmup": ["Muñecas + codos + antebrazos"],
      "cooldown": ["Pectoral"]
    }
  ],
  "restDays": [4, 7],
  "landmarks": [
    {
      "key": "pecho",
      "label": "Pecho",
      "mev": 8,
      "mavLow": 12,
      "mavHigh": 20,
      "plannedSetsPerWeek": 15
    }
  ]
}
```

- `dayOfWeek` y `restDays`: 1 es lunes y 7 domingo.
- `muscles`: `1` es músculo directo y `0.5` indirecto.
- `reps` es texto porque puede ser un rango (`"8–10"`).
- `landmarks`: MEV (mínimo efectivo) y rango MAV (volumen adaptativo máximo),
  en series por semana.
- `repMin` / `repMax`: rango de doble progresión de ese día (`null` si `reps`
  no es un rango que se pueda interpretar).
- `progressionSpeed`: `FAST`, `NORMAL`, `SLOW` o `PROTECTED` (cuida el codo:
  más conservador y con regla de dolor de codo).
- `category`: `COMPOUND_MAIN`, `COMPOUND_SECONDARY`, `ISOLATION`, `SMALL` o
  `null`. `equipment`: `BARBELL`, `DUMBBELL`, `MACHINE`, `CABLE`,
  `BODYWEIGHT` o `null`.
- `restSec` y `loadStepKg`: descanso y escalón de carga efectivos (el del
  ejercicio o, si no tiene, el valor por defecto de ajustes). `loadStepKg` es
  `null` para peso corporal.
- `substitutes`: slugs de los sustitutos definidos para ese ejercicio.

## Estado de progresión

`GET /api/v1/fitness/progression-status`

Qué sugeriría el motor de doble progresión para la próxima sesión de cada
ejercicio de la rutina, y el estado de la semana de descarga. Sin parámetros.

```bash
curl https://<tu-dominio>/api/v1/fitness/progression-status
```

```json
{
  "asOf": "2026-12-01",
  "deload": { "kind": "none" },
  "exercises": [
    {
      "exercise": "press-inclinado-barra",
      "name": "Press inclinado con barra",
      "progressionSpeed": "NORMAL",
      "params": { "repMin": 8, "repMax": 10, "targetRir": 2, "loadStepKg": 2.5, "plannedSets": 3 },
      "lastSession": {
        "date": "2026-11-28",
        "sets": [
          { "weightKg": 60, "reps": 10, "rir": 2 },
          { "weightKg": 60, "reps": 10, "rir": 2 },
          { "weightKg": 60, "reps": 10, "rir": 1 }
        ]
      },
      "suggestion": {
        "status": "UP_WEIGHT",
        "sets": [
          { "weightKg": 62.5, "reps": 8 },
          { "weightKg": 62.5, "reps": 8 },
          { "weightKg": 62.5, "reps": 8 }
        ],
        "reason": "Tope del rango con 60 kg: sube a 62.5 kg y vuelve a 8 reps."
      }
    }
  ]
}
```

- Un elemento por ejercicio de la rutina, en el orden de la rutina. Si un
  ejercicio aparece en varios días, se usan los parámetros del primero.
- `params`: rango, RIR objetivo, escalón de carga y series planificadas de la
  rutina.
- `lastSession`: la última sesión terminada con series de ese ejercicio;
  `null` si nunca se hizo.
- `suggestion.status`:
  - `UP_WEIGHT`: subir peso y volver al mínimo del rango.
  - `ADD_REP`: mismo peso, una rep más por serie.
  - `HOLD`: repetir (primera vez, una sola sesión registrada, falta una
    sesión en el tope, por debajo del rango, etc.). Con una sola sesión nunca
    hay progresión: empieza con 2.
  - `DELOAD_LOAD`: bajar el peso un 10 % (dos sesiones seguidas por debajo del
    rango).
  - `STALLED`: sin mejora del e1RM en 5 sesiones.
- `suggestion.sets[].weightKg` es `null` la primera vez (sin peso de
  referencia).
- La sugerencia **no** aplica los ajustes del día (check de estado, retorno,
  dolor de codo ni semana de descarga): dependen de cómo empiece esa sesión.
  Usa `deload` para saber si hay una descarga en curso o programada.
- Las sesiones hechas en una semana de descarga no cuentan para la sugerencia,
  que sigue desde el peso anterior. `lastSession` sí puede ser una de ellas.
