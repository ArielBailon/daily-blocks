# Feature: API v1 ampliada

**From build-plan:** feature 34e
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/api-v1-ampliada`

## Goal

Expose in the read API (`/api/v1/fitness/*`, Bearer `API_READ_TOKEN` or the
session cookie, GET only) the data features 31–34 added, plus a new
`GET /api/v1/fitness/progression-status` with the engine's current suggestion
per routine exercise, and document all of it in `docs/fitness-api.md`. All
changes are **additive**: existing fields keep their names, types and meaning.

## In scope

- **`sessions`** (`loadSessionsRange`):
  - Per session: `readiness` (`{ sleep, energy, pain } | null`, pain 1 =
    none, 5 = worst), `returnSession` (`1 | 2 | 3 | null`), `elbowPain`
    (`0..10 | null`), `deload` (boolean: date inside a deload week) and
    `tonnageKg` (Σ kg × reps of the completed sets, rounded to whole kg, using
    `tonnage` from 34c).
  - Per exercise: `params` (`{ repMin, repMax, targetRir }` snapshot, each
    nullable) and `replacedFrom` (slug of the original exercise, or null).
  - Per set: `rir` (`0..3 | null`, 3 = "3+") and `restSec` (`restSecActual`,
    or null).
- **`routine`** (`loadRoutine`), per exercise: `repMin`, `repMax`,
  `progressionSpeed`, `category`, `equipment`, `restSec` and `loadStepKg`
  (resolved with the `/ajustes` defaults, `loadStepKg` null for bodyweight),
  `substitutes` (slugs of the explicit substitutes).
- **`summary`** (`loadSummary`): `deload` = the 34d `DeloadState`
  (`{ kind: "none" }`, `"suggest"` with `reasons` and `startDate`, or
  `"scheduled"`/`"running"` with `startDate` and `endDate`; the internal `id`
  is omitted).
- **New `GET /api/v1/fitness/progression-status`** (no parameters):
  `{ asOf, deload, exercises: [...] }` with one entry per distinct exercise of
  the routine (first routine slot's params, routine order): `exercise` (slug),
  `name`, `progressionSpeed`, `params` (`{ repMin, repMax, targetRir,
  loadStepKg, plannedSets }`), `lastSession` (`{ date, sets: [{ weightKg,
  reps, rir }] } | null`) and `suggestion` (`{ status, sets: [{ weightKg,
  reps }], reason }`) from `suggestProgression`. Day modifiers (readiness,
  return, elbow, deload) are **not** applied: they depend on the day the
  session starts; `deload` at the top tells the agent whether a deload week is
  running or scheduled. Errors: 500 `{ error }` like the other endpoints.
- **Shared loader** - extract the routine-suggestion computation that 34d
  added inside `deload-state.ts` into `loadRoutineStatus()` in a new
  `src/lib/fitness/routine-status.ts`; the deload detector keeps using it for
  its STALLED count (behavior unchanged).
- **Docs** - `docs/fitness-api.md`: the new fields in the Sesiones, Rutina and
  Resumen examples and field notes, and a new "Estado de progresión" section
  with an example and the status meanings (`UP_WEIGHT`, `ADD_REP`, `HOLD`,
  `DELOAD_LOAD`, `STALLED`).

## Out of scope

- Write endpoints, new auth, CORS, pagination changes, `progression` (per
  exercise e1RM) changes.
- Exposing the in-progress session or the plate/finish-time settings.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Shared routine status** - `loadRoutineStatus()` and the deload
   detector moved onto it.
   **Done when:** typecheck passes and the existing tests (deload, modifiers)
   still pass; `deload-state.ts` no longer computes suggestions itself.
2. [x] **New fields** - sessions, routine and summary.
   **Done when:** typecheck, tests and build pass; every existing field is
   unchanged (diff review); manual try: `curl` with the token shows the new
   fields.
3. [x] **progression-status and docs** - the route and the documentation.
   **Done when:** lint and build pass and list the new route; manual try:
   `curl -H "Authorization: Bearer $API_READ_TOKEN" .../progression-status`
   returns one entry per routine exercise; the docs show every new field.

## Files / areas

- `src/lib/fitness/api-v1.ts`; new `src/lib/fitness/routine-status.ts`;
  `src/lib/fitness/deload-state.ts`.
- New `src/app/api/v1/fitness/progression-status/route.ts`.
- `docs/fitness-api.md`.

## Data / contracts

```ts
// sessions[i] additions
readiness: { sleep: number; energy: number; pain: number } | null;
returnSession: 1 | 2 | 3 | null;
elbowPain: number | null;
deload: boolean;
tonnageKg: number;
// sessions[i].exercises[j] additions
params: { repMin: number | null; repMax: number | null; targetRir: number | null };
replacedFrom: string | null;          // slug
// sessions[i].exercises[j].sets[k] additions
rir: number | null;                   // 0..3, 3 = "3+"
restSec: number | null;

// routine.days[i].exercises[j] additions
repMin: number | null; repMax: number | null;
progressionSpeed: "FAST" | "NORMAL" | "SLOW" | "PROTECTED";
category: "COMPOUND_MAIN" | "COMPOUND_SECONDARY" | "ISOLATION" | "SMALL" | null;
equipment: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "BODYWEIGHT" | null;
restSec: number; loadStepKg: number | null; substitutes: string[];

// summary addition
deload: { kind: "none" }
  | { kind: "suggest"; reasons: string[]; startDate: string }
  | { kind: "scheduled" | "running"; startDate: string; endDate: string };

// GET /api/v1/fitness/progression-status
{ asOf: string; deload: <as above>; exercises: {
    exercise: string; name: string; progressionSpeed: string;
    params: { repMin; repMax; targetRir; loadStepKg; plannedSets };
    lastSession: { date: string; sets: { weightKg: number; reps: number; rir: number | null }[] } | null;
    suggestion: { status: SuggestionStatus; sets: { weightKg: number | null; reps: number }[]; reason: string };
}[] }
```

## Testing

No new pure logic beyond a move: the existing Vitest suites (engine, deload)
cover it. The endpoints are proven by typecheck, lint, build and a manual
`curl`; no live evidence is claimed unless run.

## Notes for the AI

- Additive only: do not rename, retype or remove any documented field; the
  personal fitness agent already reads them.
- Avoid one query per session or exercise: extend the existing `include`s and
  reuse the batched history query.
- `category` values: check the `ExerciseCategory` enum in `schema.prisma`
  before documenting them.
- Verify baseline: no `Verify` command is declared; `npm test` (514),
  `npm run lint` and `npm run build` passed on this tree during 34d's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6523,"specSha256":"ec6662dfe6cc547baae650883bfc05fb05856150ec71c7fa08ec70a4852dea5d","branch":"refs/heads/feature/api-v1-ampliada","head":"bbf3a32c75cf7b917a5da3133783518fd98f3fa8","baseRef":"refs/heads/master","baseCommit":"bbf3a32c75cf7b917a5da3133783518fd98f3fa8","sourceTree":"2d8ec38bc8f99c66369ca79b508cc1ff1b12dcab","absentOptional":[]} -->
