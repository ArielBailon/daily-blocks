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

### F-40 [P3] open - The "could not substitute" message can stay on a card for the rest of the workout

**File:** src/components/fitness/ExerciseCard.tsx:544
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** This branch introduces it: before, the message only existed inside the sheet. If you close the sheet during the
wait and the server rejects the change, or if "Reintentar" is rejected, the card shows "No se pudo sustituir el ejercicio.
Reintenta.". Only opening "Máquina ocupada" again clears it, and that button disappears once a set is done. Reproduced with the real
screen: after the rejection, a set was logged and saved, and the message stayed with nothing left to retry. No data is affected.
**Suggested fix:** Clear `replacement` when a set of that card changes, or show the message only while no set is done.
**Resolution:**

### F-41 [P3] open - A late day state answer gives a substituted card the weights of the old exercise

**File:** src/components/fitness/ActiveWorkout.tsx:341
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit behaves the same. `applyDayState` matches cards by slot and
does not check that the answer talks about the same exercise. If you save the day state, substitute an exercise before the answer
arrives, and the substitution answers first, the older answer still describes the old exercise. The new card then takes its
suggestion and weights, and they are saved: "Ej 6-4", without history, showed 40 kg x 8 from the exercise it replaced, on the screen
and on the server. The sets are not marked as done, so you can still see and correct them. It needs the two answers out of order.
**Suggested fix:** Skip a card when the `exerciseId` of the answer is not the one on the card. The day state is out of scope in this
spec, so it can be done later.
**Resolution:**
