# Feature: Métricas de la caminata post-sesión

**From build-plan:** feature 37
**Build attempt:** 1
**Branch:** feature/m-tricas-de-la-caminata-post-sesi-n
**Status:** verified

## Goal

The "Cardio post-sesión" block in Workout records how the walk went, not only
whether it happened: incline (%), speed (km/h), distance (km) and duration
(min), next to the existing done check. Values are prefilled from the last walk
done, so a typical session needs no typing.

## In scope

- Four nullable columns on `WorkoutSession` (additive migration).
- Validation of the four values in the session update API.
- Prefill on session creation from the last walk done.
- Four labeled inputs under the existing checkbox in the active session,
  autosaved with the rest of the session.
- Walk line in the History session detail (`/fitness/history/[id]`).
- `cardioDone` and `walk` in `GET /api/v1/fitness/sessions` plus
  `docs/fitness-api.md`.

## Out of scope

- Averages, trends or charts in Progress.
- Walk metrics in the post-session summary card shown when a session finishes,
  in the History list, in the Winter Arc WALK rule, or in day blocks tagged WALK.
- Editing walk values after a session is completed (completed sessions are
  already read-only).
- Pace or calorie calculations.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet at
the end. `checkpointCommits` is disabled. `/complete` creates the feature commit.

## Build steps

1. [x] **Schema and validation.** Add `walkInclinePct Decimal? @db.Decimal(3, 1)`,
   `walkSpeedKmh Decimal? @db.Decimal(3, 1)`,
   `walkDistanceKm Decimal? @db.Decimal(4, 2)` and `walkDurationMin Int?` to
   `WorkoutSession` with a comment, and create the migration
   (`npx prisma migrate dev --name walk_metrics`, additive only). In
   `src/lib/validation/fitness.ts`, add an optional `walk` object to
   `sessionUpdateInput`: each of `inclinePct`, `speedKmh`, `distanceKm`,
   `durationMin` is optional and `number | null`, with the ranges and steps in
   Data / contracts and Spanish error messages. Add cases to
   `src/lib/validation/fitness.test.ts`.
   **Done when:** the migration applies, `npx prisma generate` succeeds, and the
   tests cover valid values, nulls, each range edge, out-of-range values and
   off-step values (e.g. 10.3 %) for all four fields; `npm test` passes.

2. [x] **Server: prefill, DTO and update.** In `src/lib/fitness/sessions.ts`:
   - `createSession` loads the newest `COMPLETED` session with
     `cardioDone: true` (order `date desc, startedAt desc`), selecting only the
     four walk columns, and copies them into the new row. There is no prefill
     when no such session exists. Run this query in the existing `Promise.all`.
   - `SessionDto` gains `walk: { inclinePct, speedKmh, distanceKm, durationMin }`
     (numbers or null, Decimals converted with `toNumber()`).
   - `updateDraft` writes any `walk` keys present (a `null` clears that field;
     a missing key leaves it unchanged) in the same `workoutSession.update` as
     `cardioDone`. Extend the condition that triggers that update.
   **Done when:** typecheck passes; a PATCH with
   `{ "walk": { "inclinePct": 10, "speedKmh": 5.5 } }` changes only those two
   columns; a PATCH with an invalid value returns 400 with its message; and a
   new session copies the values of the last session whose walk was checked as
   done.

3. [x] **Workout UI and autosave.** In `ActiveWorkout.tsx`, keep the checkbox
   (label becomes "Caminata inclinada en zona 2", without the fixed "20 min")
   and add a 2×2 grid of four labeled text inputs: Inclinación (%),
   Velocidad (km/h), Distancia (km) and Duración (min). Use
   `inputMode="decimal"`, and `numeric` for duration, at least 44 px tall.
   Add a pure parser in `src/lib/fitness/walk.ts` with tests
   (`walk.test.ts`). It accepts `,` or `.`; empty input means `null`; an
   invalid value returns an error message. Valid changes go through
   `useSessionAutosave` (new `walk` partial in `Pending` that merges keys, plus
   `toBody` and `isEmpty`). Invalid input is not sent: it shows an inline
   message linked with `aria-describedby` and `aria-invalid`, which clears when
   the value becomes valid. The inputs start from `initial.walk`.
   **Done when:** the parser tests pass; in the running app, typing 10 / 5,5 /
   2.1 / 20 saves them (they survive a reload), clearing a field saves null,
   35 % shows the range error and is not saved, and the check still toggles
   independently.

4. [x] **History detail, API v1 and docs.** Add `cardioDone` and the four values
   to the loader behind `src/app/fitness/history/[id]/page.tsx` (confirm which
   module, probably `session-summary.ts`). When `cardioDone` is true, show a
   "Caminata" row: present values joined with " · " (`10 % · 5.5 km/h ·
   2.1 km · 20 min`), or "Hecha" when all are null. Omit the row when the walk
   was not done. In `src/lib/fitness/api-v1.ts` `loadSessionsRange`, add
   `cardioDone` and `walk` (the same object as the DTO, always present).
   Update the sessions example and the field list in `docs/fitness-api.md`.
   **Done when:** the History detail of a completed session with a walk shows
   the row; one without a walk shows no row; `GET /api/v1/fitness/sessions`
   returns both fields; typecheck, lint and `npm test` pass.

## Files / areas

- `prisma/schema.prisma`, `prisma/migrations/<timestamp>_walk_metrics/`
- `src/lib/validation/fitness.ts`, `src/lib/validation/fitness.test.ts`
- `src/lib/fitness/sessions.ts` (`createSession`, `SessionDto`, row mapper,
  `updateDraft`)
- `src/lib/fitness/walk.ts`, `src/lib/fitness/walk.test.ts` (new)
- `src/components/fitness/ActiveWorkout.tsx`,
  `src/components/fitness/useSessionAutosave.ts`
- `src/app/fitness/history/[id]/page.tsx` and its loader
- `src/lib/fitness/api-v1.ts`, `docs/fitness-api.md`

## Data / contracts

| Field | Column | Type | Range | Step |
|---|---|---|---|---|
| Inclinación | `walkInclinePct` | Decimal(3,1)? | 0–30 % | 0.5 |
| Velocidad | `walkSpeedKmh` | Decimal(3,1)? | 0.5–20 km/h | 0.1 |
| Distancia | `walkDistanceKm` | Decimal(4,2)? | 0–50 km | 0.01 |
| Duración | `walkDurationMin` | Int? | 1–180 min | 1 |

- All four default to null; existing rows stay null.
- Step checks use a tolerance (`Math.abs(v*k - Math.round(v*k)) < 1e-9`), so
  0.1 floating point inputs are not rejected.
- PATCH `/api/fitness/sessions/:id` body: `walk?: { inclinePct?, speedKmh?,
  distanceKm?, durationMin? }`, each `number | null`. Only allowed while
  `IN_PROGRESS` (existing `closed` rule).
- Session DTO and v1 session: `walk: { inclinePct: number|null, speedKmh:
  number|null, distanceKm: number|null, durationMin: number|null }`; v1 also
  gets `cardioDone: boolean`.
- Prefill source: the newest `COMPLETED` session with `cardioDone = true`. All
  four values are copied as they are, including nulls. The new session's
  `cardioDone` stays `false`.

## Testing

- Vitest: validation ranges and steps (`fitness.test.ts`), and parser behavior
  for comma, empty, invalid and out of range (`walk.test.ts`).
- Manual or `/check`: autosave, reload persistence, prefill on a new session,
  History row and v1 response. No browser harness is configured.

## Notes for the AI

- Read the relevant guide in `node_modules/next/dist/docs/` before touching
  route or page code (this is a newer Next.js).
- The check and the numbers are independent. Values can be prefilled while the
  walk is still unchecked, so History shows the row only when `cardioDone` is
  true. The API returns the stored values without that filter.
- Reuse the input styling from `ExerciseCard.tsx`/`WeightCard.tsx`. Do not
  add a stepper or a new component library.
- Keep `cardioDone` as the column name. Do not rename existing fields.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7819,"specSha256":"4016bca0460baba0fcbc91eb6b1b6bc1d824692e4adf69729c76425393033ef3","branch":"refs/heads/feature/m-tricas-de-la-caminata-post-sesi-n","head":"78ebd3aad3ad2566c99f601860300f5404e0a600","baseRef":"refs/heads/master","baseCommit":"78ebd3aad3ad2566c99f601860300f5404e0a600","sourceTree":"1210781b1d1332715ea59009d2694c5fa785d6ee","absentOptional":[]} -->
