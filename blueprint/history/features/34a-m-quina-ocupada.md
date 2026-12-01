# Feature: Máquina ocupada

**From build-plan:** feature 34a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/m-quina-ocupada`

## Goal

When a machine is busy, replace an exercise of the session in progress with a
substitute that trains the same primary muscle. The slot keeps its place, sets
and target; the session records which exercise it replaced
(`replacedFromExerciseId`) and the suggestion, "Anterior" and PRs follow the
substitute.

## In scope

- **Data (one additive migration)**: `SessionExercise.replacedFromExerciseId
  Int?` - the exercise the slot originally had; null when not replaced. No FK,
  like `Exercise.substituteIds` (exercises are never deleted, only inactive).
- **Candidates** - pure `substituteCandidates(original, catalog, exclude)`
  in a new `src/lib/fitness/substitutes.ts`:
  - `original` = the slot's original exercise (`replacedFrom ?? current`).
  - First the original's `substituteIds` that are active, in their stored
    order; then every other active exercise with the same primary muscle,
    by name (`localeCompare(…, "es")`).
  - Excludes the original itself, the current exercise and exercises already
    in the session; no duplicates.
- **Replace** - `PATCH /api/fitness/sessions/[id]` accepts
  `replaceExercise: { id, exerciseId }` (session-exercise id and the new
  exercise):
  - Allowed only while the session is IN_PROGRESS and the slot has **no
    completed set**; otherwise 409 "Este ejercicio ya tiene series hechas".
  - The target must be an active exercise different from the current one;
    otherwise 400 "Ejercicio inválido para esta sesión" (as today).
  - In one transaction: `exerciseId` = target; `replacedFromExerciseId` =
    the original (kept across chained replacements A → B → C = "from A");
    choosing the original again clears it (back to the routine). Sets are
    reset to the same count of empty sets. `order`, `target`, `note`,
    `supersetGroup` and the day's `repMin`/`repMax`/`targetRir` snapshot stay.
  - Responds with the full `SessionDto`, like `addExercise`.
- **DTO** - each exercise gains `replacedFrom: { id, name } | null` and
  `substitutes: number[]` (the ordered candidate ids). Rest, load step,
  fixed notes, "Anterior", history and the suggestion already follow
  `exerciseId`, so they switch to the substitute.
- **UI**:
  - `ExerciseCard`: a "Máquina ocupada" button next to "Quitar ejercicio",
    shown only while the slot has no completed set and has candidates (or is
    replaced, so it can go back to the original).
  - It opens a sheet (same `<dialog>` pattern as `AddExerciseSheet`) titled
    "Sustituir <name>" listing the candidates by name; when the slot is
    replaced, the original appears first as "<name> (original)". Choosing one
    replaces the slot; a failure shows `role="alert"` in the sheet and the
    slot stays as it was.
  - A replaced card shows "Sustituye a <original>" under its name.
  - The client drops pending autosave for that slot before replacing (as
    "Quitar ejercicio" does) and takes the slot from the response.

## Out of scope

- Elbow-specific substitutes (`isElbowFriendly` is unused by design) and the
  rest of 34 (plate calculator, summary, deload detector, read API fields).
- Showing `replacedFrom` in Historial, session detail or the read API (34e).
- Editing `substituteIds` (the exercise editor is on hold); replacing an
  exercise that already has completed sets.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Data, candidates and validation** - migration,
   `substituteCandidates`, `nextReplacedFrom`, `replaceExercise` in
   `sessionUpdateInput`.
   **Done when:** `prisma migrate dev` applies the additive migration;
   `npm test` covers candidates (explicit substitutes first in stored order,
   inactive explicit ones skipped, same-muscle ones by name, original /
   current / in-session excluded, no duplicates, empty when nothing fits),
   `nextReplacedFrom` (A → B keeps A, B → C keeps A, C → A clears it) and the
   validation (`id` and `exerciseId` integers required).
2. [x] **Server replace and DTO** - `updateDraft` replace with the rules
   above; `replacedFrom` and `substitutes` in `toDto`; the route returns the
   DTO and maps the new 409.
   **Done when:** typecheck, the existing tests and build pass.
3. [x] **Workout UI** - "Máquina ocupada" button, substitute sheet,
   "Sustituye a" line.
   **Done when:** lint and build pass; manual try: start a day, open
   "Máquina ocupada" on an exercise with no sets done, pick a substitute and
   see its name, "Anterior" and suggestion; replace back to the original;
   the button disappears once a set is completed.

## Files / areas

- `prisma/schema.prisma` + new migration.
- New `src/lib/fitness/substitutes.ts` (+ test).
- `src/lib/validation/fitness.ts` (+ test).
- `src/lib/fitness/sessions.ts` - `updateDraft`, `toDto`, `UpdateResult`.
- `src/app/api/fitness/sessions/[id]/route.ts`.
- `src/components/fitness/ExerciseCard.tsx`, `ActiveWorkout.tsx`, new
  `src/components/fitness/SubstituteSheet.tsx`.

## Data / contracts

```ts
// PATCH /api/fitness/sessions/[id] - new optional key
{ replaceExercise?: { id: number; exerciseId: number } }
// -> 200 SessionDto | 400 invalid | 404 | 409 closed or "ya tiene series hechas"

// SessionDto exercise additions
replacedFrom: { id: number; name: string } | null;
substitutes: number[]; // ordered candidate exercise ids

// substitutes.ts
type CatalogEntry = { id: number; name: string; primaryMuscle: MuscleKey | null; active: boolean };
function substituteCandidates(
  original: { id: number; primaryMuscle: MuscleKey | null; substituteIds: number[] },
  catalog: CatalogEntry[],
  exclude: number[] // current exercise + exercises in the session
): number[];
function nextReplacedFrom(current: number, replacedFrom: number | null, target: number): number | null;
```

## Testing

Vitest (`npm test`) for `substituteCandidates`, `nextReplacedFrom` and the
validation. No browser harness: the UI is proven by lint, build and the manual
try path; no live evidence is claimed unless run.

## Notes for the AI

- Decisions made at spec time (confirm in review): only slots without
  completed sets can be replaced; the slot keeps the routine's target and
  rep/RIR snapshot; candidates exclude exercises already in the session;
  the server checks the target is active but not its muscle (same trust
  level as "Añadir ejercicio").
- A slot with no primary muscle and no explicit substitutes has no
  candidates: the button is hidden unless the slot is replaced.
- `replacedFromExerciseId` has no FK; resolve its name with one batched
  query (or the catalog already loaded), not one query per slot.
- Migrations: `prisma migrate dev` with a named additive migration; never
  `db push`. Read the Next.js route-handler guide before touching routes.
- Verify baseline: no `Verify` command is declared; `npm test` (473),
  `npm run lint` and `npm run build` passed on this tree during 33b's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7182,"specSha256":"9b624b8cf82538391552aa35a4f3b3bbc954148e84dc47c54a4ff821a942de75","branch":"refs/heads/feature/m-quina-ocupada","head":"4344071f1714729838fadd45fc24a107a878c5f1","baseRef":"refs/heads/master","baseCommit":"4344071f1714729838fadd45fc24a107a878c5f1","sourceTree":"3190e36b288c4ebdc971f97b057f3f65cfd91fd3","absentOptional":[]} -->
