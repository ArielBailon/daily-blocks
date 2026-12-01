# Feature: Resumen post-sesión

**From build-plan:** feature 34c
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/resumen-post-sesi-n`

## Goal

After finishing a workout, show a summary page for that session: duration,
sets, PRs, tonnage against the last session of the same routine day, average
rest against the target, and the next session's targets per exercise. The page
stays reachable from Historial.

## In scope

- **Route** `src/app/fitness/history/[id]/page.tsx` (server component,
  `force-dynamic`), under the Historial tab (its `startsWith` match already
  highlights it):
  - Invalid id or a session that does not exist or is DISCARDED → `notFound()`.
  - IN_PROGRESS → `redirect("/fitness/workout")`.
  - COMPLETED → the summary.
- **Summary data** - `loadSessionSummary(id)` in a new
  `src/lib/fitness/summary.ts`, with the pure parts in testable functions:
  - **Header**: name, date (`formatDateLong`), `durationMin` ("52 min").
  - **Sets**: completed sets with reps > 0 and total reps.
  - **PRs**: exercises with `isPR`, with their best set (`formatSet`); none →
    "Sin PRs hoy".
  - **Tonnage** (user decision 2026-12-01): Σ kg × reps over completed sets
    with reps > 0 (0 kg counts 0). Compared with the newest COMPLETED session
    of the same `routineDayId` that started before this one: "4 230 kg (+310 kg,
    +8 %)". No routine day, or no earlier session of that day → "Primera vez de
    este día" with no comparison. Earlier tonnage 0 → difference in kg only.
  - **Rest**: average `restSecActual` over completed sets that have it, vs the
    average target rest (`restSecFor` of each such set's exercise) as "2:35 de
    media (objetivo 2:30)". No rest data → "Sin datos de descanso".
  - **Next session** (user decision 2026-12-01): for each exercise of the
    session, in order, `suggestProgression` with this session included in its
    history (same `progressionInputs` as the Workout DTO, `plannedSets` = this
    session's set count): status chip + the suggested sets in one line ("62.5
    kg × 8 · 8 · 8") + `reason`. Readiness, return and elbow are not applied:
    they belong to the next day.
- **Finish flow** - `ActiveWorkout.finish()` navigates to
  `/fitness/history/<id>` instead of `/fitness` on success.
- **Historial** - each session in `HistoryList` links to its summary ("Ver
  resumen").
- Exercise and session names are rendered as text (React escaping).

## Out of scope

- Editing a finished session; sharing/exporting; charts.
- Readiness/return/elbow on the next-session targets; the deload detector
  (34d); read API fields (34e).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure summary logic** - `tonnage`, `compareTonnage`, `restSummary`
   in `summary.ts`.
   **Done when:** `npm test` covers: tonnage with mixed weights and 0 kg sets
   and incomplete sets ignored; comparison up, down, equal, earlier 0 and no
   earlier session; rest average vs target, sets without rest ignored, no data
   → null.
2. [x] **Loader and page** - `loadSessionSummary`, the route with its
   notFound / redirect cases, the summary UI.
   **Done when:** typecheck, lint and build pass; manual try: open
   `/fitness/history/<id>` of a completed session and see every section; an
   unknown id shows the 404 page.
3. [x] **Entry points** - finish navigates to the summary; Historial links to
   it.
   **Done when:** lint and build pass; manual try: finish a session and land on
   its summary; open it again from Historial.

## Files / areas

- New `src/lib/fitness/summary.ts` (+ test).
- New `src/app/fitness/history/[id]/page.tsx`.
- `src/components/fitness/ActiveWorkout.tsx` (finish redirect),
  `src/components/fitness/HistoryList.tsx` (link).
- Reuse: `progression.ts` (`progressionInputs`, `suggestProgression`),
  `params.ts` (`restSecFor`, `loadStepFor`), `settings.ts`, `format.ts`, the
  status chip styles of `ExerciseCard` (extract them if reused).

## Data / contracts

```ts
// summary.ts
function tonnage(sets: { weightKg: number | null; reps: number | null; completed: boolean }[]): number;
function compareTonnage(current: number, previous: number | null):
  { previous: null } | { previous: number; diffKg: number; diffPct: number | null };
function restSummary(sets: { restSecActual: number | null; targetSec: number }[]):
  { avgSec: number; targetSec: number } | null;

type SessionSummary = {
  id: number; name: string; date: string; durationMin: number | null;
  sets: number; reps: number;
  prs: { name: string; best: string }[];
  tonnage: { kg: number } & ReturnType<typeof compareTonnage>;
  rest: { avgSec: number; targetSec: number } | null;
  next: { name: string; status: SuggestionStatus; sets: string; reason: string }[];
};
function loadSessionSummary(id: number):
  Promise<{ kind: "ok"; summary: SessionSummary } | { kind: "in-progress" } | null>;
```

Numbers are rounded for display only (tonnage to whole kg, percent to whole
%, rest to whole seconds shown as m:ss).

## Testing

Vitest (`npm test`) for the pure functions. No browser harness: the page and
navigation are proven by typecheck, lint, build and the manual try; no live
evidence is claimed unless run.

## Notes for the AI

- User decisions (2026-12-01): volume = tonnage kg × reps; the summary is its
  own page linked from Historial; next targets = engine suggestion per exercise
  without day modifiers.
- Read the Next.js guide for dynamic route params and `notFound`/`redirect`
  in `node_modules/next/dist/docs/` before writing the page (params are
  async in this version).
- Load per-exercise history with one batched query where practical, not one
  query per set.
- Verify baseline: no `Verify` command is declared; `npm test` (496),
  `npm run lint` and `npm run build` passed on this tree during 34b's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":5991,"specSha256":"4900cdf943d968c0b8c7e647a549517d2e31522c080a5f5c4803bdd4a57bd261","branch":"refs/heads/feature/resumen-post-sesi-n","head":"08dc0deb8b2d3ff1a0e6f6e7c5922f2fa51c08dd","baseRef":"refs/heads/master","baseCommit":"08dc0deb8b2d3ff1a0e6f6e7c5922f2fa51c08dd","sourceTree":"989fe33b74575a4da039b54408397385211e04a4","absentOptional":[]} -->
