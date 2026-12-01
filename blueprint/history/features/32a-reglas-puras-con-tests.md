# Feature: Reglas puras con tests

**From build-plan:** feature 32a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/reglas-puras-con-tests`

## Goal

A pure, deterministic double-progression engine: given today's parameters for
an exercise (rep range, target RIR, load step, progression speed, planned
sets) and its recent history, return one suggestion — `UP_WEIGHT`, `ADD_REP`,
`HOLD`, `DELOAD_LOAD` or `STALLED` — with the target weight and reps per set and
a one-line Spanish explanation. Same inputs, same suggestion. Nothing is shown
in the app yet: 32b wires it into Workout.

## In scope

- **Module** `src/lib/fitness/progression.ts`, no Prisma, no clock, no I/O.
- **Inputs.**
  - `params`: `repMin`, `repMax`, `targetRir` (from today's session exercise,
    i.e. the day's routine; the caller falls back to the exercise defaults),
    `loadStep` (already resolved with `loadStepFor`; `null` = bodyweight or no
    equipment), `speed` (`FAST | NORMAL | SLOW | PROTECTED`), `plannedSets`.
  - `history`: previous COMPLETED sessions of this exercise, **newest first**,
    each with its working sets in order — completed sets with reps > 0 —
    as `{ weightKg, reps, rir }`; `rir` may be `null` (every session before 32b,
    and sets where it was not recorded). Sessions with no working sets are
    ignored. Only the 5 newest sessions are used.
- **Definitions.**
  - *Base weight* of a session: the highest `weightKg` among its working sets.
  - *All at top*: every working set has `reps ≥ repMax`.
  - *Below floor*: some working set has `reps < repMin`.
  - *e1RM* (Epley) of a set: `weightKg × (1 + reps / 30)`; of a session: the
    highest of its sets.
  - *Last RIR*: the `rir` of the last working set of the last session.
- **Rules, first match wins** (L = last session, P = the one before):
  1. **No history** → `HOLD`, weight `null`, reps `repMin`: "Primera vez: elige
     un peso que te deje RIR {targetRir}."
  2. **No range** (`repMin` or `repMax` null) → `HOLD`, repeat L: "Sin rango de
     reps definido: repite la última sesión."
  3. **PROTECTED and last RIR < targetRir** (both known) → `HOLD`, repeat L.
  4. **DELOAD_LOAD**: L and P are both below floor at the same base weight →
     weight `floor(base × 0.9 / loadStep) × loadStep`, but at least one step
     below base and never below 0; reps `repMin`. Bodyweight (`loadStep`
     null) → `HOLD` instead ("quita reps o usa una variante más fácil").
  5. **UP_WEIGHT**: L is all at top, last RIR ≥ targetRir or unknown, and —
     for `SLOW` and `PROTECTED` — P is also all at top at the same base weight.
     Weight = base + steps × loadStep (`FAST` 2 steps, others 1), rounded to
     the nearest multiple of `loadStep` (ties up); reps `repMin`. Bodyweight →
     `HOLD`: "En el tope del rango: añade lastre."
     SLOW/PROTECTED with only L at top → `HOLD`: "Una sesión más en el tope del
     rango antes de subir."
  6. **STALLED**: at least 5 sessions, base weight > 0, and the best e1RM of the
     4 newest is not above the e1RM of the 5th → repeat L, flagged stalled.
  7. **HOLD**: L below floor (first time) → repeat L.
  8. **ADD_REP**: otherwise (all ≥ repMin, some < repMax) → same base weight,
     each set's reps + 1, capped at `repMax`.
- **Output** `{ status, sets: { weightKg: number | null, reps: number }[],
  reason }` with exactly `plannedSets` entries: set *i* uses L's set *i*; extra
  sets copy the last one. `reason` is one Spanish line with the numbers
  filled in (weights without trailing zeros, "PC" for 0 kg like
  `formatSet`).
- **Determinism:** no `Date`, no randomness; the same inputs give a deeply
  equal output.

## Out of scope

- RIR chips, `SetLog.rir`, the status chip and prefilled inputs (32b).
- Return mode, readiness and the elbow rule beyond the `PROTECTED` modifier
  (33a/33b).
- Loading history from the database, the read API's `progression-status`
  (34e), substitutes for STALLED (34a), plate calculator (34b).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Core rules** - types, helpers (base weight, e1RM, rounding), rules 1,
   2, 4, 5 (NORMAL), 7 and 8, and the output shaping.
   **Done when:** `npm test` covers: no history; no range; ADD_REP
   (`[10, 9, 8]` in 8–12 → `[11, 10, 9]`, cap at repMax); UP_WEIGHT at the top
   with RIR unknown and with RIR ≥ target; no UP when last RIR < target;
   HOLD on the first set below repMin; DELOAD after two sessions below at the
   same weight (`60 kg`, step 2.5 → `52.5`; `20 kg`, step 5 → `15`) and not when
   the weight changed; mixed weights use the highest; `plannedSets` longer and
   shorter than L; bodyweight at the top and when deloading.
2. [x] **Modifiers and STALLED** - FAST, SLOW, PROTECTED and rule 6.
   **Done when:** `npm test` covers: FAST +2 steps; SLOW/PROTECTED need two
   sessions at the top at the same weight (one → HOLD with its reason);
   PROTECTED with last RIR below target → HOLD even at the top; STALLED with
   5 sessions and no e1RM gain, not with 4, not when the 4 newest improve, not
   for bodyweight; rounding to the step (`47.5 + 5` with step 5 → `55`); the
   same inputs twice give equal outputs; the reasons contain the numbers.

## Files / areas

- New: `src/lib/fitness/progression.ts` (+ `progression.test.ts`).
- Reused (types only): `ProgressionSpeed` from `src/lib/fitness/params.ts`.

## Data / contracts

```ts
type ProgressionParams = {
  repMin: number | null; repMax: number | null; targetRir: number | null;
  loadStep: number | null; speed: "FAST" | "NORMAL" | "SLOW" | "PROTECTED";
  plannedSets: number;
};
type HistorySet = { weightKg: number; reps: number; rir: number | null };
type HistorySession = { sets: HistorySet[] }; // newest first
type Suggestion = {
  status: "UP_WEIGHT" | "ADD_REP" | "HOLD" | "DELOAD_LOAD" | "STALLED";
  sets: { weightKg: number | null; reps: number }[];
  reason: string;
};
function suggestProgression(params: ProgressionParams, history: HistorySession[]): Suggestion;
```

No database, API or UI change.

## Testing

Vitest only (`npm test`): the cases listed in each step. There is nothing to
check in the browser until 32b.

## Notes for the AI

- The thresholds above were chosen by the user from the proposal on
  2026-11-30; do not tune them without asking.
- `targetRir` null (old exercises without defaults) makes every RIR condition
  "unknown", never a failure.
- Keep weights as numbers with two decimals at most; no floating-point
  residue (`52.50000001`) in outputs or reasons.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6708,"specSha256":"eb70d8c7e867f8a4184845a0e3ad0fc1e162a70e49a455d81bcfedb5659f0179","branch":"refs/heads/feature/reglas-puras-con-tests","head":"d87e30df2aca4eac5d45e74a83446ba200fd37d2","baseRef":"refs/heads/master","baseCommit":"d87e30df2aca4eac5d45e74a83446ba200fd37d2","sourceTree":"b6552ebdf1984832ccea122169992d6bd43c72cb","absentOptional":[]} -->
