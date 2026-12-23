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

### F-29 [P2] open - A removed exercise stays in the workout when the request fails

**File:** src/components/fitness/ActiveWorkout.tsx:273
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** "Quitar ejercicio" takes the card off the screen first and ignores the result of `structural`. With no
connection, or behind a save that fails, the request is never sent, and nothing sends it later. The notice says the
changes will be saved on retry, and the next good save clears it. On the server the exercise keeps its saved sets, so it
is still there after a reload, and in the history and records after "Terminar". Reproduced with the real hook: the
request was not sent in two minutes, nor with the next save. What the screen shows was only read in the code. It was
like this before this branch.
**Suggested fix:** Use the result of `structural`: if it fails, put the card back in its place and queue its sets again,
since `dropExercise` took them out of the queue.
**Resolution:**
