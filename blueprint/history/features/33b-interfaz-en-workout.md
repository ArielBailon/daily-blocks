# Feature: Interfaz en Workout

**From build-plan:** feature 33b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/interfaz-en-workout`

## Goal

Feed the 33a modifiers with real inputs and show the result in Workout: an
optional readiness check when the session starts (sleep, energy, pain, 1 to 5),
automatic return mode after N days without training (default 10, editable in
/ajustes) or manual, a "Retorno 1/3" chip, and an elbow pain question (0–10)
when finishing a session that has `PROTECTED` exercises. Every exercise's
suggestion then comes from `suggestWithModifiers` instead of
`suggestProgression`.

## In scope

- **Data (one additive migration)**:
  - `WorkoutSession.readinessSleep`, `readinessEnergy`, `readinessPain` -
    `Int?`, all three set together or all null (1..5; pain 1 = none, 5 = worst).
  - `WorkoutSession.returnSession` - `Int?`, 1..3; null = not in return mode.
  - `WorkoutSession.elbowPain` - `Int?`, 0..10, recorded at finish.
  - `FitnessSettings.returnAfterDays` - `Int @default(10)`.
- **Return counter** - pure `nextReturnSession({ today, last, afterDays })` in
  `modifiers.ts`, where `last` is the newest COMPLETED session
  (`{ date, returnSession }`) or null:
  - no completed session → null;
  - days from `last.date` to `today` ≥ `afterDays` → 1 (a new break restarts
    the count even mid-return);
  - otherwise `last.returnSession` 1 → 2, 2 → 3; 3 or null → null.
  `createSession` stores it. Discarded sessions never count.
- **Manual return** - from the Workout screen, "Activar retorno" sets
  `returnSession = 1`; "Quitar" sets it to null. Only for the session in
  progress.
- **Elbow input** - the context's `elbowPain` is the `elbowPain` of the newest
  COMPLETED session (excluding the current one) that contains at least one
  `PROTECTED` exercise; null when it was skipped or there is none. The 33a
  rule itself only touches `PROTECTED` exercises.
- **DTO** - `SessionDto` gains `returnSession`, `readiness`
  (`{ sleep, energy, pain } | null`); each exercise gains `protected: boolean`
  and its `suggestion` becomes a `ModifiedSuggestion` (with `mode` and
  `targetRir`) from `suggestWithModifiers`.
- **API**:
  - `PATCH /api/fitness/sessions/[id]` accepts `readiness`
    (`{ sleep, energy, pain }` ints 1..5, or null) and `returnSession`
    (`1 | null`). Like `addExercise`, these respond with the full DTO so the
    client receives the new suggestions. Same 404/409/400 errors as today.
  - `POST /api/fitness/sessions/[id]/finish` accepts an optional JSON body
    `{ elbowPain: 0..10 | null }`; a request without a body keeps working.
    Stored in the same transaction that completes the session.
  - `PATCH /api/fitness/settings` accepts `returnAfterDays` (integer 1..90).
- **UI - "Estado de hoy" card** at the top of the active workout, above
  Calentamiento:
  - While no readiness is saved: three labelled rows of 1–5 buttons
    (`Sueño`, `Energía`, `Dolor`, with "1 = nada · 5 = mucho" under Dolor and
    "1 = mal · 5 = bien" under the others), "Guardar" (enabled once all three
    are chosen) and "Omitir". Omitir hides the form for this page view only;
    the form is not shown again once any set is completed.
  - Saved: one line "Sueño 3 · Energía 4 · Dolor 1" with "Cambiar".
  - Return line: "Retorno 1/3" with "Quitar", or an "Activar retorno" button.
  - Saving readiness or toggling return updates every exercise's suggestion:
    sets not completed whose inputs still hold the old suggested weight and
    reps take the new suggestion; edited or completed sets stay untouched.
  - Save errors show with `role="alert"` in the card; the previous state stays.
- **UI - header chip** "Retorno N/3" next to the session name while
  `returnSession` is set.
- **UI - elbow question at finish**: when the session has a `protected`
  exercise, "Terminar sesión" first shows an inline panel "Dolor de codo hoy"
  with buttons 0–10 and "Omitir". Choosing a number or Omitir finishes the
  session (with that value or null); "Cancelar" returns to the buttons. Sessions
  without `PROTECTED` exercises finish exactly as today.
- **UI - /ajustes**: a "Retorno" group in `TrainingSettingsCard` with
  "Días sin entrenar para activar el retorno" (unit "días"), same save and
  error behavior as the existing fields.
- The 33a reasons already carry the adjusted RIR ("…, RIR 3."), so the chip
  line keeps showing `suggestion.reason`; no separate RIR element.

## Out of scope

- Substitutes when the elbow hurts (34a), the deload detector (34d), the
  post-session summary (34c).
- Showing readiness, return or elbow values in Historial, the read API or the
  session detail page.
- Asking for readiness in the start buttons (`StartDayButton`, `QuickStart`):
  the check lives in the workout screen.
- Choosing return session 2 or 3 manually; editing elbow pain after finishing.
- Changing the 33a thresholds or the engine.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Data, return counter and setting** - migration, `nextReturnSession`,
   `returnAfterDays` in settings (values, defaults, validation, /ajustes field).
   **Done when:** `prisma migrate dev` applies the additive migration;
   `npm test` covers `nextReturnSession` (no history; gap exactly N → 1;
   gap N−1 continues; 1 → 2 → 3 → null; a break mid-return → 1) and the
   `returnAfterDays` validation (0 and 91 rejected, 10 accepted); lint and build
   pass.
2. [x] **Server wiring** - `createSession` stores `returnSession`; `toDto`
   builds the context (readiness, return, elbow) and calls
   `suggestWithModifiers`; exercise `protected`; PATCH `readiness` /
   `returnSession` returning the DTO; finish stores `elbowPain`.
   **Done when:** `npm test` covers the new PATCH and finish validation
   (readiness out of range, partial readiness, `returnSession: 2`, elbow 11
   rejected; empty finish body accepted); a session with no readiness, no return
   and no elbow history returns the same suggestions as before (mode `NORMAL`);
   build passes.
3. [x] **Workout UI** - "Estado de hoy" card, header chip, suggestion refresh,
   elbow panel at finish.
   **Done when:** `npm test` covers the re-prefill helper (untouched prefilled
   sets take the new suggestion; edited, completed and empty-suggestion sets
   stay); lint and build pass; manual try: start a day, save a low readiness
   and see "Estado bajo" on the chips and the inputs change; activate and
   remove return; finish a day with a PROTECTED exercise and answer the elbow
   question; next session of that day shows the elbow rule.

## Files / areas

- `prisma/schema.prisma` + new migration under `prisma/migrations/`.
- `src/lib/fitness/modifiers.ts` (+ test) - `nextReturnSession`.
- `src/lib/fitness/params.ts`, `src/lib/fitness/settings.ts`,
  `src/lib/validation/fitness.ts` - `returnAfterDays`, readiness,
  `returnSession`, finish body.
- `src/lib/fitness/sessions.ts` - create, `toDto`, `updateDraft`,
  `finishSession`.
- `src/app/api/fitness/sessions/[id]/route.ts`,
  `src/app/api/fitness/sessions/[id]/finish/route.ts`.
- `src/lib/fitness/draft.ts` (+ test) - re-prefill helper.
- `src/components/fitness/ActiveWorkout.tsx`, `ExerciseCard.tsx` (type
  only), a new `src/components/fitness/TodayState.tsx` for the card.
- `src/components/ajustes/TrainingSettingsCard.tsx`.

## Data / contracts

```ts
// SessionDto additions
returnSession: 1 | 2 | 3 | null;
readiness: { sleep: number; energy: number; pain: number } | null;
exercises[i].protected: boolean;            // progressionSpeed === "PROTECTED"
exercises[i].suggestion: ModifiedSuggestion; // was Suggestion

// PATCH /api/fitness/sessions/[id] - new optional keys
{ readiness?: { sleep: 1..5; energy: 1..5; pain: 1..5 } | null;
  returnSession?: 1 | null }
// -> 200 SessionDto when readiness, returnSession or addExercise is present

// POST /api/fitness/sessions/[id]/finish - optional body
{ elbowPain?: 0..10 | null }

// modifiers.ts
function nextReturnSession(input: {
  today: string;                                   // YYYY-MM-DD
  last: { date: string; returnSession: number | null } | null;
  afterDays: number;
}): 1 | 2 | 3 | null;
```

Validation errors are Spanish messages through the existing `parseBody` /
`jsonError` shape. Ranges are enforced at the API boundary, as `rir` is.

## Testing

Vitest (`npm test`) for `nextReturnSession`, the validation schemas and the
re-prefill helper. There is no browser harness: UI steps are proven by lint,
build and the manual try path; no live evidence is claimed unless run.

## Notes for the AI

- Read the Next.js guide in `node_modules/next/dist/docs/` before touching
  route handlers (project rule); follow the existing route patterns.
- Migrations: `prisma migrate dev` with a named additive migration, as earlier
  features did; never `db push`.
- Day difference uses date keys (`YYYY-MM-DD`) and the existing helpers in
  `src/lib/date.ts` / `week.ts`; no clock inside the pure function.
- Decisions made at spec time (confirm in review): elbow input = newest
  completed session with a PROTECTED exercise (a skipped answer means no rule,
  rather than reusing an older value); "Omitir" on readiness is not stored;
  manual return always starts at 1; the readiness check lives in the workout
  screen, not in the start buttons.
- Verify baseline: no `Verify` command is declared; `npm test` (456),
  `npm run lint` and `npm run build` passed on this tree during 33a's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":9657,"specSha256":"1249dc42e3d23c3e422efdcad1328ecfcd1d5b006fe34370c3c741b163d0d31f","branch":"refs/heads/feature/interfaz-en-workout","head":"c54dc4a69d9fcdd1765587f8725d0eb0eb1a4777","baseRef":"refs/heads/master","baseCommit":"c54dc4a69d9fcdd1765587f8725d0eb0eb1a4777","sourceTree":"d497ee9a06579eaf4a764542ef86fd777b749ee1","absentOptional":[]} -->
