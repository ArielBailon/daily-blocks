# Feature: Wake Lock en Workout

**From build-plan:** feature 31d
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/wake-lock-en-workout`

## Goal

Keep the phone screen on while a workout session is IN_PROGRESS and the
Workout screen is open, so the timer, steppers and notes stay visible between
sets. The lock is re-acquired when the app comes back to the foreground and
fails silently where the browser does not support it.

## In scope

- **When.** `ActiveWorkout` is rendered only while there is an IN_PROGRESS
  session, so the lock is held exactly while it is mounted: requested on
  mount, released on unmount (finish → `/fitness`, discard → the routine
  list, or leaving Workout).
- **Re-acquire.** The browser releases a screen wake lock when the page is
  hidden. On `visibilitychange` to `visible`, request it again if none is
  held.
- **Silent failure.** No `navigator.wakeLock` (unsupported browser or insecure
  context), a rejected `request("screen")` (`NotAllowedError`, low battery,
  hidden page) or a failing `release()` never shows an error, never throws
  and never logs above `console.debug`. Nothing in the UI changes.
- **No duplicates.** At most one sentinel at a time: a request in flight or a
  held lock is not requested again; a lock acquired after the component
  unmounted is released immediately.
- **Implementation.** A small `keepScreenOn(nav, doc)` in
  `src/lib/fitness/wake-lock.ts` that returns a `stop()` function, with
  `navigator`/`document` injected so it is unit-testable; a
  `useWakeLock()` hook in `src/components/fitness/useWakeLock.ts` calls it in
  an effect; `ActiveWorkout` calls the hook.

## Out of scope

- A toggle or setting to disable it, an on-screen indicator, or a message when
  it is unsupported.
- Keeping the screen on outside Workout (focus timer, Hoy).
- Any change to the rest timer, steppers or notes.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Wake lock keeper** - `src/lib/fitness/wake-lock.ts` with
   `keepScreenOn(nav, doc)` and its tests.
   **Done when:** `npm test` covers, with fake `navigator`/`document`:
   acquire on start; no `wakeLock` → no error and `stop()` works; a rejected
   request → no throw; re-request on `visible` after the sentinel was
   released; no second request while one is held or in flight; `stop()`
   releases the sentinel and removes the listener; a lock that resolves after
   `stop()` is released at once; a failing `release()` is swallowed.
2. [x] **Wire into Workout** - `useWakeLock()` and the call in
   `ActiveWorkout`.
   **Done when:** lint, typecheck, tests and build pass; in the browser on
   `npm run dev` (port 3001), with `navigator.wakeLock.request` instrumented:
   opening Workout with a session in progress requests `"screen"` once;
   hiding and showing the tab requests it again; discarding the session
   releases it; the routine list (no session) requests nothing; with
   `navigator.wakeLock` removed the page works with no console errors. The
   test session is discarded afterwards.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (39 files, 386 tests; 8
  new in `wake-lock.test.ts`) and `npm run build` pass.
- Browser on `npm run dev` (port 3001) with `navigator.wakeLock.request`
  replaced before load by a recorder: the routine list (no session) requested
  nothing; starting a Lun · Push session requested `"screen"`; with the lock
  dropped, `hidden` requested nothing and `visible` requested it again; a
  second `visible` while held requested nothing; discarding the session
  released it.
- In dev the start shows `request, request, release`: React StrictMode mounts,
  unmounts and remounts the effect, and the first lock (resolved after the
  first cleanup) is released at once by the "late lock" path, leaving one held.
  Production mounts once.
- With `navigator.wakeLock` removed, a session started and was discarded with
  no console errors or warnings.
- Test sessions discarded. **Pending:** the screen staying on with the
  installed PWA on Android, after the HTTPS deploy.

## Files / areas

- New: `src/lib/fitness/wake-lock.ts` (+ test),
  `src/components/fitness/useWakeLock.ts`.
- Changed: `src/components/fitness/ActiveWorkout.tsx` (one hook call).

## Data / contracts

No server, API or database change. Browser API used: Screen Wake Lock
(`navigator.wakeLock.request("screen")` → `WakeLockSentinel` with `released`
and `release()`), available in secure contexts (HTTPS or localhost).

## Testing

Vitest for `wake-lock.ts` with fake `navigator`/`document` (the test
environment is Node, so no real DOM). The real request/release is observed in
the browser on port 3001 by wrapping `navigator.wakeLock.request` before the
page loads; the locked-screen behaviour on the phone is checked with the
installed PWA after the HTTPS deploy, like 30c and 31b.

## Notes for the AI

- The old Screen Wake Lock of feature 25 was retired with `/ahora`; there is
  nothing to reuse.
- `ActiveWorkout` is keyed by session id in `src/app/fitness/workout/page.tsx`,
  so a new session remounts it and requests a new lock.
- Do not add UI or logs for failures: the build plan asks for silent failure.
- Use port 3001 for manual checks and discard the test session at the end.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":5430,"specSha256":"abb45fb7a16970875d08d7cc3372e88fbce32abf9a0eec8c3f5cd061d3f11c17","branch":"refs/heads/feature/wake-lock-en-workout","head":"a4b4f7585628580386494fd1f0b22421001eaef7","baseRef":"refs/heads/master","baseCommit":"a4b4f7585628580386494fd1f0b22421001eaef7","sourceTree":"7cc26863f5fc0b2535c490a7827c1e1624ee12e1","absentOptional":[]} -->
