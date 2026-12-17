# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to merge while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-10 [P2] open - Parallel wrong passwords are counted as one by the login throttle

**File:** src/lib/auth/login.ts:27
**Found:** 2026-12-17 by /audit (scope: full; lens: security)
**Why it matters:** `attemptLogin` reads the throttle row, runs the slow password
check, and then writes an absolute failure count computed from the row it read.
Requests that arrive together all read the same count and all write the same next
value, so many guesses can cost one failure and the lock after repeated failures
can be exceeded. This password is the only barrier of a public app. Found by
reading the code path; not reproduced against a database. The slow hash and the
password's own strength limit the practical gain.
**Suggested fix:** Count the attempt atomically before verifying the password
(one upsert with `increment`, or a row lock in a transaction), and clear it on
success.
**Resolution:**

### F-11 [P2] open - A push whose publish failed is never sent or retried

**File:** src/lib/notifications/scheduler.ts:82
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** `schedulePush` stores the row as `SCHEDULED` before calling
QStash. If the publish throws, the row stays `SCHEDULED` with no
`providerMessageId`, and the next `syncDayBlockPushes` sees the same time and
payload and counts it as `unchanged`. Reproduced with the real functions and an
in-memory store: first sync with QStash down returns `null`, second sync with
QStash up returns `{ scheduled: 0, unchanged: 1 }` and publishes nothing. The
first error also stops the remaining pushes of that day.
**Suggested fix:** Treat a `SCHEDULED` row without `providerMessageId` as not
scheduled in the block sync, so the next sync publishes it.
**Resolution:**

### F-12 [P2] open - A rejected workout update can be half saved, and it is not serialized with the rest timer

**File:** src/lib/fitness/sessions.ts:438
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** Two problems in `updateDraft`. First, it returns
`{ ok: false }` from inside the `$transaction` callback after earlier writes;
returning does not roll back, so a request answered with 400 or 409 can still
have saved notes, checklist values, an added exercise or the first exercises of
the batch. The comment "a bad request changes nothing" holds only for the notes
check. Second, `applyRestOp` locks the session row with `FOR UPDATE` and
`updateDraft` does not, yet `updateDraft` reads the sets, deletes them and
inserts them again. A rest "done" operation that commits between the read and the
insert loses its `restSecActual`, and two overlapping PATCHes can collide on the
set's unique key. Found by reading the code; the race was not reproduced.
**Suggested fix:** Take the same row lock at the start of `updateDraft`, and
throw a typed error (mapped back to the result outside the transaction) instead
of returning once something may have been written.
**Resolution:**

### F-13 [P2] open - Hoy does not show blocks filled by generating an existing day again

**File:** src/components/hoy/BlockRow.tsx:43
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** "Generar día" fills existing empty blocks in place, keeping
their ids (`src/lib/daily-plan.ts`), and then calls `router.refresh()`.
`BlockRow` copies its props into state on mount and `BlockList` keys it by block
id, so a row that was empty keeps showing empty until a full reload, although the
server already stores the routine's text and tag. Spec 13b chose that local state
when generating never changed an existing block; feature 19 added the fill later.
Found by reading the code, not observed in the browser.
**Suggested fix:** Remount the rows after a successful generate (for example, a
key that changes with the generation), without re-syncing state on every render,
which 13b rules out.
**Resolution:**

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

### F-16 [P3] open - Unused exports and documentation that no longer matches the app

**File:** src/lib/date.ts:13
**Found:** 2026-12-17 by /audit (scope: full; lens: quality)
**Why it matters:** `serverNowMs` has no caller. `isValidRange` (`blocks.ts`),
`blockPeriod` (`activitywatch/period.ts`), `EMPTY_WALK` (`fitness/walk.ts`) and
`weekDates` (`fitness/week.ts`) are used only by tests. In the docs: the
`RoutinePreset` comment in `prisma/schema.prisma` sits above `LoginThrottle`; the
appearance default is described as Grafito there and in `project-overview.md`,
but `palette.ts` defaults to Kairos; `coding-standards.md` still describes a
project without auth; `AGENTS.md` keeps its placeholder description; and the
README is the create-next-app text. Agents read several of these as fact.
**Suggested fix:** Delete `serverNowMs` and, if no test needs them as helpers,
the test-only exports. Correct the comments and docs. Current requirement lost:
None.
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

### F-21 [P3] open - An exercise is marked as stalled once after a return that repeats it

**File:** src/lib/fitness/progression.ts:164
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** The engine compares the last five sessions, and return
sessions count with their reduced weight. When an exercise appears in all three
return sessions, the second normal session after them shows "Estancado" and
repeats the same sets, although nothing stalled. Simulated with the real engine,
with 5 kg and 2.5 kg steps: one `STALLED`, then progression goes on by itself.
Three such exercises at once would also count for suggesting a deload. This was
already so before F-09 was repaired.
**Suggested fix:** Skip sessions marked `returning` in the stall check only. It
changes a suggestion rule, so it needs the user's decision.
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
**Resolution:**
