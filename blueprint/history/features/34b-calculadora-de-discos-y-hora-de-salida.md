# Feature: Calculadora de discos y hora de salida

**From build-plan:** feature 34b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/calculadora-de-discos-y-hora-de-salida`

## Goal

Two aids in the active workout: for BARBELL exercises, the plates to load per
side for the set being worked (bar and plates editable in /ajustes); and an
estimated finish time from the user's real pace, with a soft warning when the
session is heading past 75 min (editable).

## In scope

- **Data (one additive migration)** on `FitnessSettings`:
  - `barWeightKg Decimal(5,2) @default(20)`.
  - `plateSizesKg Decimal(5,2)[] @default([25, 20, 15, 10, 5, 2.5, 1.25])` -
    available plate sizes; pairs are unlimited.
  - `sessionWarnMin Int @default(75)`.
- **Plate calculator** - pure `platesPerSide(totalKg, barKg, plates)` in a
  new `src/lib/fitness/plates.ts`. The logged weight is the **total including
  the bar** (user decision 2026-12-01):
  - `totalKg < barKg` → `{ kind: "below-bar" }`;
  - `totalKg === barKg` → `{ kind: "bar-only" }`;
  - otherwise per side = `(total − bar) / 2`, filled greedily from the largest
    plate down (unlimited pairs) → `{ kind: "plates", perSide: number[],
    missingKg }`, `missingKg` = per-side amount left unloaded (0 when exact),
    two decimals, no float residue.
- **Plate list parsing** - pure `parsePlateList(text)` for the /ajustes field:
  sizes separated by spaces or `;`, decimal comma or dot ("25 20 2,5 1.25"),
  each 0.25..50 kg and a multiple of 0.25, 1..10 sizes, duplicates removed,
  sorted descending; otherwise a Spanish error message.
- **Finish time** - pure `estimateFinish(...)` in a new
  `src/lib/fitness/finish-time.ts`:
  - Pace = average seconds per completed set over the last 10 COMPLETED
    sessions (sum of `durationMin × 60` ÷ sum of completed sets with reps > 0;
    sessions with 0 such sets are skipped). Computed server-side.
  - With no history: today's pace (elapsed ÷ completed sets) once at least one
    set is completed; before that, no estimate.
  - End = now + remaining sets (not completed) × pace. Only sets count; no
    warmup, cooldown or cardio (user decision 2026-12-01). With 0 remaining
    sets, no estimate.
  - Warning when end − `startedAt` > `sessionWarnMin` minutes.
- **DTO** - `SessionDto` gains `paceSecPerSet: number | null` (history pace)
  and `plates: { barKg: number; platesKg: number[] }`; each exercise gains
  `barbell: boolean` (`equipment === "BARBELL"`).
- **UI - exercise card** (BARBELL only): under the sets, one line for the
  first set not completed whose weight input parses:
  "Por lado: 20 + 5 + 1.25", "Solo la barra (20 kg)", "Menos que la barra
  (20 kg)", or with leftover "Por lado: 20 + 5 · faltan 0.5 kg por lado".
  Hidden when that input is empty or invalid, or every set is completed.
  Updates as the user types.
- **UI - header**: under the set counter, "Salida ~19:45" (local time,
  `HH:MM`) when there is an estimate; with the warning, the line reads
  "Salida ~20:10 · 82 min" in the amber status color. No modal, no sound.
  Recomputed with the existing elapsed-time tick.
- **UI - /ajustes** (`TrainingSettingsCard`): "Barra" (kg), "Discos
  disponibles" (text, parsed with `parsePlateList`, shown as "25 20 15 10 5
  2.5 1.25") and "Aviso de duración" (min, integer 20..240). Same autosave,
  inline `role="alert"` errors and `aria-invalid` as the existing fields.
  `barWeightKg` 1..50 kg, multiple of 0.25.

## Out of scope

- Plate inventory counts, collars, per-exercise bars, kg/lb.
- Rest or time estimates per exercise; push notifications for the warning.
- The post-session summary (34c) and read API fields (34e).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure logic** - `platesPerSide`, `parsePlateList`, `estimateFinish`.
   **Done when:** `npm test` covers: 60 kg → [20]; 100 kg → [25, 15];
   62.5 → [20, 1.25]; 61 kg → [20] missing 0.5; 20 kg → bar-only; 15 kg →
   below-bar; a custom set without 25/15 (100 kg → [20, 20]; 70 kg → [20, 5]); parse
   "25 20 2,5 1.25", "10;5", duplicates, empty, 0, 0.3 and 11 sizes; finish
   with history pace, today's pace fallback, no sets done and no history → none,
   0 remaining → none, warning just above and at exactly the limit (not warned).
2. [x] **Settings** - migration, values/defaults, validation, /ajustes fields.
   **Done when:** `prisma migrate dev` applies the additive migration; `npm
   test` covers the new settings validation; lint and build pass; manual try:
   change the bar, plates and warning in /ajustes and reload.
3. [x] **DTO and Workout UI** - pace query, `plates`, `barbell`, card line,
   header estimate.
   **Done when:** typecheck, tests, lint and build pass; manual try: a BARBELL
   exercise shows the per-side plates for its next set and updates while
   typing; the header shows "Salida ~HH:MM" and turns amber past the limit.

## Files / areas

- `prisma/schema.prisma` + new migration.
- New `src/lib/fitness/plates.ts`, `src/lib/fitness/finish-time.ts` (+ tests).
- `src/lib/fitness/params.ts`, `settings.ts`, `src/lib/validation/fitness.ts`
  (+ test), `src/components/ajustes/TrainingSettingsCard.tsx`.
- `src/lib/fitness/sessions.ts` (`toDto`), `src/components/fitness/ActiveWorkout.tsx`,
  `ExerciseCard.tsx`.

## Data / contracts

```ts
// FitnessSettingsValues additions
barWeightKg: number;      // default 20
plateSizesKg: number[];   // default [25, 20, 15, 10, 5, 2.5, 1.25], descending
sessionWarnMin: number;   // default 75

// SessionDto additions
paceSecPerSet: number | null;
plates: { barKg: number; platesKg: number[] };
exercises[i].barbell: boolean;

// plates.ts
type PlateResult =
  | { kind: "below-bar" }
  | { kind: "bar-only" }
  | { kind: "plates"; perSide: number[]; missingKg: number };
function platesPerSide(totalKg: number, barKg: number, platesKg: number[]): PlateResult;
function parsePlateList(text: string): { ok: true; value: number[] } | { ok: false; error: string };

// finish-time.ts
function estimateFinish(input: {
  startedAtMs: number; nowMs: number;
  doneSets: number; remainingSets: number;
  historyPaceSec: number | null; warnMin: number;
}): { endMs: number; totalMin: number; warn: boolean } | null;
```

`PUT /api/fitness/settings` accepts the three new keys (`plateSizesKg` as a
number array, validated as above); errors keep the `{ error, field }` shape.

## Testing

Vitest (`npm test`) for the three pure functions and the settings validation.
No browser harness: UI is proven by lint, build and the manual try; no live
evidence is claimed unless run.

## Notes for the AI

- User decisions (2026-12-01): logged barbell weight is total with bar; bar
  20 kg + plates 25/20/15/10/5/2.5/1.25 with unlimited pairs; pace = seconds
  per set from the last 10 sessions, today's pace as fallback; only sets count.
- Time is rendered client-side after mount (like `useElapsed`) to avoid a
  server/client mismatch; format with the browser's local time.
- Migrations: `prisma migrate dev` with a named additive migration; never
  `db push`. Prisma's Postgres `Decimal[]` with a list default needs checking
  in this Prisma version; if unsupported, use `Float[]` and round to 2
  decimals when reading.
- Verify baseline: no `Verify` command is declared; `npm test` (480),
  `npm run lint` and `npm run build` passed on this tree during 34a's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7550,"specSha256":"c91dfffafacc42868196b3351c8b648480f12a332041de9d2c1fece6de1c2466","branch":"refs/heads/feature/calculadora-de-discos-y-hora-de-salida","head":"7c4effc8d5006489db06843dc642de7acec64c57","baseRef":"refs/heads/master","baseCommit":"7c4effc8d5006489db06843dc642de7acec64c57","sourceTree":"862feb0ad0458bd1e18dfe2d2f1113bc74d63637","absentOptional":[]} -->
