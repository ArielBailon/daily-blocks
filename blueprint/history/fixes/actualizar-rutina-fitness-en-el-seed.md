# Fix: Actualizar rutina Fitness en el seed

**Type:** Fix
**Status:** verified
**Branch:** `fix/actualizar-rutina-fitness-en-el-seed`

## The problem

The user's gym routine changed. `src/lib/fitness/seed-data.ts` already holds
an uncommitted edit on `master` that brings the catalog and the five routine
days in line with the new routine (press plano con barra, rompecráneos con
mancuernas, encogimientos, remo sentado en polea barra ancha, pull-through en
polea, set-count changes, notes). Two gaps remain against the routine the user
gave:

- **Dominadas** (Mar · Pull) is seeded as `reps: "6"`; the routine says `6–8`.
- Exercises dropped from the routine still sit in the catalog as active
  alternatives, so they keep appearing in "Añadir ejercicio": remo en T, peso
  muerto rumano (barra), press plano con mancuernas, extensión de tríceps tras
  nuca en polea, elevación de talones sentado. They cannot be deleted: past
  `SessionExercise` rows reference them (no cascade), and History, PRs and the
  read API must keep showing them.

## The fix

- Keep the pending seed edit as is.
- Dominadas: `reps: "6–8"`.
- Add an optional `active?: boolean` to `ExerciseSeed`; mark the five retired
  exercises `active: false`. `prisma/seed.ts` writes `active: e.active ?? true`
  on create and update, so re-running the seed also deactivates them in an
  existing database (and reactivates anything later set back to true).
- No schema change: `Exercise.active` already exists and the Workout catalog
  (`src/app/fitness/workout/page.tsx`) and "Añadir ejercicio"
  (`src/lib/fitness/sessions.ts`) already filter on it.
- Must not break: past sessions, History, Progress, PR detection, weekly volume
  (reads planned sets from `ROUTINE`), and `/api/v1/fitness/*`, which look
  exercises up by id regardless of `active`. The seed stays idempotent.
- Other alternatives not named by the user (sentadilla hack, hiperextensiones
  45° con énfasis en glúteo, etc.) stay active.

## Build steps

1. [x] Apply the Dominadas range and the `active` flag in `seed-data.ts` and
   `prisma/seed.ts`.
   **Done when:** `npm test`, `npm run lint` and `npx tsc --noEmit` pass; running
   `npm run db:seed` twice succeeds; the five retired exercises have
   `active = false`, and every `ROUTINE` slug exists and is active.

## Verify

- Fitness → Workout: each day's accordion lists the new routine (Lun includes
  press plano con barra, rompecráneos y encogimientos; Sáb starts with
  pull-through; Mar shows Dominadas 3 × 6–8).
- Start a session → "Añadir ejercicio": the five retired exercises do not
  appear; extensión de tríceps en máquina and peso muerto rumano con
  mancuernas do.
- Fitness → History: an old session that used remo en T or peso muerto rumano
  still shows those names.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":2807,"specSha256":"2dc21e2e587f01c2106675b385e81a72dd775a005b940b2de2e3c35a236b3a77","branch":"refs/heads/fix/actualizar-rutina-fitness-en-el-seed","head":"51eaa3e2b126863eb78b084eb06b12a7d38a669f","baseRef":"refs/heads/master","baseCommit":"51eaa3e2b126863eb78b084eb06b12a7d38a669f","sourceTree":"fcfacf03d564daad6f54c10e5a13b5b206e6cf82","absentOptional":[]} -->
