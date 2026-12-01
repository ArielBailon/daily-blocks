# Feature: Lógica pura con tests

**From build-plan:** feature 33a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/l-gica-pura-con-tests`

## Goal

A pure layer on top of the 32a engine that adjusts the day's suggestion for
three situations: coming back after a break (return mode), the elbow pain rule
for `PROTECTED` exercises, and a low readiness check. Only the highest-priority
situation that applies changes the suggestion: return > protected > readiness >
normal progression. Same inputs give the same output. Nothing changes in the app
yet: 33b collects the inputs (readiness check, return detection, elbow question)
and shows the result.

## In scope

- **Module** `src/lib/fitness/modifiers.ts`: no Prisma, no clock, no I/O. It
  calls `suggestProgression` from `progression.ts` and adjusts its result.
- **Context input** (all optional; `null` = not applicable / not recorded):
  - `returnSession`: `1 | 2 | 3 | null` - which return session today is.
    Detecting a break and counting sessions is 33b.
  - `readiness`: `{ sleep, energy, pain } | null`, each an integer 1..5.
    Sleep and energy: 1 = worst, 5 = best. **Pain: 1 = none, 5 = worst.**
  - `elbowPain`: integer 0..10 or `null` - the last recorded elbow pain.
- **Precedence, first that applies wins; the rest are ignored that day:**
  1. **Return** applies when `returnSession` is set and there is history.
     *Last weight* = the base weight (highest working set) of the newest
     session in history. Weight = `floor(last × pct / loadStep) × loadStep`,
     never below 0, with pct 0.85 / 0.90 / 1.00 for sessions 1 / 2 / 3. Reps =
     `repMin` for every set (`repMin` null -> repeat L's reps). Bodyweight
     (`loadStep` null) keeps L's weights, reps `repMin`. Status `HOLD`, mode
     `RETURN`, `targetRir` + 1. Reason: "Retorno 1/3: 85 % de 60 kg → 50 kg,
     RIR 3."
  2. **Protected** applies when speed is `PROTECTED`, `elbowPain` ≥ 4 and
     there is history (0–3 or `null` do not apply: normal PROTECTED
     progression, then readiness may apply).
     - 4–6: `UP_WEIGHT` / `ADD_REP` become `HOLD` repeating L; any other
       status is kept. Reason: "Codo 5/10: no subas hoy."
     - 7–10: deload - weight `floor(base × 0.9 / loadStep) × loadStep`, at
       least one step below base, never below 0, reps `repMin`, status
       `DELOAD_LOAD`. Bodyweight: `HOLD` repeating L ("Codo 8/10: quita reps o
       usa una variante más fácil.").
     Mode `PROTECTED`, `targetRir` unchanged.
  3. **Readiness** applies when the check is *low*: sleep ≤ 2, energy ≤ 2 or
     pain ≥ 4. Then `UP_WEIGHT` / `ADD_REP` become `HOLD` repeating L.
     When it is *severe* (sleep = 1, energy = 1 or pain = 5) it deloads instead,
     with the same rule and bodyweight fallback as the elbow at 7+. Either way
     `targetRir` + 1 and mode `READINESS`. With no history only `targetRir`
     changes. Reasons: "Estado bajo: mantén y deja RIR 3." / "Estado muy bajo:
     baja a 54 kg y deja RIR 3."
  4. **Normal**: the engine's suggestion unchanged, mode `NORMAL`.
- **Output** `ModifiedSuggestion` = the 32a `Suggestion` plus `mode` and
  `targetRir` (the adjusted target, `null` when the params have none). Exactly
  `plannedSets` sets, as in 32a. Weights have two decimals at most, no
  floating-point residue; reasons use "PC" for 0 kg, like 32a.
- **Shared deload** - extract the 32a deload weight into an exported helper
  in `progression.ts` and reuse it, without changing 32a behavior.

## Out of scope

- Storing or asking for readiness, elbow pain or the return counter, the
  "Retorno 1/3" chip, the N-day setting and showing `targetRir` (33b).
- Wiring the modifiers into the Workout DTO (33b).
- Substitutes when the elbow hurts (34a) and the deload detector (34d).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Context, precedence and return mode** - types, the `deloadWeight`
   extraction, `suggestWithModifiers` with the normal passthrough and the
   return rule.
   **Done when:** `npm test` covers: no context = the engine's suggestion with
   mode `NORMAL`; return 1/2/3 at 85/90/100 % rounded down (60 kg step 2.5 →
   50 / 52.5 / 60; 47.5 kg step 5 → 40 / 40 / 45); `targetRir` + 1; reps
   `repMin`; bodyweight keeps the weights; no history → normal first-time
   suggestion; the 32a tests still pass unchanged.
2. [x] **Elbow rule, readiness and precedence** - rules 2 and 3.
   **Done when:** `npm test` covers: elbow 0–3 and `null` → no change; 4–6 →
   UP/ADD become HOLD while DELOAD/STALLED stay; 7+ → deload (60 kg step 2.5
   → 52.5) and the bodyweight HOLD; the elbow rule ignored for non-PROTECTED
   exercises; readiness low on each of the three values (pain 4 low, pain 3
   not); severe → deload; `targetRir` + 1 and the first-time case; return
   beats elbow 8 and severe readiness; elbow 5 beats severe readiness; elbow 2
   lets readiness apply; same inputs twice → equal outputs; reasons carry the
   numbers.

## Files / areas

- New: `src/lib/fitness/modifiers.ts` (+ `modifiers.test.ts`).
- `src/lib/fitness/progression.ts` - export `deloadWeight` (and
  `baseWeight`, already exported), used by both modules.

## Data / contracts

```ts
type Readiness = { sleep: number; energy: number; pain: number }; // 1..5 each
type ModifierContext = {
  returnSession: 1 | 2 | 3 | null;
  readiness: Readiness | null;
  elbowPain: number | null; // 0..10
};
type SuggestionMode = "RETURN" | "PROTECTED" | "READINESS" | "NORMAL";
type ModifiedSuggestion = Suggestion & { mode: SuggestionMode; targetRir: number | null };

function suggestWithModifiers(
  params: ProgressionParams,
  history: HistorySession[],
  context: ModifierContext
): ModifiedSuggestion;

// progression.ts
function deloadWeight(base: number, loadStep: number): number;
```

No database, API or UI change. Input ranges are validated where 33b reads them
from the user; this module trusts typed inputs.

## Testing

Vitest only (`npm test`): the cases in each step. Nothing to check in the
browser until 33b.

## Notes for the AI

- Thresholds chosen by the user on 2026-11-30: return session 1 at 85 %
  (then 90 %, 100 %), rounded down; readiness low = any ≤ 2 (pain ≥ 4) →
  HOLD + RIR +1, severe = any 1 (pain 5) → −10 %; elbow 0–3 normal / 4–6 HOLD
  / 7+ −10 %; precedence is exclusive (only the highest that applies). Do not
  tune them without asking.
- The pain direction (5 = worst) is the reading recorded at spec time; 33b's
  UI must label it that way.
- Keep 32a's outputs byte-for-byte; the extraction is a pure refactor.
- `targetRir` null stays null (no +1 on an unknown target).
- Verify baseline: `npm test` (429), `npm run lint` and `npm run build`
  passed on this tree during 32b's `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6939,"specSha256":"ece5002eaddc60f106c5c9dbb60bff3f53a773d5761500f46b57531b16658e07","branch":"refs/heads/feature/l-gica-pura-con-tests","head":"5a963acb9bf2e4f443cbda2e50abd56a3481b2d1","baseRef":"refs/heads/master","baseCommit":"5a963acb9bf2e4f443cbda2e50abd56a3481b2d1","sourceTree":"aa262cb81b62c32f1ba4eda42d3ac6763f8d716f","absentOptional":[]} -->
