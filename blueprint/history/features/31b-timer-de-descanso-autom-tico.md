# Feature: Timer de descanso automático

**From build-plan:** feature 31b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/timer-de-descanso-autom-tico`

## Goal

When a set is marked ✓ in Workout, a rest timer starts on its own with the
exercise's rest time (31a: exercise override, else the category default from
`FitnessSettings`). A floating bar shows the countdown with +30 s, −30 s and
Saltar. When it ends, the phone rings through a scheduled Web Push even with
the screen locked, and vibrates (plus a notification) when the app is open. The
timer is stored as timestamps on the session, so it survives reloads and every
change bumps a version so a stale push never rings. Each ✓ also records the
actual rest taken (`restSecActual`).

## In scope

- **Server is the source of truth.** `WorkoutSession` gains
  `restTimerStartedAt DateTime?`, `restTimerEndsAt DateTime?` and
  `restTimerVersion Int @default(0)`; `SetLog` gains `restSecActual Int?`.
  `restTimerStartedAt` is the ✓ that started the current rest; it is needed to
  measure `restSecActual` and is not in the build-plan line, so it is recorded
  here.
- **When a rest starts.** Any ✓ (a set going from not completed to completed)
  ends the current rest. Then:
  - exercise in a superset group and **not** the last of its group in session
    order (A1) → no rest; the timer is cleared and its push cancelled;
  - otherwise → a rest of `restSecFor(exercise, settings)` starts. In a
    superset the duration is that of the **last** exercise of the group (A2).
  - The last set of the session also starts a rest (Saltar dismisses it).
  - Un-checking a ✓ does not touch the timer.
- **`restSecActual`.** On a ✓, if `restTimerStartedAt` is set, the completed
  set stores `round((now − restTimerStartedAt) / 1000)` seconds (time between
  the ✓ that started the rest and this ✓). It is kept by later autosaves while
  the set stays completed, and cleared if the set is un-checked. Superset A2
  sets get none when the A1 ✓ cleared the start.
- **Endpoint** `POST /api/fitness/sessions/[id]/rest-timer` (zod, behind the
  existing session proxy):
  - `{ op: "done", sessionExerciseId, setNumber }` → applies the rules above;
  - `{ op: "adjust", deltaSec: 30 | -30 }` → moves `restTimerEndsAt`; if the
    result is ≤ now it behaves like `skip` (no alert);
  - `{ op: "skip" }` → clears `restTimerEndsAt` (keeps `restTimerStartedAt`
    so the next ✓ still records its rest).
  - Every op runs in one transaction (row lock on the session), increments
    `restTimerVersion` and returns `{ restTimer: { endsAt, version } | null,
    version, serverNow, push }` (top-level `version` so a "no timer" answer
    can still be ordered).
- **Push.** Start and adjust call `pushScheduler.schedule("rest-timer:<id>",
  endsAt, payload, { ttlSec: 120 })`; skip, an A1 ✓, finish and discard call
  `pushScheduler.cancel`. Payload: title `Descanso terminado`, body
  `Vuelve a la siguiente serie.`, url `/fitness/workout`, tag
  `rest-timer:<id>`, vibrate `[300, 100, 300]`, **no `renotify`**: with the
  app open the client shows the same notification at the end and the push
  arriving a moment later must replace it silently; a new rest still alerts
  because the client closes the old notification on every op. A
  `not_configured` scheduler or a scheduling error never fails the op: the
  timer is saved and the response carries `push: false`.
- **Finish / discard** clear the timer fields and cancel the push.
- **Session DTO** gains `restTimer: { endsAt, version } | null` (null when the
  end has passed), and each exercise gains `restSec` (resolved with
  `restSecFor`) and `supersetGroup`.
- **Client (`ActiveWorkout`).**
  - On ✓ the bar starts **at once** from the DTO's `restSec` (same shared
    pure rule as the server), then the `done` call replaces it with the
    server's `endsAt`/`version`. The client applies only the answer to its
    latest request. Remaining time is derived from `endsAt` and a server clock
    offset that starts at 0 and is measured on every answer against the
    request's midpoint (a server-rendered timestamp is skewed by hydration).
  - **Floating bar** fixed at the bottom of Workout: remaining `m:ss`
    (`aria-live` off; an `aria-label` with the remaining time on the bar),
    buttons `+30 s`, `−30 s`, `Saltar`, each at least 44 px.
  - **At the end with the app open:** `notifyPhaseEnd()` (beep + vibration from
    `src/lib/focus/feedback.ts`) and, when notification permission is
    granted, `registration.showNotification` with the same tag and payload,
    then the bar disappears.
  - Before each start/adjust/skip the client closes any open notification
    with tag `rest-timer:<id>` (`registration.getNotifications`), so an old
    one does not pile up.
  - **Without push** (unsupported, permission not granted, no subscription on
    this device, or a response with `push: false`): the bar shows
    `Sin notificaciones: el aviso solo suena con la app abierta. Actívalas en
    Ajustes.` with a link to `/ajustes`.
  - **Errors:** if the `done`/`adjust`/`skip` call fails, the local timer keeps
    running, the bar shows `No se pudo sincronizar el descanso; el aviso con la
    pantalla bloqueada puede fallar.` (`role="alert"`), and the next op retries
    normally.

## Out of scope

- Steppers, editing fixed notes (31c), Wake Lock (31d).
- Showing superset labels or reordering the Workout screen for supersets.
- Per-exercise rest editing UI (rest is edited in the seed or in `/ajustes`).
- Progression or suggestions from `restSecActual` (32+).
- Sounds or notifications for the focus timer (unchanged).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Schema and pure rest logic** - one additive migration with the four
   columns above; `src/lib/fitness/rest.ts` with `restAfterDone(exercises,
   sessionExerciseId)` → `{ restSec } | null` (superset rules, A2 duration),
   `adjustEndsAt(endsAt, deltaSec, now)` → `Date | null`, and
   `restSecActual(startedAt, now)`.
   **Done when:** the migration only adds nullable or defaulted columns (SQL
   shown before applying it to the remote database); `npm test` covers a
   normal exercise, A1 (null), A2 (its own rest), an exercise without category
   (ISOLATION rest), the last exercise of the session, `+30`, `−30` past now
   (null), and rounding of `restSecActual`.
2. [x] **Server: endpoint, push and DTO** - `src/lib/fitness/rest-timer.ts`
   (transaction: read session and exercises, apply `rest.ts`, write timer
   fields and `restSecActual`, bump version; then schedule or cancel the push
   outside the transaction), `POST /api/fitness/sessions/[id]/rest-timer`,
   finish/discard clear and cancel, `updateDraft` keeps `restSecActual` like
   `completedAt`, DTO fields above.
   **Done when:** tests pass for the op handler with a fake scheduler (done →
   schedule with `endsAt`; A1 done → cancel; adjust → reschedule; skip →
   cancel; scheduler failure → saved with `push: false`); with `npm run dev`,
   the endpoint answers `401` without a session, `404` for an unknown session,
   `409` for a closed one and `400` for an invalid body.
3. [x] **Rest bar in Workout** - `RestTimerBar` plus wiring in
   `ActiveWorkout`/`ExerciseCard` (✓ → local start + `done`), end alert,
   notification close, no-push notice and sync error.
   **Done when:** lint, typecheck, tests and build pass; in the browser on
   `npm run dev`: ✓ starts the bar with the exercise's rest, +30/−30 change it,
   Saltar hides it, a reload keeps the remaining time, A1 ✓ starts nothing and
   A2 ✓ starts A2's rest, the end vibrates/beeps and shows the notification,
   and the no-push notice appears when notifications are off.
4. [x] **Push round trip on the dev server** - with notifications on and the
   local transport: a rest pushes once at its end with the app in the
   background; an adjust or a new ✓ replaces the pending one (only the latest
   rings, `ScheduledPush` version increases); skip, finish and discard cancel
   it; the next ✓ stores `restSecActual` on that set.
   **Done when:** each case is observed in the browser and in
   `ScheduledPush`/`SetLog`. The Android locked-screen check with QStash runs
   after the HTTPS deploy (same pending item as 30c).

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (37 files, 368 tests) and
  `npm run build` pass.
- Migration `20261130230730_rest_timer` (four added columns only) applied with
  `prisma migrate deploy`.
- `POST /api/fitness/sessions/[id]/rest-timer` against `npm run dev` (port
  3001): 401 without a session; 404 unknown session; 409 discarded session;
  400 for an unknown op, `deltaSec: 45` and invalid JSON.
- Browser, test session #32 (Vie · Upper): ✓ on press inclinado started 3:00
  and counted down; +30/−30 moved it (2:43 → 3:12 → 2:39); a reload kept it
  (2:34); Saltar hid it; A1 ✓ (curl bayesiano) started nothing; A2 ✓ (jalón de
  tríceps) started 1:30; the end vibrated (`[200,100,200]`) and hid the bar;
  with notifications off the bar showed the notice, with them on it did not.
  A ✓ rejected for missing reps/weight starts nothing.
- Found and fixed: the bar showed 1–2 s too much right after a ✓ because the
  clock offset compared `serverNow` with the arrival time (and initially with
  a server-rendered timestamp). The offset now starts at 0 and uses the
  request midpoint; retested 1:30 → 1:29 → 1:28 one second apart.
- Push (local transport, notifications granted): a rest ending with the app
  visible left exactly one `Descanso terminado` notification (tag
  `rest-timer:32`) and `ScheduledPush` `SENT` at `sendAt`, version rising on
  each reschedule; the next ✓ closed it (0 open). With a pending 3:00 rest the
  row was `SCHEDULED`; discarding the session set it `CANCELLED` and cleared
  the timer fields.
- `restSecActual` in `SetLog`: 35 s and 51 s on the A1 sets, `null` on the A2
  sets (A1 cleared the start), 90 s on encogimientos after a full A2 rest.
- **Not observed live:** skip and finish cancelling the push (same
  `syncRestPush` cancel path as discard, covered by unit tests; finishing would
  have added a fake completed session); a truly backgrounded tab (the
  automated browser kept the Workout tab `visible`, so the end notification
  could come from the app or the push). **Pending:** the Android check with
  the screen locked needs the HTTPS deploy with QStash, as in 30c.

## Files / areas

- New: `prisma/migrations/<ts>_rest_timer/`, `src/lib/fitness/rest.ts`
  (+ test), `src/lib/fitness/rest-timer.ts` (+ test),
  `src/app/api/fitness/sessions/[id]/rest-timer/route.ts`,
  `src/components/fitness/RestTimerBar.tsx`, `src/components/fitness/useRestTimer.ts`,
  `src/lib/fitness/rest-push.ts` (real scheduler/Prisma bindings).
- Changed: `prisma/schema.prisma`, `src/lib/fitness/sessions.ts` (DTO,
  `updateDraft`, finish/discard), `src/lib/validation/fitness.ts`,
  `src/app/api/fitness/sessions/[id]/finish/route.ts` and `discard/route.ts`
  (cancel the push), `src/components/fitness/ActiveWorkout.tsx`,
  `src/components/fitness/ExerciseCard.tsx`.
- Reused: `restSecFor` and `getFitnessSettings` (31a), `pushScheduler`
  (30c), `notifyPhaseEnd`/`unlockAudio` (`src/lib/focus/feedback.ts`), the
  clock-offset approach of `FocusProvider`.

## Data / contracts

### `POST /api/fitness/sessions/[id]/rest-timer`

| Body | Effect |
| --- | --- |
| `{ "op": "done", "sessionExerciseId": int, "setNumber": int ≥ 1 }` | records `restSecActual` on that set when a rest was started; starts, or (A1) clears, the timer |
| `{ "op": "adjust", "deltaSec": 30 \| -30 }` | moves the end; no active timer → no-op that still returns the state |
| `{ "op": "skip" }` | clears the end |

- `200 { "restTimer": { "endsAt": ISO string, "version": int } | null,
  "version": int, "serverNow": ISO string, "push": boolean }`.
- `400 { error }` invalid body (`setNumber` 1–30), or a `sessionExerciseId`
  that does not belong to the session (the set row is upserted, since the ✓
  can arrive before the autosave that creates a new set); `404` unknown session; `409` session not
  `IN_PROGRESS`; `401` without a session (proxy); `500` unexpected.
- `push` is `false` when scheduling/cancelling failed or the scheduler is not
  configured; the timer state is saved either way.

### Columns

| Model | Column | Type | Meaning |
| --- | --- | --- | --- |
| WorkoutSession | `restTimerStartedAt` | `DateTime?` | ✓ that started the current rest |
| WorkoutSession | `restTimerEndsAt` | `DateTime?` | end of the active rest; null = no timer |
| WorkoutSession | `restTimerVersion` | `Int @default(0)` | +1 on every op |
| SetLog | `restSecActual` | `Int?` | seconds from the rest start to this ✓ |

### Push

Key `rest-timer:<sessionId>`, `ttlSec` 120 (a push that cannot be delivered
within 2 minutes of the end is pointless). One publish per start or adjust;
a 30-set session stays far below the QStash free tier.

## Testing

Vitest for `rest.ts` and the op handler in `rest-timer.ts` (Prisma access and
the scheduler injected, as in `scheduler.test.ts`). The endpoint, the bar and
the push round trip are checked against the running app on port 3001 (port
3000 is another project); no browser harness is configured. The real
locked-screen Android check needs the HTTPS deploy with QStash.

## Notes for the AI

- The `done` call is separate from the debounced autosave on purpose: the
  timer must start at once. `updateDraft` deletes and recreates `SetLog` rows,
  so it must carry over `restSecActual` exactly as it carries `completedAt`
  (only while the set stays completed), or the value is lost on the next
  autosave.
- Decide A1/A2 from the session's own `SessionExercise.supersetGroup` and
  `order`, not from the routine: exercises can be removed or added mid-session.
- Never schedule inside the Prisma transaction; schedule after it commits,
  using the committed `endsAt`.
- `unlockAudio()` must run on a user gesture (the ✓ tap) so the end beep can
  play.
- Use port 3001 for manual checks. Ask before applying the migration to the
  remote database.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":14355,"specSha256":"365907a99c369e7bad3b1491116b636872279248767a56ca96673000f9d13906","branch":"refs/heads/feature/timer-de-descanso-autom-tico","head":"3eafcefd42462832703f5fc701549bf0d0ba7014","baseRef":"refs/heads/master","baseCommit":"3eafcefd42462832703f5fc701549bf0d0ba7014","sourceTree":"8d7e3d15841012203670575d246aba73958f3163","absentOptional":[]} -->
