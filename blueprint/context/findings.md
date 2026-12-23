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

### F-38 [P2] open - After a lost answer to a substitution, sets go to the other exercise and a note blocks every save

**File:** src/components/fitness/ActiveWorkout.tsx:354
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. If "Máquina ocupada" reaches the server but
its answer is lost, the server already has the new exercise and the card still shows the old one, with "No se pudo sustituir el
ejercicio. Reintenta.". Reproduced with the real screen, hook, route and a throwaway in-memory Postgres:
- **Wrong exercise.** Close the sheet, log a set and finish: the screen says "Press inclinado con barra" and the set and its best
  mark are saved in "Press de pecho en máquina", with no error.
- **Blocked saves.** Edit the fixed note of that card: every save fails with "Ejercicio inválido para esta sesión", so later sets of
  other exercises are not saved. "Quitar" on that card clears it (on the base commit it did not). A reload loses them.
- **Retry.** Picking the same substitute again answers 400, because the server rejects replacing an exercise with itself.
P2 because it needs an answer lost after the server saved the change. The spec leaves other limits of substituting out of scope, but
not this one.
**Suggested fix:** When a substitution fails without an answer, read the session again (the `GET` route exists) and refresh that
card. Also accept a substitution whose exercise is already in the slot as done, so that a retry works.
**Resolution:**

### F-39 [P3] open - An edit made just as a day state answer arrives can be overwritten without warning

**File:** src/components/fitness/ActiveWorkout.tsx:321
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. `applyDayState` calls `queue` inside the
`setExercises` updater, which React can run after a newer edit was queued. The old sets then replace the newer ones in the queue. The
screen keeps the new value, the server gets the old one, and no error shows: 98 kg on the screen, empty on the server. Reproduced with
the real screen and hook by placing the edit between the answer and its render; 2 of 351 random runs on a bad network ended like this
(one was traced to this cause, the other has the same symptom). The window is a few milliseconds and any later edit of that card
saves it, so it is rare.
**Suggested fix:** Queue those sets outside the updater, from the state React committed, so that a newer edit is never replaced.
**Resolution:**
