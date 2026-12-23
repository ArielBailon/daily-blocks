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
**Resolution:** Note 2026-12-23 (F-20): measured from this PC with 9 exercises, one history query for all of them opened
a workout in 736 ms instead of 1,044 ms. It reads the whole history of those exercises. The other points are not measured.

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
