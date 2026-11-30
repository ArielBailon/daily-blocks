# Feature: Steppers y notas fijas

**From build-plan:** feature 31c
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/steppers-y-notas-fijas`

## Goal

Log a whole set with taps: the current set of each exercise gets −/+ buttons
for kg (by the exercise's load step from 31a) and reps (by 1), next to the
existing inputs, with touch targets of at least 48 px. Each exercise also
shows its fixed notes (seat, grip, plate…) from `Exercise.notes`, editable
inline and saved with the existing Workout autosave.

## In scope

- **Current set.** In each exercise card, the "current" set is the one the
  user last touched (focus on its inputs or a tap on its set number), even if
  it is completed; with no pick, the first set without ✓. A ✓ in the card
  clears the pick. Only the current set
  expands to two lines: top line set number, "Anterior" and ✓; bottom line
  `[−] kg [+]` and `[−] reps [+]`. Every other set keeps today's single line
  (inputs + ✓). Marking the current set ✓ moves "current" to the next set
  without ✓. All sets completed → no expanded set.
- **Steppers.**
  - Buttons are at least 48 × 48 px (`h-12 w-12`), with `aria-label`s such as
    `Press inclinado con barra serie 2: menos 2.5 kg`, `… más 1 repetición`.
  - kg ± the exercise's `loadStep` (`loadStepFor`, 31a). `loadStep` null
    (bodyweight or no equipment) → no kg steppers, only the input.
  - reps ± 1.
  - Base value: the typed value; if the input is empty, the placeholder (same
    set of the last session); if there is none, 0. Never below 0; kg rounded
    to 2 decimals and shown without trailing zeros (`52.5`, `55`); reps never
    above 1000, kg never above 1000 (the existing validation limits).
  - A step goes through the same `onSetsChange` → autosave path as typing.
    Steppers also work on a completed set if the user makes it current (it
    stays completed).
- **Fixed notes (`Exercise.notes`).**
  - Shown under the exercise header, after the routine slot note
    (`SessionExercise.note`, unchanged), as plain text (`whitespace-pre-line`,
    rendered by React, never as HTML) with a "Notas" label.
  - No notes → a `+ Nota fija` button; with notes → an `Editar` button. Both
    open an inline `textarea` (label `Notas fijas de <exercise>`,
    `maxLength` 500) and a `Listo` button that closes it. Esc also closes it.
  - Every change is queued in the existing autosave (debounced, serialized,
    saved on `pagehide`), and the header's `Guardando…` / error line covers
    it. Trimmed; empty → `null`.
  - The same exercise can appear twice in a session: editing updates every
    card of that `exerciseId`.
  - Notes are per exercise, not per session: they show in every later session
    of that exercise.
- **Server.** `PATCH /api/fitness/sessions/[id]` accepts
  `exerciseNotes: [{ exerciseId, notes }]` (max 40 entries, notes ≤ 500 chars
  after trim, `null` allowed). Inside the existing `updateDraft` transaction
  it writes `Exercise.notes` only for exercises that are in this session;
  otherwise the request is `400` ("Ejercicio inválido para esta sesión") and
  nothing is saved. A session not `IN_PROGRESS` → `409` as today.
- **DTO.** Each session exercise gains `loadStep: number | null` (resolved
  with `loadStepFor`) and `fixedNotes: string | null`.

## Out of scope

- Wake Lock (31d); progression suggestions or prefilled targets (32);
  substitutes (34a); plate calculator (34b).
- Editing per-exercise rest or load-step overrides, or notes outside Workout.
- Changing the ✓ validation, the rest timer (31b) or the slot note.
- Steppers for sets that are not current (they keep the plain inputs).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure helpers** - in `src/lib/fitness/draft.ts`: `stepWeight(raw,
   placeholder, step, direction)`, `stepReps(raw, placeholder, direction)` and
   `currentSetIndex(sets, picked)`.
   **Done when:** `npm test` covers: typed value ± step; empty input from the
   placeholder; empty without placeholder from 0; clamp at 0 and 1000; kg
   rounding (`52.5 + 2.5 = 55`, `20 + 1.25 = 21.25`, `"62,5"` accepted);
   current set = picked (even if completed), else first without ✓, `null`
   when nothing is picked and all are completed.
2. [x] **Server: notes and DTO** - `exerciseNotes` in `sessionUpdateInput`,
   `updateDraft` writes `Exercise.notes` with the session-membership check,
   DTO `loadStep` and `fixedNotes`, autosave hook sends `exerciseNotes`.
   **Done when:** a zod test covers trim/empty → null/501 chars rejected; with
   `npm run dev`, a PATCH with notes for an exercise in the session persists
   and comes back in the DTO, one for an exercise outside it answers `400`
   and changes nothing, and a closed session answers `409`.
3. [x] **Workout UI** - `ExerciseCard`: current-set layout with steppers, set
   picking, fixed notes display and inline editor; `ActiveWorkout` propagates
   note edits to every card of the same exercise.
   **Done when:** lint, typecheck, tests and build pass; in the browser on
   port 3001 (narrow viewport, ~390 px): the first set without ✓ shows the
   steppers and the others a single line; − / + change kg by the exercise's
   step (2.5 barbell, 5 machine) and reps by 1, an empty input steps from the
   placeholder; a bodyweight exercise has no kg steppers; ✓ moves the steppers
   to the next set and starts the rest timer as before; tapping another set
   makes it current; steppers measure ≥ 48 px; a note is added, edited,
   survives a reload and shows in a new session of the same exercise; clearing
   it shows `+ Nota fija` again. The test session is discarded afterwards.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (38 files, 378 tests) and
  `npm run build` pass. New tests: 5 for the steppers/current set in
  `draft.test.ts`, 5 for `exerciseNotes` in `validation/fitness.test.ts`.
- Browser on `npm run dev` (port 3001), mobile emulation 390×844: only the
  first set without ✓ is expanded; steppers measure 48×48; no horizontal
  overflow; barbell steps 2.5 and machine 5; Elevaciones de piernas en L
  (bodyweight) has reps steppers only. kg 50 (placeholder) → 52.5 → 55; reps
  from the placeholder 10 → 11, separate taps 11 → 8. ✓ moved the steppers to
  set 2 and started the 3:00 rest; tapping set 3's number made it current; a
  completed set picked again stepped 10 → 11 and stayed completed.
- Fixed notes: `+ Nota fija` → labelled textarea → saved trimmed through the
  autosave; survived a reload; showed in a new session of the same exercise;
  cleared to blanks → stored `null` and `+ Nota fija` again; Esc closed
  the editor.
- `PATCH /api/fitness/sessions/[id]`: an exercise outside the session → 400
  "Ejercicio inválido para esta sesión" and the valid entry of the same
  request was not saved; 501 characters → 400 "Las notas no pueden superar 500
  caracteres"; discarded session → 409. DTO: `loadStep` 2.5 (barbell), null
  (bodyweight).
- Spec correction during implementation: the current set is the picked one
  even if completed (the original text said "while it is not completed",
  which contradicted stepping a completed set); a ✓ clears the pick.
- Test sessions #33 and #34 discarded; no exercise left with notes.

## Files / areas

- Changed: `src/lib/fitness/draft.ts` (+ test), `src/lib/validation/fitness.ts`
  (+ test if none exists for it), `src/lib/fitness/sessions.ts` (DTO,
  `updateDraft`), `src/components/fitness/useSessionAutosave.ts`,
  `src/components/fitness/ExerciseCard.tsx`,
  `src/components/fitness/ActiveWorkout.tsx`.
- Reused: `loadStepFor` and `getFitnessSettings` (31a), the autosave hook, the
  route `src/app/api/fitness/sessions/[id]/route.ts` (unchanged contract
  besides the new optional field).
- No migration: `Exercise.notes` exists since 31a.

## Data / contracts

### `PATCH /api/fitness/sessions/[id]` (new optional field)

```json
{ "exerciseNotes": [{ "exerciseId": 12, "notes": "Asiento 4, agarre neutro" }] }
```

- `exerciseId`: integer; must be the `exerciseId` of a `SessionExercise` of
  this session, else `400 { error: "Ejercicio inválido para esta sesión" }`
  and the whole update is rolled back (same transaction as the other fields).
- `notes`: string trimmed to ≤ 500 characters, or `null`; `""` after trim is
  stored as `null`. More than 500 → `400` with a message naming the limit.
- Response unchanged (`{ ok: true }`).

### DTO additions (per session exercise)

| Field | Type | Source |
| --- | --- | --- |
| `loadStep` | `number \| null` | `loadStepFor(exercise, settings)`; null = no kg steppers |
| `fixedNotes` | `string \| null` | `Exercise.notes` |

## Testing

Vitest for the `draft.ts` helpers and the `exerciseNotes` schema. The PATCH
paths, the layout, the 48 px targets and the notes round trip are checked
against the running app on port 3001 (port 3000 is another project); no
browser harness is configured.

## Notes for the AI

- The slot note (`SessionExercise.note`, e.g. "Superserie A1 con el tríceps")
  and the fixed notes (`Exercise.notes`) are different things; keep both.
- Keep the existing single-line grid for non-current sets so the card does not
  grow; only the current set gets the second line.
- `toggleComplete` already fills empty inputs from the previous session before
  validating; the steppers use the same placeholder rule.
- The seed never writes `notes` (31a), so user edits survive a reseed.
- Use port 3001 for manual checks and discard the test session at the end.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":9734,"specSha256":"42bbe890ec34297a91b28770415feb3a261691ecb91b3ec61e15509cda0dad93","branch":"refs/heads/feature/steppers-y-notas-fijas","head":"b432b1c31792e165b47b7bc4ed1314e3050e8d44","baseRef":"refs/heads/master","baseCommit":"b432b1c31792e165b47b7bc4ed1314e3050e8d44","sourceTree":"2b678ffff20520e39ad7cfe1d7c228c69746fef3","absentOptional":[]} -->
