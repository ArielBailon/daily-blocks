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

### F-43 [P3] open - With the same exercise twice, a note can block saves until the next edit

**File:** src/components/fitness/useSessionAutosave.ts:117
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. The session has the same exercise on
two cards. While one copy is being substituted, you edit the note of the other copy and remove it. The waiting card still shows the
old exercise, so its note stays in the queue, but the server no longer has it and rejects every save with "Ejercicio inválido para
esta sesión". When the substitution answers, `replaceExercise` retries before the new card is on the screen, so that save is rejected
too. Reproduced with the real screen and route on a throwaway database, on a good network. Nothing is lost: the next edit, finishing
the session or coming back to the app saves everything.
**Suggested fix:** Retry after the cards on the screen are updated.
**Resolution:**

### F-44 [P3] open - A note edited while its exercise is being added or substituted in shows the old text on the new card

**File:** src/components/fitness/ActiveWorkout.tsx:326
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. You add an exercise that is already
in the session, or substitute another one for it, and edit its note before the answer arrives. The new card takes the note of the
answer, which is older: one card shows the new text, the other the old one, and the server has the new one. Editing the old text
later replaces the new note. Reloading shows the right one. Reproduced with the real screen and route on a throwaway database.
**Suggested fix:** When the new card enters the screen, take the note of another card with the same exercise if there is one.
**Resolution:**

### F-45 [P3] open - A comment in applyDayState describes a case that can no longer happen

**File:** src/components/fitness/ActiveWorkout.tsx:352
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** This branch introduces it. The comment says that a late answer may describe the exercise that a substitution
replaced, but a substitution can no longer start while the day state is being saved. The check is still needed for the opposite case:
a locked card whose substitution did reach the server. A wrong reason can make someone delete a check that is needed.
**Suggested fix:** Say in the comment that the server may already have the substitute of a locked card.
**Resolution:**
