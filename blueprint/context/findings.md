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

### F-46 [P3] open - A new card shows the old note if the card where it was edited is removed before the answer

**File:** src/components/fitness/ActiveWorkout.tsx:327
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same result. You add an exercise that is already in
the session, or substitute another one for it. Before the answer arrives, you edit its note, the note is saved and you remove the card
where you wrote it. The answer brings the older note and no other card has the new one, so the new card shows the old text while the
server has the new one. Editing it replaces the new note. Reloading shows the right one. It needs an answer slower than a save and a
removal together. Reproduced with the real screen and route on a throwaway database.
**Suggested fix:** Remember the last note saved for each exercise in this session and use it when no other card shows the exercise. A
note discarded by a removal must not come back (31c).
**Resolution:**
