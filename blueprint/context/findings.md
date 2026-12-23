# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to merge while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-14 [P3] unverified - Generating a day can run many sequential updates under the default transaction limit

**File:** src/lib/daily-plan.ts:73
**Found:** 2026-12-17 by /audit (scope: full; lens: performance)
**Why it matters:** The fill loop sends one UPDATE per empty block inside an
interactive transaction that keeps Prisma's default 5 s timeout. `sessions.ts`
and `focus/service.ts` raise it to 15 s because the database is remote. A day
with many empty blocks on a slow connection could time out and roll back. The
timeout was not reproduced.
**Suggested fix:** Pass the same 15 s transaction options here.
**Resolution:**

### F-15 [P3] unverified - Fitness reads repeat queries per exercise and load the full set history

**File:** src/lib/fitness/sessions.ts:229
**Found:** 2026-12-17 by /audit (scope: full; lens: performance)
**Why it matters:** `toDto` runs two queries per exercise every time a workout is
opened. `loadTopPRs` (`dashboard.ts`), the exercise progress and
`loadRoutineStatus` read every completed set ever stored, and
`loadProgressionStatus` (`api-v1.ts`) runs `loadRoutineStatus` twice per request.
This grows with the training history. There is no profiling evidence, and for one
user it may stay fast for a long time.
**Suggested fix:** Reuse the already loaded routine status in
`loadProgressionStatus`. Leave the rest until a measurement shows it is slow.
**Resolution:**

### F-17 [P3] open - Request validators and the autosave logic have no tests

**File:** src/lib/validation/day.ts:1
**Found:** 2026-12-17 by /audit (scope: full; lens: tests)
**Why it matters:** The standards put validators in the test scope, but
`validation/day.ts` and `validation/preset.ts` have no test file. The autosave
merge, retry and exit logic in `useSessionAutosave.ts` and the `updateDraft`
transaction are also untested, which is where F-08 and F-12 were found. The 874
existing tests pass, with none skipped or focused.
**Suggested fix:** Add small tests for the two validators, and cover the autosave
and `updateDraft` behavior as part of the F-08 and F-12 repairs.
**Resolution:** Partly covered 2026-12-17: the autosave logic now has
`src/lib/fitness/autosave.test.ts`. Still missing: `validation/day.ts`,
`validation/preset.ts` and `updateDraft`.

### F-19 [P3] unverified - A save that never answers holds the whole queue

**File:** src/components/fitness/useSessionAutosave.ts:19
**Found:** 2026-12-17 by /audit (scope: current; lens: performance)
**Why it matters:** The autosave `fetch` has no time limit, and saves run one at a
time. On a very weak signal, or when the phone suspends a request, one hung save
keeps the next ones, the retry on return and "Terminar" waiting until the browser
gives up. Nothing is lost, since the values stay queued. Regular saves already
worked this way; after F-08, saves started on exit wait as well. Not reproduced
on a phone.
**Suggested fix:** If it shows up at the gym, pass
`signal: AbortSignal.timeout(...)` to that `fetch`, so a hung save fails and is
retried. Do not add it before that.
**Resolution:**

### F-20 [P3] open - Opening a workout or a summary waits for one more query in series

**File:** src/lib/fitness/sessions.ts:242
**Found:** 2026-12-17 by /audit (scope: current; lens: performance)
**Why it matters:** The F-09 repair loads the deload weeks before the parallel
reads of `toDto`, where the old lookup ran in parallel, and adds the same wait to
`session-summary.ts`. Measured from this PC against the real database: about
100 ms of the 1,060 ms that opening a workout takes. From the deployed server it
should be less, but that was not measured. The query and its mapping are also
repeated in `routine-status.ts`, `deload-state.ts` and `api-v1.ts`.
**Suggested fix:** Start the query together with the others and chain only the
history reads on it. Share one loader if those lines are touched anyway.
**Resolution:**

### F-22 [P3] open - No test notices if the return mark is lost on its way to the engine

**File:** src/lib/fitness/progression.ts:229
**Found:** 2026-12-17 by /audit (scope: current; lens: tests)
**Why it matters:** `progressionInputs` passes the `returning` mark from the
stored sessions to the engine. Removing that line leaves every test passing and
brings back the return half of F-09, because the new tests build the engine's
history by hand.
**Suggested fix:** Add one case to the `progressionInputs` tests with a
`returning` session.
**Resolution:** Note 2026-12-17 (F-21): `routine-status.ts` and `session-summary.ts` now also
carry the mark from the database, with no test either.

### F-24 [P3] fixed - Editing the checklist order during a session can mark the wrong item

**File:** src/lib/fitness/sessions.ts:516
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** The web client and the Android app still send positions
(`warmupChecked`/`cooldownChecked`), and the client keeps the list it loaded
when the session opened. If `gym-checklist.ts` is pushed with items reordered,
inserted or removed while a session is in progress, the next autosave maps the
old positions onto the new list and stores the wrong ids. Positions past the end
are ignored, so nothing crashes; the check just lands on another item. The trial
expects content edits, so this is reachable.
**Suggested fix:** 47c should make the web client mark items by id through the
47b endpoint, and the Android app should move to it too. Until then, edit the
lists between sessions only. Changing a title or description is safe.
**Resolution:** Partial (47c, 2026-12-18): the web marks items by id through `PUT /api/fitness/sessions/[id]/checklist` and no longer sends positions. Stays open until the Android app does the same. Fixed 2026-12-19: Android marks by id since its feature 26, and `PATCH` no longer accepts positions.
