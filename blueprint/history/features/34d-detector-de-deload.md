# Feature: Detector de deload

**From build-plan:** feature 34d
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/detector-de-deload`

## Goal

Suggest a deload week on the Fitness dashboard when 3 or more exercises are
STALLED or the average readiness over the last 2 weeks is 2 or less, with a
button that schedules it for the next week. During that week every session has
half the sets and every suggestion deloads.

## In scope

- **Data (one additive migration)**: model `DeloadWeek { id, startDate DateTime
  @db.Date @unique (a Monday), createdAt }`. A week runs Monday–Sunday.
- **Signal** - pure `deloadSignal(...)` in a new `src/lib/fitness/deload.ts`:
  - **Stalled**: distinct exercises of the routine (`RoutineExercise`, all
    days) whose engine suggestion (`suggestProgression`, same inputs as the
    Workout DTO with the routine's params) is `STALLED`; 3 or more → signal.
  - **Readiness** (user decision 2026-12-01): COMPLETED sessions dated in the
    last 14 days (today − 13 … today) with a readiness check; per session
    `(sleep + energy + (6 − pain)) / 3`; at least 3 checks and their average
    ≤ 2 → signal.
  - **Quiet** (user decision): no signal while a deload week is scheduled or
    running, nor until 21 days after the end of the last one.
  - Result: `{ kind: "suggest", reasons: string[], startDate }` with the next
    week's Monday, or `{ kind: "none" }`. Reasons: "4 ejercicios estancados:
    A, B, C, D" and/or "Estado medio 1.8 en las últimas 2 semanas (4 checks)".
- **Deload rule** in `modifiers.ts` (user decisions): `ModifierContext.deload:
  boolean`; precedence **deload > return > elbow > readiness > normal**. With
  history: weight `deloadWeight(base, loadStep)`, reps `repMin` (null → last
  reps), status `DELOAD_LOAD`, mode `DELOAD`, `targetRir` unchanged; bodyweight
  → `HOLD` repeating the last session. No history → the engine's first-time
  suggestion with mode `DELOAD`. Reason: "Semana de descarga: baja a 54 kg,
  mitad de series." / "Semana de descarga: mitad de series."
- **Half sets** - `createSession` on a date inside a deload week creates
  `ceil(sets / 2)` sets per routine exercise and appends " · descarga" to the
  target text; the engine then shapes the suggestion to that count.
- **DTO** - `SessionDto.deload: boolean` (session date inside a deload week);
  the context passes it to `suggestWithModifiers`.
- **API**:
  - `POST /api/fitness/deload` (no body) schedules the next week (Monday after
    the current ISO week, local date). Idempotent: an existing row for that
    Monday returns it (200); otherwise 201. 409 "Ya hay una descarga
    programada" when another week is scheduled or running.
  - `DELETE /api/fitness/deload/[id]` removes a scheduled or running week
    (404 when it does not exist, 409 when it already ended). Sessions already
    created keep their sets.
- **UI - Fitness dashboard** card "Descarga", rendered only when there is
  something to show:
  - Suggest: the reasons and "Aplicar la semana del 7 dic"; on success the card
    switches to scheduled; errors with `role="alert"`.
  - Scheduled / running: "Semana de descarga: 7–13 dic" (+ "en curso" while
    running) and "Cancelar" with an inline confirmation, like "Descartar".
- **UI - Workout**: a "Descarga" chip next to the session name while
  `deload` is true (next to the return chip when both apply).

## Out of scope

- Changing the detection thresholds, a settings surface for them, or
  notifications. Read API fields (34e).
- Halving sets of a session created before the deload was applied, or of
  exercises added mid-session (they keep 3 sets).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure logic** - `deloadSignal`, `readinessScore`, the deload rule and
   precedence in `modifiers.ts`.
   **Done when:** `npm test` covers: 2 stalled → none, 3 → suggest with names;
   readiness average 2.0 with 3 checks → suggest, 2.1 → none, 2 checks → none,
   sessions older than 14 days ignored, pain inverted; quiet while scheduled,
   running, 20 days after the end, and not 22 days after; next Monday from a
   Sunday and from a Monday; deload rule (60 kg step 2.5 → 52.5 at repMin,
   bodyweight HOLD, first time, beats return and elbow 8); the existing 33a
   tests still pass with `deload: false`.
2. [x] **Data, API and session wiring** - migration, `loadDeloadState`,
   POST/DELETE routes, half sets in `createSession`, `deload` in the DTO.
   **Done when:** `prisma migrate dev` applies the additive migration;
   typecheck, tests and build pass.
3. [x] **UI** - dashboard card and Workout chip.
   **Done when:** lint and build pass; manual try: with the signal, apply the
   deload, see the scheduled card, cancel it; a session started inside the
   week shows "Descarga", half the sets and deload suggestions.

## Files / areas

- `prisma/schema.prisma` + new migration.
- New `src/lib/fitness/deload.ts` (+ test); `src/lib/fitness/modifiers.ts`
  (+ test).
- New loader in `src/lib/fitness/deload-state.ts` (Prisma), used by the
  dashboard and the routes.
- New `src/app/api/fitness/deload/route.ts`,
  `src/app/api/fitness/deload/[id]/route.ts`.
- `src/lib/fitness/sessions.ts` (`createSession`, `toDto`).
- `src/app/fitness/page.tsx` + new `src/components/fitness/DeloadCard.tsx`;
  `src/components/fitness/ActiveWorkout.tsx` (chip).

## Data / contracts

```ts
// deload.ts
function readinessScore(r: { sleep: number; energy: number; pain: number }): number; // (s + e + 6 − p) / 3
function deloadSignal(input: {
  today: string;                                   // YYYY-MM-DD
  stalled: string[];                               // exercise names
  checks: { date: string; score: number }[];       // completed sessions with readiness
  weeks: { startDate: string }[];                  // existing deload weeks
}): { kind: "suggest"; reasons: string[]; startDate: string } | { kind: "none" };

// modifiers.ts
type ModifierContext = { deload: boolean; returnSession; readiness; elbowPain };
type SuggestionMode = "DELOAD" | "RETURN" | "PROTECTED" | "READINESS" | "NORMAL";

// deload-state.ts
type DeloadState =
  | { kind: "none" }
  | { kind: "suggest"; reasons: string[]; startDate: string }
  | { kind: "scheduled" | "running"; id: number; startDate: string; endDate: string };

// API
POST /api/fitness/deload        -> 201 | 200 { id, startDate } | 409 { error }
DELETE /api/fitness/deload/[id] -> 200 { ok: true } | 404 | 409 { error }
```

## Testing

Vitest (`npm test`) for `deloadSignal`, `readinessScore` and the deload rule.
No browser harness: API and UI are proven by typecheck, lint, build and the
manual try; no live evidence is claimed unless run.

## Notes for the AI

- User decisions (2026-12-01): deload = −10 % weight at repMin and half the
  sets (rounded up); readiness score = mean of sleep, energy and 6 − pain, ≥ 3
  checks in 14 days, average ≤ 2; quiet while scheduled/running and 21 days
  after; deload beats return, elbow and readiness.
- Dates use date keys and the helpers in `week.ts` (`weekStart`, `addDays`,
  `daysBetween`); no clock inside pure functions.
- The 33a context gains a required `deload` field; update its callers and the
  test helper, keeping 33a behavior unchanged when it is false.
- Migrations: `prisma migrate dev` with a named additive migration; never
  `db push`. Follow the existing route-handler patterns (`parseId`,
  `jsonError`).
- Verify baseline: no `Verify` command is declared; `npm test` (502),
  `npm run lint` and `npm run build` passed on this tree during 34c's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7764,"specSha256":"932a68c47ba5df6c680d486053075baba57ca8082d08a13835659d842b32c5bd","branch":"refs/heads/feature/detector-de-deload","head":"a16d0599b6ca350efb2dae23acad5df5baffe100","baseRef":"refs/heads/master","baseCommit":"a16d0599b6ca350efb2dae23acad5df5baffe100","sourceTree":"9dfc39e63dd15b91354729934fd92b85f7c8daec","absentOptional":[]} -->
