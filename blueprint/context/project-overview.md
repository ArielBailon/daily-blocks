# daily-blocks - Project Overview

<!-- blueprint:source-hash 9df40ebb00f70cb1db001d6555bc31f55df646f7718b6bafb10190bb459fe3f2 -->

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
accounts. Until 30a lands the app has no authentication: every page and API
route is public at the deployed URL. From 30a on, a single-password login
(signed session cookie) protects everything, and the read API also accepts a
Bearer `API_READ_TOKEN` for the user's personal fitness agent. The project will
be open source, one instance per user. Used from desktop and mobile browsers;
mobile is the primary surface for the daily view and the gym.

## Usage model

- One user per instance; no multi-tenancy (explicit non-requirement).
- Every default must be configurable (per exercise or in `/ajustes`), never
  hard-coded.
- Migrations are additive with nullable fields and safe defaults; old workout
  sessions without the new data must keep working.
- Business logic lives in `src/lib/fitness/` and `src/lib/notifications/` as
  pure functions with tests; UI and route handlers only orchestrate.
- Out of scope: automatic warm-up sets, Firebase SDK or accounts,
  local-first/Capacitor, an in-app routine editor (on hold).

## Features

Features 1-35 are built; 37, then 36, are planned (30-36 are the Workout Engine master plan:
technical base, gym efficiency, progression, return/readiness/elbow, summary
and data, block notifications, open source, in that order). 1-10 were the original template-based checklist;
11-16 moved the app to the block planner and retired the template model. The
headline is **"Hoy" as block planning (13)**. 17 made the app installable.
18-21 add the **Winter Arc**: a 90-day challenge measured only from block tags
and checks. 22 adds **Fitness**. 23-26 add the **Pomodoro**: focus sessions
that live inside the blocks and mark them done automatically. 27-29 add
**ActivityWatch**, read by the browser straight from the local ActivityWatch
server and never stored by daily-blocks.

The fix "Panel de tiempo en la PC" (2026-11-25) retired 14 and 25, replaced the
per-block bars of 28 with a whole-day panel, and removed the Ahora half of 29.

1. **Layout and navigation** - app shell with navigation.
2. **Prisma data schema** - original models on Postgres.
3. **Template CRUD** - *retired in 16.*
4. **Weekday recurrence** - *retired in 16.*
5. **Default template** - *retired in 16.*
6. **Automatic daily plan generation** - *replaced by 13.*
7. **"Hoy" checklist view** - *replaced by 13.*
8. **Day close-out** - past days become an immutable snapshot and can't be
   edited. *Still applies.*
9. **Manual edit of today's plan** - *replaced by 13.*
10. **History view** - *replaced by 15.*
11. **Global dark theme** - near-black background, cards with a subtle border,
    terracotta accent; serif headings, sans body text.
12. **Block day model** - `DailyPlan` gains start/end time and a misc-tasks
    list; new `Block` model. Additive migration.
13. **Block planning in "Hoy"** *(headline)* - pick the date (today or future)
    and start/end (only `:00`/`:30`). "Generar día" builds 30-minute blocks
    from start to end, both included, keeping what's written, and confirms
    before deleting blocks with text outside the range. "Vaciar" clears the
    day after confirmation. Each block has a free-text activity and an
    auto-saved checkbox, disabled on future days. Built as 13a-13c.
14. **Tareas varias** - *retired 2026-11-25.* No panel or save route; the
    `miscTasks` column and its field in `GET /api/days` stay.
15. **History by date** - pick a past date and see its blocks and checks
    read-only.
16. **Retire templates and the old model** - dropped Template, TemplateTask,
    TemplateRecurrence and DailyTask with their data.
17. **Installable app (PWA)** - manifest (`src/app/manifest.ts`: name,
    `#171512` theme, `standalone`, icons from `src/app/icon.tsx`) and a minimal
    service worker (`public/sw.js`) that only serves `/offline.html` when a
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
22. **Fitness** - workout tracking in `/fitness` (Dashboard, Workout, History,
    Progress), built as 22a-22h: schema and idempotent seed
    (`npm run db:seed`), pure logic with tests (e1RM, PRs, weekly volume,
    streak, projection, Mon-Sun week), module shell, internal API with zod,
    Workout with routine accordion and auto-saved active session, and the read
    API `/api/v1/fitness/*` documented in `docs/fitness-api.md`. Calendar
    dates in America/Guayaquil.
23. **Sesiones de foco: modelo y API** - `FocusSession` and
    `POST /api/focus/sessions`, `GET /api/focus/active`,
    `PATCH /api/focus/sessions/[id]` (pause, resume, finish, abandon,
    skipBreak). One active session; the server decides every timestamp; only
    today's blocks of an open day. Presets in `src/lib/focus/config.ts`.
    Reaching 80% of planned work marks the covered blocks completed in the
    same transaction. Phase changes computed lazily from `now`.
24. **Timer de foco en Hoy** - play button per block of today with a preset
    picker, fixed timer bar (Pausar/Reanudar, Terminar, Abandonar), remaining
    time as `workEndsAt - now`, full-screen break with confirmed "Saltar
    descanso", sound and `navigator.vibrate` only while the app is open.
25. **Modo "Ahora"** - *retired 2026-11-25:* no `/ahora`, no NavBar entry, no
    Screen Wake Lock.
26. **Metricas de foco** - Historial shows per day real focus minutes,
    completed/abandoned sessions and skipped breaks; `/winter-arc` shows focus
    minutes per day and the week total; `GET /api/days` includes sessions.
27. **Cliente de ActivityWatch y estado de conexion** - client-side only: the
    browser on the PC calls ActivityWatch (`aw-server` at
    `http://localhost:5600`); nothing is persisted. Config in
    `src/lib/activitywatch/config.ts` (`NEXT_PUBLIC_AW_URL`, distraction
    categories by full path, 5-minute alert). Thin `fetch` client with ~2 s
    timeout; state `connected | unavailable | checking` with a NavBar status;
    polling paused while the tab is hidden. `docs/activitywatch.md` explains
    `cors_origins`. Desktop only.
28. **Plan vs. realidad** - *replaced 2026-11-25:* instead of per-block bars,
    Hoy and Historial show an "Actividad en la PC" panel for the whole day
    (total active time, bar by category, top apps with per-app detail), desktop
    only, with a muted note while ActivityWatch is unavailable.
29. **Alerta de distraccion** - a dismissible banner in Hoy when the active
    focus session or the current DEEP block passes the distraction threshold.
    The `/ahora` live view of the original item is *retired.*
30. **Base técnica** - 30a single-user auth (`APP_PASSWORD_HASH`, `/login`,
    cookie signed with `SESSION_SECRET`, `proxy.ts` guarding everything except
    `/login`, `/api/push/deliver`, `/manifest.webmanifest`, `/sw.js`,
    `/offline.html`, `/icon/*`, `/apple-icon`; constant-time compare; lockout
    after 5 failures stored in the DB; Bearer `API_READ_TOKEN` on the read
    API). 30b Web Push with VAPID (`sw.js` push/click handlers,
    `PushSubscription`, `/api/push/subscribe`, `/ajustes` opt-in, `sendPush`
    dropping 404/410 endpoints). 30c deferred pushes: `PushScheduler`
    interface with QStash and local-dev implementations, `ScheduledPush`
    (status + version), signature-checked idempotent `/api/push/deliver`,
    daily counter, 60 s test push.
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
    autosaved, shown in History detail and in the v1 API. Built before 36.
38. **Rediseño Esencial (opción A)** - system font, no cards or shadows,
    44 px rows with hairlines, tabular numbers. Visual source: `DESIGN.md`
    world A. 38a free palette (user picks background, text and accent; the
    rest is derived, secondary text ≥ 4.5:1; stored in `AppearanceSettings`,
    applied server-side with no flash; Ajustes pickers, presets Grafito, Papel,
    Bosque, Ámbar, Rosa, contrast meter that warns but never blocks); 38b bottom
    nav Hoy · Historial · Winter Arc · Fitness · Más (Más = Plantillas +
    Ajustes) and one-line headers; 38c Hoy dense rows, done blocks collapsed,
    opens at the current block; 38d Historial, Winter Arc, Plantillas; 38e
    Fitness read views (segmented control, Resumen, Historial, session
    detail, Progreso); 38g Entreno (Rutina and the active workout: set table,
    floating rest timer; built before 38f); 38f Login and Ajustes.
40. **Transiciones y movimiento ligero** - tab changes (bottom nav and the
    Fitness segmented control) fade and slide 150–200 ms toward the chosen
    tab while fixed bars stay still; the loading skeleton yields to content
    without layout shift; sheets (add exercise, substitute, focus presets)
    slide up and down; FocusBar and the rest timer bar slide in and out. CSS
    and React `<ViewTransition>` only, no new dependencies, `transform` and
    `opacity` only, none under reduced motion; motion never delays a tap.
36. **Preparación open source** - setup script, README, repository layer,
    docker-compose with an internal scheduler, generic seed, license (MIT or
    AGPL, user picks), optional GitHub provider via Auth.js.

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
  `"12–15"`, `rir`, `note?`) and `RoutineDayMobility` (WARMUP/COOLDOWN text).
- `WorkoutSession` - `routineDayId?`, `name`, `date`, `status`
  (`IN_PROGRESS | COMPLETED | DISCARDED`, one IN_PROGRESS at a time),
  `startedAt`, `finishedAt?`, `durationMin?`, warmup/cooldown checks,
  `cardioDone`, walk metrics `walkInclinePct?`, `walkSpeedKmh?`,
  `walkDistanceKm?`, `walkDurationMin?` (37); has many `SessionExercise` (`exerciseId`, `order`, `target`
  text snapshot, `note?`, `isPR`, `bestWeight?`, `bestReps?`), each with
  `SetLog` rows (`setNumber`, `weightKg?` where 0 = bodyweight, `reps?`,
  `completed`, `completedAt?`).
- `BodyWeightEntry` (`date` unique, `kg`) and `FitnessGoal` (start and goal
  weights, rate per week, `CUT | BULK` phase, `startedOn`).

### AppearanceSettings (38a)

- Single row: `background`, `foreground`, `accent` (string `#rrggbb`). No row
  means the Grafito preset (`#101012`, `#ededf0`, `#5b93ff`).

> The routine and catalog live in `src/lib/fitness/seed-data.ts`; the seed
> upserts exercises by slug and replaces each day's routine wholesale.
>
> Winter Arc and ActivityWatch add no tables. `DailyPlan` and `Block` are the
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

Feature 38 replaces the terracotta dark theme and serif headings with the
Esencial direction (`DESIGN.md`, world A) and a user-chosen palette; the
lines below describe the app before 38.

Minimalist. Dark theme across the whole app: near-black background, cards
with a subtle border, terracotta accent, serif headings, sans body text. Must
work well on a narrow mobile viewport.

Design reference: `blueprint/reference/planificacion-por-bloques.png`.

- `/` (Hoy) - date, start and end with "Generar día" and "Vaciar"; one row per
  block with 24-hour time (on-the-hour bold, half-hours muted), activity, tag
  selector, checkbox and focus play button; side panel "Actividad en la PC"
  (desktop only); footer "Se guarda automáticamente".
- `/historial` - pick a past date and see that day read-only, with focus
  metrics and the PC activity panel.
- `/winter-arc` - "Día X de 90", streaks, current week, 90-day grid, % per rule.
- `/fitness` - Dashboard, Workout, History, Progress.
- `/login` (30a) and `/ajustes` (30b: notifications, later fitness and
  block-notification settings).
- Navigation: Hoy, Historial, Winter Arc, Fitness, Plantillas.
- Installable as a PWA; offline shows only a "Sin conexión" screen.

## Deployment

- **Host:** Vercel.
- **Database:** Prisma Postgres, free tier, via Vercel Storage, `DATABASE_URL`.
- **Env vars:** `DATABASE_URL`; optional `NEXT_PUBLIC_AW_URL` (defaults to
  `http://localhost:5600`). From 30 on: `APP_PASSWORD_HASH`,
  `SESSION_SECRET`, `API_READ_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
  `VAPID_SUBJECT`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`,
  `QSTASH_NEXT_SIGNING_KEY`, `APP_BASE_URL`.
- **Scheduling:** Vercel Hobby cron runs once a day, so timed pushes go
  through QStash, which must reach `APP_BASE_URL` (not localhost).
- **ActivityWatch:** runs only on the PC; its `cors_origins` must include the
  Vercel URL and `http://localhost:3000`, per `docs/activitywatch.md`.
- **Build:** `npm run vercel-build` (`prisma migrate deploy`, then
  `next build`).
- **PWA:** installation requires HTTPS, which the Vercel URL provides.

> TODO: health checks and domain are not decided; revisit in `/release`.

## Open questions

> Resolve these in the plans, then re-run /overview.

- `project-plan.md` never mentions the Winter Arc, tags, default blocks, the
  read API, Fitness, the Pomodoro or ActivityWatch (18-29 exist only in
  `build-plan.md`). Its navigation still lists only Hoy and Historial.
- `/plantillas` (routine presets for "Generar día", model `RoutinePreset`)
  exists in the code and the NavBar, but neither plan describes it; feature 19
  still says the default blocks are a code constant and that templates do not
  return.
