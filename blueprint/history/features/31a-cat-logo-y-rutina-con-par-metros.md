# Feature: Catálogo y rutina con parámetros

**From build-plan:** feature 31a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/cat-logo-y-rutina-con-par-metros`

## Goal

Give every exercise and every routine slot the parameters the Workout Engine
needs: category (rest time), equipment (load step), progression speed,
substitutes, fixed notes, rep range, target RIR and supersets. Store them in
the database with safe defaults, seed them from the user's routine, copy the
day's values into each new session so later suggestions are reproducible, and
let the user edit the global defaults (rest per category, load step per
equipment) in `/ajustes`. Nothing in the Workout screen changes yet: 31b (rest
timer), 31c (steppers and notes) and 32 (progression) consume this data.

## In scope

- **Enums:** `ExerciseCategory` (`COMPOUND_MAIN | COMPOUND_SECONDARY |
  ISOLATION | SMALL`), `Equipment` (`BARBELL | DUMBBELL | MACHINE | CABLE |
  BODYWEIGHT`), `ProgressionSpeed` (`FAST | NORMAL | SLOW | PROTECTED`).
- **`Exercise`** gains: `category?`, `equipment?`, `progressionSpeed`
  (default `NORMAL`), `restSec?` (overrides the category default), `loadStep?`
  (kg; overrides the equipment default), `repMin?`, `repMax?`, `targetRir?`
  (exercise-level defaults, used when the exercise is added outside the
  routine), `notes?` (fixed notes: seat, grip, plate) and `substituteIds Int[]`.
  `primaryMuscle` is **derived** from the existing `muscles` map with the
  existing `primaryMuscle()` helper instead of a new column, so it can never
  disagree with the volume data.
- **`RoutineExercise`** gains `repMin`, `repMax` and `supersetGroup?` (e.g.
  `"A"`; order inside the group is the routine order). The existing `rir`
  column already is the day's target RIR and the existing `note` already is the
  day's note; both are kept, not duplicated.
- **`SessionExercise`** gains nullable `repMin`, `repMax`, `targetRir` and
  `supersetGroup`, copied when a session starts (and from the exercise defaults
  when an exercise is added mid-session). Old sessions keep `null`.
- **`FitnessSettings`** (single row): rest per category and load step per
  equipment, created by the seed only when missing (the seed never overwrites
  the user's edits).
- **Rep-range rule:** a single number `N` in the routine becomes `repMin = N`,
  `repMax = N + 2`; a range `a–b` is used as is. The routine's `reps` text stays
  as written for display.
- **Seed** (idempotent) fills category, equipment, speed, substitutes,
  exercise-level defaults and the supersets from the tables below.
- **Pure helpers with tests:** `parseRepRange`, `restSecFor(exercise,
  settings)` and `loadStepFor(exercise, settings)` (exercise override → setting
  for its category/equipment; `BODYWEIGHT` → no load step; no category →
  ISOLATION rest; no equipment → no load step).
- **`/ajustes` "Entrenamiento" card:** edit the four rest times (seconds) and
  the four load steps (kg), auto-saved like the rest of the app, through
  `GET`/`PUT /api/fitness/settings`.

## Out of scope

- Using the data in the Workout UI: rest timer (31b), steppers and showing or
  editing fixed notes (31c), progression and suggestions (32), substitutes UI
  (34a), plate calculator settings (34b), return-mode threshold (33b).
- Per-exercise editing UI (the routine editor is on hold); per-exercise values
  are changed in the seed.
- Removing `Exercise.isElbowFriendly` (unused; left in place, superseded by
  `PROTECTED`).
- Changing the read API (34e).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Schema and pure helpers** - enums and columns above plus
   `FitnessSettings`, one additive migration; `src/lib/fitness/params.ts` with
   `parseRepRange`, `restSecFor`, `loadStepFor` and the default settings.
   **Done when:** the migration only creates enums, adds nullable or defaulted
   columns and creates `FitnessSettings` (SQL shown before it is applied to the
   remote database); `npm test` covers `"8"` → 8–10, `"12–15"` and `"12-15"` →
   12–15, `"6–8"` → 6–8, invalid text → `null`, rest override vs category vs
   missing category, load step override vs equipment, bodyweight and missing
   equipment.
2. [x] **Seed** - `seed-data.ts` tables for category, equipment, speed,
   substitutes and supersets; `prisma/seed.ts` writes them, derives
   `repMin`/`repMax` from `reps`, sets exercise-level defaults from the
   exercise's first routine slot (Monday first), resolves substitutes by slug,
   and creates `FitnessSettings` only if absent.
   **Done when:** `npm test` checks the data: every exercise has a category
   and equipment, every substitute slug exists and is active, every superset
   group has exactly two consecutive slots on the same day, both triceps
   exercises are `PROTECTED` with target RIR ≥ 2 (rompecráneos 3); `npm run
   db:seed` runs twice without error and the database matches the tables.
3. [x] **Session snapshot** - `createSession` copies `repMin`, `repMax`,
   `rir` → `targetRir` and `supersetGroup`; adding an exercise mid-session
   copies the exercise defaults. A pure builder for the copied fields gets a
   test.
   **Done when:** tests pass for both paths, and starting a session after the
   seed shows the new columns filled in the database while History still
   shows older sessions unchanged.
4. [x] **Settings card and API** - `GET`/`PUT /api/fitness/settings` (zod:
   rest 0–900 s, integers; load step 0.25–50 kg, multiples of 0.25),
   `TrainingSettingsCard` in `/ajustes`.
   **Done when:** lint, typecheck, tests and build pass; with `npm run dev`,
   the card shows the defaults, an edit persists across reloads, an
   out-of-range value shows an inline error next to its field and is not
   saved, and the API answers `401` without a session.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (35 files, 340 tests) and
  `npm run build` pass.
- Migration `20261130181013_exercise_params` applied with `prisma migrate
  deploy`; `npm run db:seed` ran twice without error. A script compared the
  remote database with `EXERCISES`, `EXERCISE_PARAMS` and `ROUTINE`: every
  exercise has its category, equipment, speed and substitutes, every routine
  slot its parsed range, RIR and superset (Upper A at orders 8 and 9), one
  `FitnessSettings` row with the defaults, and the 104 older
  `SessionExercise` rows kept `null`.
- Against `npm run dev` (port 3001): `GET`/`PUT /api/fitness/settings` → 401
  without a session. In the browser, the card showed the defaults; Aislamiento
  → 75 persisted across a reload; `1000` s and `0.3` kg showed inline
  `role="alert"` errors and were not saved. Leaving the page within the
  600 ms debounce lost the edit, so the card now flushes pending changes with
  `keepalive` on `pagehide`, `visibilitychange` and unmount, like
  `useSessionAutosave`; retested, the edit persisted. Settings left at the
  defaults.
- Session #31 (Lun · Push) started from Workout: all nine routine exercises
  copied `repMin`/`repMax`/`targetRir` (`supersetGroup` null, Monday has no
  superset); Curl bayesiano added mid-session copied its defaults (10–12,
  RIR 1, no superset). The session was then discarded.

## Files / areas

- New: `src/lib/fitness/params.ts` (+ test), `src/app/api/fitness/settings/route.ts`,
  `src/components/ajustes/TrainingSettingsCard.tsx`,
  `prisma/migrations/<ts>_exercise_params/`.
- Changed: `prisma/schema.prisma`, `src/lib/fitness/seed-data.ts` (+ test),
  `prisma/seed.ts`, `src/lib/fitness/sessions.ts`,
  `src/lib/validation/fitness.ts`, `src/app/ajustes/page.tsx`.

## Data / contracts

### Defaults (`FitnessSettings`, editable in `/ajustes`)

| Setting | Default |
| --- | --- |
| Rest COMPOUND_MAIN / COMPOUND_SECONDARY / ISOLATION / SMALL | 180 / 150 / 90 / 60 s |
| Load step BARBELL / DUMBBELL / MACHINE / CABLE | 2.5 / 2 / 5 / 2.5 kg |
| BODYWEIGHT | no load step (progresses by reps) |

DUMBBELL 2 kg means 1 kg per hand. `FitnessSettings` columns:
`id Int @id @default(1)`, `restCompoundMainSec`, `restCompoundSecondarySec`,
`restIsolationSec`, `restSmallSec` (Int), `loadStepBarbellKg`,
`loadStepDumbbellKg`, `loadStepMachineKg`, `loadStepCableKg`
(`Decimal(5,2)`).

### Routine exercises (from the master plan)

| Exercise | Category | Equipment | Speed |
| --- | --- | --- | --- |
| Press inclinado con barra | COMPOUND_MAIN | BARBELL | NORMAL |
| Press plano con barra | COMPOUND_MAIN | BARBELL | NORMAL |
| Dominadas | COMPOUND_MAIN | BODYWEIGHT | NORMAL |
| Prensa de piernas | COMPOUND_MAIN | MACHINE | FAST |
| Jalón al pecho en máquina | COMPOUND_SECONDARY | MACHINE | FAST |
| Remo sentado en máquina, agarre neutro | COMPOUND_SECONDARY | MACHINE | FAST |
| Remo sentado en polea, barra ancha | COMPOUND_SECONDARY | CABLE | FAST |
| Jalón unilateral arrodillado en polea | COMPOUND_SECONDARY | CABLE | FAST |
| Press de hombro en máquina | COMPOUND_SECONDARY | MACHINE | NORMAL |
| Prensa con pies altos y separados | COMPOUND_SECONDARY | MACHINE | NORMAL |
| Pull-through en polea | COMPOUND_SECONDARY | CABLE | NORMAL |
| Hiperextensiones en banco 45° | COMPOUND_SECONDARY | BODYWEIGHT | NORMAL |
| Aperturas en máquina | ISOLATION | MACHINE | NORMAL |
| Elevaciones laterales en máquina | ISOLATION | MACHINE | SLOW |
| Pullover en polea de pie | ISOLATION | CABLE | NORMAL |
| Pec deck inverso | ISOLATION | MACHINE | SLOW |
| Face pull en polea | ISOLATION | CABLE | SLOW |
| Curl bayesiano en polea | ISOLATION | CABLE | NORMAL |
| Curl martillo con mancuernas | ISOLATION | DUMBBELL | NORMAL |
| Encogimientos con barra | ISOLATION | BARBELL | NORMAL |
| Extensión de cuádriceps | ISOLATION | MACHINE | FAST |
| Curl femoral sentado | ISOLATION | MACHINE | FAST |
| Aducción de cadera en máquina | ISOLATION | MACHINE | NORMAL |
| Abducción de cadera en máquina | ISOLATION | MACHINE | NORMAL |
| Jalón de tríceps unilateral en polea | ISOLATION | CABLE | PROTECTED |
| Rompecráneos con mancuernas | ISOLATION | DUMBBELL | PROTECTED |
| Elevación de talones de pie | SMALL | MACHINE | NORMAL |
| Elevaciones de piernas en L | SMALL | BODYWEIGHT | NORMAL |
| Crunch en polea arrodillado | SMALL | CABLE | NORMAL |
| Antebrazo en polea alta, agarre neutro | SMALL | CABLE | SLOW |
| Curl inverso / extensión de muñeca | SMALL | DUMBBELL | SLOW |

Substitutes: both triceps exercises → Extensión de tríceps en máquina;
Pull-through → Peso muerto rumano con mancuernas. Superset: Friday (Upper)
Curl bayesiano (A1) + Jalón de tríceps unilateral (A2), group `"A"`.

### Catalog alternatives (inferred from the name; correct anything wrong)

| Exercise | Category | Equipment | Speed |
| --- | --- | --- | --- |
| Extensión de tríceps en máquina | ISOLATION | MACHINE | NORMAL |
| Peso muerto rumano con mancuernas | COMPOUND_SECONDARY | DUMBBELL | NORMAL |
| Hiperextensiones 45° con énfasis en glúteo | COMPOUND_SECONDARY | BODYWEIGHT | NORMAL |
| Press de pecho en máquina | COMPOUND_SECONDARY | MACHINE | NORMAL |
| Elevaciones laterales con mancuernas | ISOLATION | DUMBBELL | SLOW |
| Elevación lateral en polea | ISOLATION | CABLE | SLOW |
| Remo con mancuerna a una mano | COMPOUND_SECONDARY | DUMBBELL | FAST |
| Curl inclinado con mancuernas | ISOLATION | DUMBBELL | NORMAL |
| Sentadilla hack | COMPOUND_MAIN | MACHINE | NORMAL |
| Sentadilla búlgara | COMPOUND_SECONDARY | DUMBBELL | NORMAL |
| Curl femoral acostado | ISOLATION | MACHINE | FAST |
| Press Pallof | SMALL | CABLE | NORMAL |
| *Retired (inactive):* Press plano con mancuernas | COMPOUND_MAIN | DUMBBELL | NORMAL |
| *Retired:* Extensión de tríceps tras nuca en polea | ISOLATION | CABLE | NORMAL |
| *Retired:* Remo en T | COMPOUND_SECONDARY | BARBELL | FAST |
| *Retired:* Peso muerto rumano (barra) | COMPOUND_SECONDARY | BARBELL | NORMAL |
| *Retired:* Elevación de talones sentado | SMALL | MACHINE | NORMAL |

Alternatives get no exercise-level rep range or RIR (they are not in the
routine); 31b and 32 fall back to the defaults defined there.

### API

- `GET /api/fitness/settings` → `200` with the eight values (numbers).
- `PUT /api/fitness/settings` with any subset of them → `200` with the full
  updated object; `400 { error }` naming the invalid field; `401` without a
  session (proxy).

## Testing

Vitest for `params.ts`, the seed-data invariants and the session snapshot
builder. Seed, migration, session start and the settings card are checked
against the running app and the database; no browser harness is configured.

## Notes for the AI

- Prisma `Decimal` for kg values, converted to numbers at the API boundary like
  `bestWeight` elsewhere in Fitness.
- The seed already replaces each day's routine wholesale and upserts exercises
  by slug; extend that, keep it idempotent, and never touch `FitnessSettings`
  once it exists.
- Running the seed against `DATABASE_URL` rewrites the routine in the remote
  database (same as the last fix); ask before running it.
- Reuse `primaryMuscle()` from `src/lib/fitness/sessions.ts`; if it moves to
  `params.ts`, update its import in the Workout page.
- Follow the auto-save pattern of `useSessionAutosave` / `WeightCard` for the
  settings card (debounced save, inline error with `role="alert"`).


<!-- blueprint:completion {"schemaVersion":1,"specBytes":13413,"specSha256":"e9ecae5e5d299dc3808a46e94502b78fc3be862fc34633d9598e2049e8ed2dc7","branch":"refs/heads/feature/cat-logo-y-rutina-con-par-metros","head":"349ebc9640b9a2e6c48965fa29acee9f88213ce0","baseRef":"refs/heads/master","baseCommit":"349ebc9640b9a2e6c48965fa29acee9f88213ce0","sourceTree":"c413b1979f48d8fe2c7f3f03a9262849e04205ea","absentOptional":[]} -->
