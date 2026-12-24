# Kairos - Project Overview

<!-- blueprint:source-hash f5de7757961d23c7d6d80b01df66c07995f89b036780feed80806b6dd8a5e8ca -->

> A personal day planner that splits the day into 30-minute blocks, each with
> a free-text activity, an optional tag and a completion checkbox, keeps an
> immutable record of each day, and adds workout tracking, Pomodoro focus
> sessions and usage time on top. The Winter Arc challenge leaves in 53 and a
> personal library arrives in 54.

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
- Restructuring (51-54): no push to `origin` until all four are finished and
  the user approves; each closes with a local merge to `master`. Local
  development uses the production database: 54's migrations only add tables
  and each one is applied after the user says yes.

## Features

Features 1-50 (no 36 or 39) and 51a are built; 51b-54 are the restructuring
planned on 2026-12-23. The headline is **"Hoy" as block planning (13)**.

1-7, 9-11. Original template-based checklist and first dark theme - *retired
   by 16 or replaced by 13, 15 and 38.*
8. **Day close-out** - past days become an immutable snapshot and can't be
   edited.
12. **Block day model** - `DailyPlan` start/end time and the `Block` model.
13. **Block planning in "Hoy"** *(headline)* - date (today or future) and
    start/end (`:00`/`:30`). "Generar día" builds 30-minute blocks, both
    ends included, keeping what's written and confirming before deleting
    blocks with text outside the range; "Vaciar" clears after confirmation.
    Free-text activity and auto-saved checkbox, disabled on future days.
14. **Tareas varias** - *retired 2026-11-25.* The `miscTasks` column and its
    field in `GET /api/days` stay.
15. **History by date** - pick a past date and see its blocks and checks
    read-only. *Leaves the web in 52.*
16. **Retire templates** - dropped the old template tables with their data.
17. **Installable app (PWA)** - `src/app/manifest.ts` and a minimal
    `public/sw.js` that only serves `/offline.html` when a navigation fails.
18. **Etiquetas de bloque** - optional auto-saved tag per block in "Hoy".
19. **Bloques por defecto al generar el día** - "Generar día" preloads a
    routine by weekday only into empty blocks inside the range. Default range
    06:30-23:30 every day.
20. **Motor de reglas y vista Winter Arc** - *leaves in 53.* Pure rule engine
    over tags and checks (daily DEEP and SCREENS_OFF; weekly GYM, WALK and
    JOB_HUNTING), 90 days from 2026-10-03, and the `/winter-arc` view.
21. **API de lectura** - read-only `GET /api/days?from&to` (days with blocks,
    tags, misc tasks and focus sessions, max 120 days) and
    `GET /api/arc/stats` (*leaves in 53*).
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
25. **Modo "Ahora"** - *retired 2026-11-25.*
26. **Métricas de foco** - real focus minutes, completed/abandoned sessions
    and skipped breaks per day in Historial, `/winter-arc` and
    `GET /api/days`. After 52-53 only the API serves them.
27. **Cliente de ActivityWatch** - the PC browser calls `aw-server`
    (`http://localhost:5600`); config in `src/lib/activitywatch/config.ts`;
    ~2 s timeout, NavBar status. Desktop only.
28. **Actividad en la PC** - whole-day panel (total active time, bar by
    category, top apps with detail) in Hoy and, until 52, Historial.
29. **Alerta de distracción** - a dismissible banner in Hoy when the active
    focus session or the current DEEP block passes the distraction threshold.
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
37. **Métricas de la caminata post-sesión** - optional incline (0–30 %), speed
    (0.5–20 km/h), distance (0–50 km) and duration (min), prefilled from the
    last walk done, autosaved, shown in History detail and in the v1 API.
38. **Rediseño Esencial** - `DESIGN.md` world A: system font, no cards or
    shadows, 44 px rows with hairlines, bottom nav and one-line headers. Free
    palette in `AppearanceSettings` (rest derived, applied server-side with no
    flash; the contrast meter warns but never blocks).
40. **Transiciones y movimiento ligero** - 150–200 ms, CSS and
    `<ViewTransition>` only, `transform`/`opacity`, none under reduced motion;
    never delays a tap.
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
45. **Kairos en la web** - name, PWA icons from `docs/brand/` and the "Kairos"
    palette preset.
46. **Tiempo de uso celular + PC** - daily totals per device, app and
    category (today and the 7 previous days), no titles or URLs. 46a
    `UsageDay`, `UsageRules`, `PUT /api/usage/days/[date]/[device]`,
    `GET /api/usage/days/[date]`, `PUT`/`GET /api/usage/rules`, upload-only
    `USAGE_PC_TOKEN`. 46b `scripts/usage-upload.ts` uploads from
    ActivityWatch every 3 min (`docs/activitywatch.md`).
47. **Checklist de entrada y salida en el gym** - per session type, an
    "Entrada" and a "Salida" list in a repo file (stable ids), checked in
    Workout through `GET`/`PUT /api/fitness/sessions/[id]/checklist`; History
    shows completion and a weekly "X/Y checks" indicator.
48. **Categorías de uso** - Kairos' own rules in a repo file on top of
    ActivityWatch's: games, YouTube, X, Twitch… as "Games / Distract"; Code,
    Claude, Warp, work and study sites and learning videos (by title) as Work.
    Per-site colors; the PC upload uses them.
49. **Uso del celular en la web** - "PC" and "Celular" tabs in the panel;
    Celular reads `GET /api/usage/days/[date]` every minute, without
    ActivityWatch.
50. **Documentación de la API** - interactive `/docs` behind the login:
    OpenAPI 3.1 from the Zod schemas (`zod-openapi`), shown with Scalar. A
    test fails for any route that is not documented.
51. **Kairos como único nombre** - the two old names disappear; the repo is
    `kairos-web`. 51a inside the repo (built). 51b rename on GitHub
    (description, website, `origin`) and the local folder, with the path of
    the Windows task "Subida de uso" and Claude Code's memory folder; check
    that Vercel stays connected and the usage upload works.
52. **Quitar Historial de la web** - `/historial`, its tab and the components
    only that page uses. `GET /api/days`, `GET /api/days/[date]`, the focus
    metrics they serve and all data stay: Android uses them. Past days still
    close when Hoy opens. The workout history in Fitness does not change.
53. **Quitar Winter Arc por completo** - `/winter-arc`, its tab and
    components, `src/lib/arc/`, `GET /api/arc/stats` with its
    `API_READ_TOKEN` permission, its tests, its part of `/docs` and
    `docs/mobile-api.md`, and the focus metrics and colors only that view
    used. No tables, so no migration or data loss. Block tags stay (Hoy,
    focus and notifications use them). Android drops its Winter Arc tab, and
    that version is installed, before this repo is pushed.
54. **Biblioteca** - knowledge base with three tabs on top, like Fitness:
    54a the section and Libros, 54b Entertainment, 54c Resources (paste the
    link, pick a type, done). Each is a list with full CRUD: a row to add at
    the end, inline auto-saved editing, delete with confirmation. One table
    and its endpoints per list, documented in `/docs`.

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
  `"12–15"`, `rir`, `note?`). Warm-up and
  cool-down come from the checklist file, keyed by `RoutineDay.key` (47a).
- `WorkoutSession` - `routineDayId?`, `name`, `date`, `status`
  (`IN_PROGRESS | COMPLETED | DISCARDED`, one IN_PROGRESS at a time),
  `startedAt`, `finishedAt?`, `durationMin?`, checked Entrada and Salida item
  ids (47a),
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

### Biblioteca (54, planned)

One table per list, additive migrations; each spec fixes the final names.

- Libros (54a) - title (required), author, read (bool), rating (int 0-10,
  nullable).
- Entertainment (54b) - title (required), type (required: Serie, Película,
  Anime, Manga, Otro), watched (bool), rating (as in Libros), opinion (text).
- Resources (54c) - link (required, only `http`/`https`, opens in a new tab),
  type (required: Estudio, Guía, Artículo, Otro).

> The routine and catalog live in `src/lib/fitness/seed-data.ts`; the seed
> upserts exercises by slug and replaces each day's routine wholesale.
>
> `DailyPlan` and `Block` are the day's source of truth; once `closed` they
> are an immutable snapshot. The Winter Arc has no tables. ActivityWatch data
> is stored only as 46's daily totals.

## Tech stack

- **Next.js (App Router, TypeScript, Tailwind, `src/`)** - frontend and app
  shell.
- **Next.js Route Handlers (`src/app/api/**`)** - backend in the same project.
- **Prisma** - ORM.
- **PostgreSQL on Prisma Postgres, free tier** - provisioned from Vercel
  Storage; reachable from desktop and mobile.
- **Vitest** - unit tests next to source (`src/**/*.test.ts`).
- **`web-push` with VAPID** (30b) - standard Web Push, no Firebase SDK.
- **Upstash QStash** (30c) - deferred messages (`Upstash-Not-Before`), free
  tier 1,000/day, behind the replaceable `PushScheduler` interface.

## Monetization

Not applicable - personal-use tool.

## UI/UX

Esencial direction (38, `DESIGN.md` world A): system font, no cards or
shadows, 44 px rows with hairlines, user-chosen palette. Must work well on a narrow
mobile viewport. From 45 the web app is named **Kairos** (icons from
`docs/brand/`). Original layout reference:
`blueprint/reference/planificacion-por-bloques.png`.

- `/` (Hoy) - date, start and end with "Generar día" and "Vaciar"; one row per
  block with 24-hour time (on-the-hour bold, half-hours muted), activity, tag
  selector, checkbox and focus play button; side panel "Actividad en la PC"
  (desktop only); footer "Se guarda automáticamente".
- `/historial` - *leaves in 52.* Pick a past date and see that day read-only.
- `/winter-arc` - *leaves in 53.* Streaks, current week, 90-day grid.
- `/fitness` - Dashboard, Workout, History, Progress; Workout shows Entrada
  first and Salida after the walk (47c).
- `/biblioteca` (54) - tabs Libros, Entertainment and Resources; rows and
  hairlines of `DESIGN.md` world A, comfortable on a phone.
- `/login`, `/ajustes` and `/docs`.
- Navigation: fixed bottom bar Hoy · Historial · Winter Arc · Fitness · Más
  (Más = Plantillas + Ajustes). After 52-54: Hoy · Fitness · Biblioteca · Más.
- Installable as a PWA; offline shows only a "Sin conexión" screen.

## Deployment

- **Host:** Vercel, at `https://kairos.arielbailon.dev`.
- **Database:** Prisma Postgres, free tier, via Vercel Storage, `DATABASE_URL`.
- **Env vars:** `DATABASE_URL`; optional `NEXT_PUBLIC_AW_URL` (defaults to
  `http://localhost:5600`). From 30 on: `APP_PASSWORD_HASH`,
  `SESSION_SECRET`, `API_READ_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
  `VAPID_SUBJECT`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`,
  `QSTASH_NEXT_SIGNING_KEY`, `APP_BASE_URL`; from 46 `USAGE_PC_TOKEN`.
- **Scheduling:** Vercel Hobby cron runs once a day, so timed pushes go
  through QStash, which must reach `APP_BASE_URL` (not localhost).
- **ActivityWatch:** runs only on the PC; its `cors_origins` must include the
  production URL and `http://localhost:3000`, per `docs/activitywatch.md`.
- **Build:** `npm run vercel-build` (`prisma migrate deploy`, then
  `next build`).

> TODO: health checks are not decided in the plans.

## Open questions

> Resolve these in the plans, then re-run /overview.

- `project-plan.md` does not know the restructuring: §3 and §7 still have
  Historial (52), §7's bar still has Winter Arc (53), and Biblioteca (54) is
  missing from §3, §4 and §7.
- `project-plan.md` never describes tags, default blocks, the read API,
  Fitness, the Pomodoro or ActivityWatch (18-29 exist only in
  `build-plan.md`).
- §8 of `project-plan.md` does not list `USAGE_PC_TOKEN` (46a).
- `project-plan.md` §4 says that without a row the Grafito palette is used;
  the code uses the Kairos preset since 45.
- `/plantillas` (routine presets for "Generar día", model `RoutinePreset`)
  exists in the code, but neither plan describes it; feature 19 still says
  that templates do not return.
