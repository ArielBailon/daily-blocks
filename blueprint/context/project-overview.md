# daily-blocks - Project Overview

<!-- blueprint:source-hash 13b757111a62fcab2e0980e23865c33f700099bc5f10d69fc091828b77c804bc -->

> A personal day planner that splits the day into 30-minute blocks, each with
> a free-text activity, an optional tag and a completion checkbox, keeps an
> immutable, browsable history of each day, and adds a Winter Arc challenge,
> workout tracking and Pomodoro focus sessions on top.

## Problem

Manually rewriting a Deep-Work-style time-block schedule every day is
repetitive, and there's no record of how much of each day's plan actually got
done.

## Users

Personal use only (Ariel). Single user, no multi-tenancy, no roles or
accounts. A single-password login (signed session cookie, 30a) protects
everything; the read API also accepts a Bearer `API_READ_TOKEN` for the user's
personal fitness agent. From 41 on there is a second client: the native
Android app **Kairos** (separate repo `kairos-android`, Kotlin + Compose),
which uses this same backend with a Bearer session token obtained with the
same password. The contract between the repos is `docs/mobile-api.md`. From
46 the PC uploads usage totals with `USAGE_PC_TOKEN`, which can only upload. Open
source, one instance per user. Mobile is the primary surface for the daily
view and the gym.

## Usage model

- One user per instance; no multi-tenancy (explicit non-requirement).
- Every default must be configurable (per exercise or in `/ajustes`), never
  hard-coded.
- Migrations are additive with nullable fields and safe defaults; old workout
  sessions without the new data must keep working.
- Business logic lives in `src/lib/fitness/` and `src/lib/notifications/` as
  pure functions with tests; UI and route handlers only orchestrate.
- `/api/*` has two clients (web and Android): every change must be additive
  or keep the previous shape until both apps update.
- Usage time (46) stores daily totals per app and category only, never window
  titles or URLs.
- Out of scope: iOS, automatic warm-up sets, Firebase SDK or accounts,
  local-first/Capacitor, an in-app routine editor (on hold). The Android app
  itself is planned and built in its own repo.

## Features

Features 1-46 are built (no 36 or 39); 47 (gym warm-up and cool-down
checklist, 47a-47d) is planned. 30-35 are the Workout Engine master
plan. 1-10 were the original template-based checklist;
11-16 moved the app to the block planner and retired the template model. The
headline is **"Hoy" as block planning (13)**. 17 made the app installable.
18-21 add the **Winter Arc**: a 90-day challenge measured only from block tags
and checks. 22 adds **Fitness**. 23-26 add the **Pomodoro**: focus sessions
that live inside the blocks and mark them done automatically. 27-29 add
**ActivityWatch**, read by the browser straight from the local ActivityWatch
server; from 46 only its daily totals per app and category are stored.

The 2026-11-25 fix retired 14 and 25, turned 28 into a whole-day panel and
removed the Ahora half of 29.

1-2. **Layout and Prisma schema** - app shell and original models.
3-7, 9, 10. Template CRUD, weekday recurrence, default template, automatic
   generation, checklist view, manual edit, history view - *retired in 16 or
   replaced by 13/15.*
8. **Day close-out** - past days become an immutable snapshot and can't be
   edited. *Still applies.*
11. **Global dark theme** - *superseded by 38.*
12. **Block day model** - `DailyPlan` gains start/end time and a misc-tasks
    list; new `Block` model. Additive migration.
13. **Block planning in "Hoy"** *(headline)* - date (today or future) and
    start/end (`:00`/`:30`). "Generar día" builds 30-minute blocks, both
    ends included, keeping what's written and confirming before deleting
    blocks with text outside the range; "Vaciar" clears after confirmation.
    Free-text activity and auto-saved checkbox, disabled on future days.
14. **Tareas varias** - *retired 2026-11-25.* No panel or save route; the
    `miscTasks` column and its field in `GET /api/days` stay.
15. **History by date** - pick a past date and see its blocks and checks
    read-only.
16. **Retire templates and the old model** - dropped Template, TemplateTask,
    TemplateRecurrence and DailyTask with their data.
17. **Installable app (PWA)** - `src/app/manifest.ts` (`standalone`) and a
    minimal `public/sw.js` that only serves `/offline.html` when a
    navigation fails. No offline reading or editing.
18. **Etiquetas de bloque** - optional tag per block, chosen in "Hoy" with a
    compact auto-saved selector; read-only in Historial.
19. **Bloques por defecto al generar el día** - "Generar día" preloads a
    routine by weekday only into empty blocks inside the range. Default range
    06:30-23:30 every day.
20. **Motor de reglas y vista Winter Arc** - 20a: tag and routine adjustments
    (APPLY -> JOB_HUNTING; INTERVIEW, LINKEDIN, BED removed). 20b: pure rule
    engine. Daily: DEEP (Mon-Sat, 8 checked blocks in runs of 2+) and
    SCREENS_OFF (every day, 2+ checked blocks). Weekly, full Mon-Sun weeks
    only: GYM (5 days), WALK (2 days), JOB_HUNTING (4+ blocks). Day status
    green/yellow/red/gray, "never fail twice in a row" streak, arc start
    2026-10-03, 90 days. 20c: the `/winter-arc` view.
21. **API de lectura** - read-only `GET /api/days?from&to` (days with blocks,
    tags and misc tasks, max 120 days) and `GET /api/arc/stats`.
22. **Fitness** - `/fitness` (Dashboard, Workout, History, Progress), 22a-22h:
    schema and idempotent seed (`npm run db:seed`), pure tested logic (e1RM,
    PRs, weekly volume, streak, projection), internal API with zod,
    auto-saved active session, read API `/api/v1/fitness/*`
    (`docs/fitness-api.md`). Calendar dates in America/Guayaquil.
23. **Sesiones de foco: modelo y API** - `FocusSession` and
    `POST /api/focus/sessions`, `GET /api/focus/active`,
    `PATCH /api/focus/sessions/[id]` (pause, resume, finish, abandon,
    skipBreak). One active session; the server decides every timestamp; only
    today's blocks of an open day. Presets in `src/lib/focus/config.ts`.
    Reaching 80% of planned work marks the covered blocks completed in the
    same transaction. Phase changes computed lazily from `now`.
24. **Timer de foco en Hoy** - play button per block of today with a preset
    picker, fixed timer bar, remaining time as `workEndsAt - now`,
    full-screen break, sound and vibration only while the app is open.
25. **Modo "Ahora"** - *retired 2026-11-25:* no `/ahora`, no NavBar entry, no
    Screen Wake Lock.
26. **Metricas de foco** - Historial shows per day real focus minutes,
    completed/abandoned sessions and skipped breaks; `/winter-arc` shows focus
    minutes per day and the week total; `GET /api/days` includes sessions.
27. **Cliente de ActivityWatch y estado de conexion** - the PC browser calls
    `aw-server` (`http://localhost:5600`); config in
    `src/lib/activitywatch/config.ts` (`NEXT_PUBLIC_AW_URL`, distraction
    categories, 5-minute alert); ~2 s timeout, NavBar status. Desktop only.
28. **Plan vs. realidad** - *replaced 2026-11-25:* instead of per-block bars,
    Hoy and Historial show an "Actividad en la PC" panel for the whole day
    (total active time, bar by category, top apps with per-app detail), desktop
    only, with a muted note while ActivityWatch is unavailable.
29. **Alerta de distraccion** - a dismissible banner in Hoy when the active
    focus session or the current DEEP block passes the distraction threshold.
    The `/ahora` live view of the original item is *retired.*
30. **Base técnica** - 30a single-user auth (`APP_PASSWORD_HASH`, `/login`,
    cookie signed with `SESSION_SECRET`, `proxy.ts`, lockout after 5
    failures, Bearer `API_READ_TOKEN` on the read API). 30b Web Push with
    VAPID (`PushSubscription`). 30c deferred pushes: `PushScheduler`
    (QStash), versioned `ScheduledPush`, signed idempotent
    `/api/push/deliver`.
31. **Eficiencia en el gym** - 31a exercise/routine parameters and
    `FitnessSettings` with reseeded catalog; 31b timestamp-based rest timer
    with push (`rest-timer:<sessionId>`, versioned), supersets, `restSecActual`;
    31c steppers and fixed exercise notes; 31d Wake Lock during IN_PROGRESS.
32. **Motor de progresión** - 32a pure double-progression rules with speed
    modifiers and load rounding; 32b RIR chips, status chip with explanation,
    inputs prefilled with the suggestion.
33. **Retorno, estado y codo** - 33a pure return/readiness/PROTECTED logic
    with precedence return > protected > readiness > normal; 33b Workout UI.
34. **Resumen, control y datos** - 34a busy-machine substitutes, 34b plate
    calculator and estimated finish time, 34c post-session summary, 34d deload
    detector, 34e extended read API and `progression-status`.
35. **Notificaciones de bloques** - 35a pure transitions (tag, else text);
    35b scheduling on generate/edit (`block:<date>:<startTime>`), lead time,
    muted tags, notification-only time zone.
37. **Métricas de la caminata post-sesión** - the post-session walk keeps
    its done check and adds optional incline (0–30 %), speed (0.5–20 km/h),
    distance (0–50 km) and duration (min), prefilled from the last walk done,
    autosaved, shown in History detail and in the v1 API.
38. **Rediseño Esencial (opción A)** - system font, no cards or shadows,
    44 px rows with hairlines (`DESIGN.md` world A). 38a free palette in
    `AppearanceSettings` (rest derived, applied server-side with no flash,
    contrast meter warns but never blocks); 38b bottom nav and one-line
    headers; 38c-38g restyle Hoy, Historial, Winter Arc, Plantillas, Fitness,
    Entreno, Login and Ajustes.
40. **Transiciones y movimiento ligero** - 150–200 ms fades and slides on
    tab changes, sheets and fixed bars; CSS and `<ViewTransition>` only,
    `transform`/`opacity`, none under reduced motion; never delays a tap.
41. **Token de sesión para clientes nativos** - `POST /api/auth/login` with
    `{ password, client: "native" }` returns `{ token, expiresAt }` (same
    signed format, lockout and ~30-day life as the cookie); `proxy.ts` also
    accepts `Authorization: Bearer <session token>`; `SESSION_VERSION`
    revokes lost tokens, no sessions table.
42. **Endpoints de lectura para el móvil** - day, presets, workout,
    dashboard, session summary and weekly progress on the existing loaders;
    web pages call the same functions.
43. **Soporte para el entreno offline** - client `completedAt`/`finishedAt`
    bounded to session start..now, idempotent `…/finish`, rest timer with
    `notify: false`.
44. **Contrato `docs/mobile-api.md`** - every mobile endpoint with request,
    response, errors and examples; `X-Client: android/<versionCode>` and 426
    for too-old versions. Source of the Android repo's types.
45. **Kairos en la web** - "Kairos" in `manifest.ts`, `layout.tsx` and the
    default `sw.js` title; PWA icons from `docs/brand/`; "Kairos" palette
    preset (`#0A0A0C` / `#F8FAFC` / `#38BDF8`). Independent of 41-44.
46. **Tiempo de uso celular + PC** - daily totals per device, app and
    category (today and the 7 previous days), no titles or URLs. 46a
    `UsageDay`, `UsageRules`, `PUT /api/usage/days/[date]/[device]`,
    `GET /api/usage/days/[date]`, `PUT`/`GET /api/usage/rules`, upload-only
    `USAGE_PC_TOKEN`. 46b `scripts/usage-upload.ts` uploads from
    ActivityWatch every 3 min (`docs/activitywatch.md`).
47. **Checklist de entrada y salida en el gym** - per session type, an
    "Entrada" and a "Salida" list in a repo file (stable ids). 47a checks by
    id (`SessionDto`/`PATCH` keep their fields for Android). 47b `GET`/`PUT
    /api/fitness/sessions/[id]/checklist`. 47c Workout blocks. 47d History
    detail plus a weekly "X/Y checks" indicator.
48. **Categorías de uso** - Kairos' own rules in a repo file on top of
    ActivityWatch's: games, YouTube, X, Twitch… as "Games / Distract"; Code,
    Claude, Warp, work and study sites and learning videos (by title) as Work.
    Per-site colors; the PC upload uses them.
49. **Uso del celular en la web** - "PC" and "Celular" tabs in the panel;
    Celular reads `GET /api/usage/days/[date]` every minute, without
    ActivityWatch.

## Data model

### DailyPlan

- `id` (int) - primary key
- `date` (date, unique) - one plan per calendar day, stored as UTC midnight of
  the America/Guayaquil day
- `closed` (bool, default false) - closed days are read-only
- `startTime`, `endTime` (string `HH:MM`, defaults 06:30 and 23:30) - blocks
  cover `[startTime, endTime]` in 30-minute steps
- `miscTasks` (string list, default empty) - unused by the UI since 14 was
  retired; still returned by `GET /api/days`
- has many `Block`, `FocusSession`

### Block

- `id` (int), `dailyPlanId` (FK -> DailyPlan, cascade)
- `startTime` (string `HH:MM`) - unique per `dailyPlanId`
- `activity` (string, may be empty), `completed` (bool, default false)
- `tag` (enum `BlockTag`, nullable) - `DEEP | GYM | WALK | JOB_HUNTING |
  SCREENS_OFF`

### FocusSession

- `id`, `dailyPlanId` (FK), `blockIds` (int list, no FK)
- `preset` (string), `workMinutes`, `breakMinutes` (int)
- `startedAt`, `workEndsAt`, `breakEndsAt`, `pausedAt?`, `endedAt?`
  (timestamps, set by the server), `pausedSeconds` (int)
- `status` (`WORKING | PAUSED | BREAK | COMPLETED | ABANDONED`),
  `breakSkipped` (bool), `actualWorkSeconds` (int)
- At most one session WORKING, PAUSED or BREAK (partial unique index).

### Fitness (22)

- `MuscleGroup` - `key`, `label`, volume landmarks `mev`, `mavLow`, `mavHigh`.
- `Exercise` - `slug` (unique), `name`, `muscles` (JSON `{ muscleKey: 1 | 0.5 }`),
  `isElbowFriendly`, `active` (inactive exercises stay for past sessions but
  are hidden from "Añadir ejercicio").
- `RoutineDay` - `key`, `label`, `subtitle`, `dayOfWeek` (1 = Monday), `order`;
  has many `RoutineExercise` (`order`, `sets`, `reps` as text such as
  `"12–15"`, `rir`, `note?`). Its `RoutineDayMobility` warm-up/cool-down
  text is replaced in 47a by the checklist file, keyed by `RoutineDay.key`.
- `WorkoutSession` - `routineDayId?`, `name`, `date`, `status`
  (`IN_PROGRESS | COMPLETED | DISCARDED`, one IN_PROGRESS at a time),
  `startedAt`, `finishedAt?`, `durationMin?`, checked Entrada and Salida item
  ids (47a; replace the index-based warmup/cooldown checks),
  `cardioDone`, walk metrics `walkInclinePct?`, `walkSpeedKmh?`,
  `walkDistanceKm?`, `walkDurationMin?` (37); has many `SessionExercise` (`exerciseId`, `order`, `target`
  text snapshot, `note?`, `isPR`, `bestWeight?`, `bestReps?`), each with
  `SetLog` rows (`setNumber`, `weightKg?` where 0 = bodyweight, `reps?`,
  `completed`, `completedAt?`).
- `BodyWeightEntry` (`date` unique, `kg`) and `FitnessGoal` (start and goal
  weights, rate per week, `CUT | BULK` phase, `startedOn`).

### AppearanceSettings (38a)

- Single row: `background`, `foreground`, `accent` (string `#rrggbb`). No row
  means the Kairos preset (`#0a0a0c`, `#f8fafc`, `#38bdf8`), the default since 45.

### UsageDay (46)

- `device` (enum `UsageDevice`: `PHONE | PC`), `date` (date, UTC midnight
  of the calendar day) - unique together: one row per device and day
- `totalSeconds` (int), `unlocks` (int, nullable; phone only)
- `apps`, `categories` (JSON lists of app names or category paths, each with
  seconds), `measuredAt` (timestamp of the measurement), `updatedAt`

### UsageRules (46)

- Single row: `rules` (JSON list of the PC's ActivityWatch category rules).
  No row means the default rules.

> The routine and catalog live in `src/lib/fitness/seed-data.ts`; the seed
> upserts exercises by slug and replaces each day's routine wholesale.
>
> The Winter Arc adds no tables; ActivityWatch data is stored only as 46's
> daily totals. `DailyPlan` and `Block` are the
> day's source of truth; once `closed` they are an immutable snapshot read by
> Historial, the Winter Arc and the read API.

## Tech stack

- **Next.js (App Router, TypeScript, Tailwind, `src/`)** - frontend and app
  shell.
- **Next.js Route Handlers (`src/app/api/**`)** - backend in the same project.
- **Prisma** - ORM for all database access.
- **PostgreSQL on Prisma Postgres, free tier** - provisioned from Vercel
  Storage; reachable from desktop and mobile.
- **Vitest** - unit tests next to source (`src/**/*.test.ts`).
- **`web-push` with VAPID** (30b) - standard Web Push, no Firebase SDK.
- **Upstash QStash** (30c) - deferred messages (`Upstash-Not-Before`), free
  tier 1,000/day, behind the replaceable `PushScheduler` interface.
- **Password hash** (30a) - bcrypt or argon2, decided in the 30a spec.

## Monetization

Not applicable - personal-use tool.

## UI/UX

Esencial direction (38, `DESIGN.md` world A): system font, no cards or
shadows, 44 px rows with hairlines, user-chosen palette. It replaced the
original terracotta dark theme and serif headings. Must work well on a narrow
mobile viewport. From 45 the web app is named **Kairos** (icons from
`docs/brand/`). Original layout reference:
`blueprint/reference/planificacion-por-bloques.png`.

- `/` (Hoy) - date, start and end with "Generar día" and "Vaciar"; one row per
  block with 24-hour time (on-the-hour bold, half-hours muted), activity, tag
  selector, checkbox and focus play button; side panel "Actividad en la PC"
  (desktop only); footer "Se guarda automáticamente".
- `/historial` - pick a past date and see that day read-only, with focus
  metrics and the PC activity panel.
- `/winter-arc` - "Día X de 90", streaks, current week, 90-day grid, % per rule.
- `/fitness` - Dashboard, Workout, History, Progress; Workout shows Entrada
  first and Salida after the walk (47c).
- `/login` (30a) and `/ajustes` (30b: notifications, later fitness and
  block-notification settings).
- Navigation: fixed bottom bar Hoy · Historial · Winter Arc · Fitness · Más
  (Más = Plantillas + Ajustes).
- Installable as a PWA; offline shows only a "Sin conexión" screen.

## Deployment

- **Host:** Vercel.
- **Database:** Prisma Postgres, free tier, via Vercel Storage, `DATABASE_URL`.
- **Env vars:** `DATABASE_URL`; optional `NEXT_PUBLIC_AW_URL` (defaults to
  `http://localhost:5600`). From 30 on: `APP_PASSWORD_HASH`,
  `SESSION_SECRET`, `API_READ_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
  `VAPID_SUBJECT`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`,
  `QSTASH_NEXT_SIGNING_KEY`, `APP_BASE_URL`; from 46 `USAGE_PC_TOKEN`.
- **Scheduling:** Vercel Hobby cron runs once a day, so timed pushes go
  through QStash, which must reach `APP_BASE_URL` (not localhost).
- **ActivityWatch:** runs only on the PC; its `cors_origins` must include the
  Vercel URL and `http://localhost:3000`, per `docs/activitywatch.md`.
- **Build:** `npm run vercel-build` (`prisma migrate deploy`, then
  `next build`).
- **PWA:** installation requires HTTPS, which the Vercel URL provides.

> TODO: health checks and domain are not decided in the plans.

## Open questions

> Resolve these in the plans, then re-run /overview.

- `project-plan.md` never mentions the Winter Arc, tags, default blocks, the
  read API, Fitness, the Pomodoro or ActivityWatch (18-29 exist only in
  `build-plan.md`). Its §7 "Navegación: Hoy e Historial" line predates 38b.
- §8 of `project-plan.md` does not list `USAGE_PC_TOKEN` (46a) among the
  env vars.
- Done item 27 says nothing from ActivityWatch is stored; 46 now stores its
  daily totals.
- The code makes the "Kairos" preset the default palette (45), but
  `project-plan.md` §4 still says that without a row the Grafito palette is
  used, and `docs/mobile-plan.md` §9 still leaves it open.
- The usage model asks for additive migrations, but 47a drops
  `RoutineDayMobility` and the index-based checks (approved in
  `decisions.md`).
- `/plantillas` (routine presets for "Generar día", model `RoutinePreset`)
  exists in the code and the NavBar, but neither plan describes it; feature 19
  still says the default blocks are a code constant and that templates do not
  return.
