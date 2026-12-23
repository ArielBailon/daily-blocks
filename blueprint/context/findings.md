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

### F-40 [P3] open - The "could not substitute" message can stay on a card for the rest of the workout

**File:** src/components/fitness/ExerciseCard.tsx:544
**Found:** 2026-12-23 by /audit independent (scope: current; lens: quality)
**Why it matters:** This branch introduces it: before, the message only existed inside the sheet. If you close the sheet during the
wait and the server rejects the change, or if "Reintentar" is rejected, the card shows "No se pudo sustituir el ejercicio.
Reintenta.". Only opening "Máquina ocupada" again clears it, and that button disappears once a set is done. Reproduced with the real
screen: after the rejection, a set was logged and saved, and the message stayed with nothing left to retry. No data is affected.
**Suggested fix:** Clear `replacement` when a set of that card changes, or show the message only while no set is done.
**Resolution:**

### F-42 [P3] open - A day state saved while a substitution or an addition waits does not reach that card

**File:** src/components/fitness/ActiveWorkout.tsx:328
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** It was like this before this branch: the base commit gives the same results. It is the opposite order of F-41 and
the spec leaves it out of scope. Reproduced with the real screen and route on a throwaway database, holding the first answer until
after the day state:
- **Substitution or added exercise.** The new card shows 50 kg x 9 without the adjustment of today, while the server suggests
  40 kg x 8 and the other cards show it. Those weights are saved with the first set logged on that card.
- **Rejected substitution.** The unlocked card shows the new weights, but the server keeps the old ones until a set of that card is
  edited, because a locked card does not queue its sets.
Reloading before logging a set shows the right suggestion in the first case. It needs the day state to be saved during that wait.
**Suggested fix:** Do not let them overlap: disable the day state buttons while a substitution or an addition waits, and those two
while the day state is being saved.
**Resolution:**
