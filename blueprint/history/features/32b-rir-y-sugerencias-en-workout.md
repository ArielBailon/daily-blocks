# Feature: RIR y sugerencias en Workout

**From build-plan:** feature 32b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/rir-y-sugerencias-en-workout`

## Goal

Wire the 32a engine into the active Workout. After the last set of an exercise
the user taps how many reps were left in the tank (chips 0 · 1 · 2 · 3+, saved
in `SetLog.rir`). Each exercise card shows a status chip with the suggestion and
one line explaining it, and the set inputs start prefilled with the suggested
weight and reps, so a session on track is logged with ✓ taps only. The
"Anterior" column stays exactly as it is today.

## In scope

- **`SetLog.rir`** - additive migration: nullable `Int`, no default. `0`, `1`,
  `2`, and `3` (shown as "3+"). Older rows stay `null` = unknown.
- **Save RIR** - the session update accepts an optional `rir` per set
  (integer 0..3 or `null`; omitted = `null`). The server stores it only while
  the set is completed, like `restSecActual`; unchecking a set clears it.
- **RIR chips** - in `ExerciseCard`, under the set list, once the **last set
  of the list** is completed: a labelled group "RIR de la última serie" with
  four chips `0 · 1 · 2 · 3+`. Tapping a chip sets that set's `rir` and
  autosaves through the existing queue; tapping the selected chip clears it.
  Optional: nothing blocks finishing without it. Hidden again if that set is
  unchecked or a set is added after it (the new last set starts with no RIR).
  Chips are `role="radio"` buttons in a `role="radiogroup"` with
  `aria-checked`, at least 44 × 44 px.
- **Suggestion on the server** - when building the session DTO, each exercise
  gets `suggestion` from `suggestProgression`:
  - `history`: the 5 newest COMPLETED sessions (same order as "Anterior":
    session date desc, then startedAt desc; the current session is excluded
    by status) whose entry for this exercise has at least one completed set
    with reps > 0; each with its completed sets with reps > 0 in `setNumber`
    order, as `{ weightKg (null -> 0), reps, rir }`.
  - `params`: `repMin`, `repMax`, `targetRir` from the session exercise, each
    falling back to the exercise's own default when `null`; `loadStep` as
    already resolved for the steppers; `speed` = `Exercise.progressionSpeed`;
    `plannedSets` = the number of sets the session exercise has now.
  - "Anterior" (`previous`) keeps its current query and meaning untouched.
- **Status chip** - in the card header, a text chip plus the `reason` line:
  `UP_WEIGHT` "Subir peso", `ADD_REP` "+1 rep", `HOLD` "Mantener",
  `DELOAD_LOAD` "Descarga", `STALLED` "Estancado". Colors from the existing
  tokens (green for UP_WEIGHT/ADD_REP, yellow for HOLD, red for
  DELOAD_LOAD/STALLED); the label text carries the meaning, not the color.
  The reason is plain text (React escaping), no HTML.
- **Prefill** - when the card's draft is built from the server, every set that
  is not completed and has **both** weight and reps empty takes the
  suggestion's set *i* (weight `null` -> stays empty, e.g. first time). Sets
  with any value typed or saved are never overwritten. Placeholders, the ✓
  fallback to "Anterior" and the steppers keep working as today on whatever is
  empty. Exercises added mid-session get their suggestion and prefill the same
  way from the server response.

## Out of scope

- Return mode, readiness check and the elbow rule (33a/33b).
- Showing RIR in History, Progress or the read API (`/api/v1/fitness/*`
  keeps its explicit fields; 34e extends it).
- Substitutes for STALLED (34a), plate calculator (34b), post-session summary
  (34c), deload detector (34d).
- Recomputing the suggestion live while the session runs: it comes from past
  sessions, which do not change mid-session.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **RIR persistence** - migration `set_rir` (`prisma migrate dev`),
   `rir` in `setInput`, `updateDraft` writes it only when completed, the DTO's
   sets carry `rir`, `DraftSet` gets `rir: number | null` through
   `toPayload`/`fromServer`; unchecking (`toggleComplete`) clears it and
   `addSet` starts it at `null`.
   **Done when:** `npx prisma migrate status` reports the schema in sync;
   `npm test` covers `rir` in `toPayload`/`fromServer`, cleared on uncheck,
   `null` on a new set, and the validation accepting 0..3/null/omitted and
   rejecting 4, -1 and 1.5.
2. [x] **RIR chips** - the chip group in `ExerciseCard` with the visibility
   and toggle rules above.
   **Done when:** `npm run build` passes; the visibility rule is a pure helper
   in `draft.ts` covered by `npm test` (shown only when the last set is
   completed; hidden after adding a set or unchecking it).
3. [x] **Suggestion in the DTO** - history query and params mapping in
   `sessions.ts`; the pure row-to-input mapping lives in a small exported
   helper so it is testable.
   **Done when:** `npm test` covers the mapping (null weight -> 0, sets with
   reps 0 or not completed dropped, session params falling back per field to
   the exercise defaults, `plannedSets` from the current set count) and
   `npm run build` passes.
4. [x] **Status chip and prefill** - the chip and reason in the card header,
   and a pure `prefillSets(sets, suggestion)` in `draft.ts` used by
   `toDraft`.
   **Done when:** `npm test` covers prefill (empty sets filled, partly typed
   or completed sets untouched, `null` weight left empty, fewer suggested sets
   than draft sets); `npm run build` passes; on the dev server (port 3001, a
   test session discarded at the end) a started day shows a chip and reason
   per exercise, prefilled inputs, unchanged "Anterior", and RIR chips that
   survive a reload.

## Files / areas

- `prisma/schema.prisma` + new migration (`SetLog.rir`).
- `src/lib/validation/fitness.ts` - `setInput.rir`.
- `src/lib/fitness/sessions.ts` - `rir` write and read, history query,
  `suggestion` in `SessionDto`.
- `src/lib/fitness/draft.ts` (+ `draft.test.ts`) - `rir`, chip visibility,
  `prefillSets`.
- `src/components/fitness/ExerciseCard.tsx` - RIR chips, status chip.
- `src/components/fitness/ActiveWorkout.tsx` - `toDraft` passes the suggestion
  and prefills.
- Reused: `suggestProgression` (`src/lib/fitness/progression.ts`),
  `loadStepFor`, `getFitnessSettings`.

## Data / contracts

```prisma
model SetLog {
  // ...
  // Reps in reserve after the set (32b): 0, 1, 2 or 3 (= "3+"); null = unknown.
  rir Int?
}
```

```ts
// setInput (session PATCH): new optional field
rir: z.number().int().min(0).max(3).nullable().optional() // omitted = null

// SessionDto.exercises[i]
suggestion: Suggestion;                  // from progression.ts
sets: { setNumber; weightKg; reps; completed; rir: number | null }[];

// draft.ts
type DraftSet = { weight: string; reps: string; completed: boolean; rir: number | null };
```

Server rule: `rir` is written as sent when `completed`, else `null`. The rest
timer upsert keeps not touching it. No new route; the existing session PATCH
and GET carry it.

## Testing

Vitest (`npm test`) for validation, draft helpers and the history mapping.
`npm run lint` and `npm run build`. The visible behavior (chips, prefill,
reload) is checked manually on the dev server at port 3001; no browser test
harness exists.

## Notes for the AI

- The 32a thresholds and reasons are fixed; this feature only feeds and
  shows them.
- Keep "Anterior" byte-for-byte: same query, same placeholder, same ✓
  fallback.
- `3+` is stored as `3`; it satisfies any target RIR up to 3.
- The migration is additive and nullable: no backfill, no data loss.
- Run `prisma migrate dev` against the configured database as earlier
  features did; never `db push`.
- Verify baseline: `npm test` (415 passing), `npm run lint` and
  `npm run build` passed on this tree earlier in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7948,"specSha256":"bf346155861825c80c37ce7c7c777bad261b8873c3b8ec0f81564662eb4face0","branch":"refs/heads/feature/rir-y-sugerencias-en-workout","head":"8fc7cc7746ae9f83200eacd5dea015b065654980","baseRef":"refs/heads/master","baseCommit":"8fc7cc7746ae9f83200eacd5dea015b065654980","sourceTree":"78dd0f35c376ece8edc9b3d3a6358bc5346f4145","absentOptional":[]} -->
