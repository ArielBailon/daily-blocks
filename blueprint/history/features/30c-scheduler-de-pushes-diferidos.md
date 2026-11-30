# Feature: Scheduler de pushes diferidos

**From build-plan:** feature 30c
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/scheduler-de-pushes-diferidos`

## Goal

Send a push at an exact future moment (the rest timer in 31b, block changes in
35) without a cron: Vercel Hobby cron runs once a day. A deferred message is
published to Upstash QStash with `Upstash-Not-Before`; at that moment QStash
calls back `POST /api/push/deliver`, which sends through `sendPush` (30b) only
if the scheduled record is still current. Rescheduling or cancelling the same
key bumps a version, so a stale message can never ring even when a QStash
cancel fails or QStash retries. A "Notificación de prueba en 60 s" button in
`/ajustes` proves the whole path; with the PWA installed on Android and the
screen locked it is the Phase 0 acceptance check.

## In scope

- **`ScheduledPush` table** (one row per key) and **`PushDailyCount`** (one row
  per UTC day).
- **`pushScheduler`** in `src/lib/notifications/scheduler.ts`:
  - `schedule(key, sendAt, payload)`: validates the payload (30b schema),
    increments the key's `version` (1 for a new key), stores `sendAt`,
    `payload` and status `SCHEDULED`, removes the previous transport message
    when there was one (best effort; a failure is logged and ignored), then
    publishes a new message `{ key, version }` due at `sendAt` and stores its
    `providerMessageId`. Returns the stored record's `id`.
  - `cancel(key)`: if the key is `SCHEDULED`, increments `version`, sets
    `CANCELLED` and removes the transport message (best effort). Unknown or
    already finished keys are a no-op.
  - `deliver(key, version)`: atomically claims the record (`SCHEDULED` →
    `SENT` only where `key` and `version` match) and, only when the claim
    succeeds, calls `sendPush(payload, { ttlSec })`. A stale version, a
    cancelled or already sent record, or an unknown key does nothing.
  - The planned contract named `cancel(id)`; callers in 31b and 35 address a
    push by its key (`rest-timer:<sessionId>`, `block:<date>:<startTime>`), so
    `cancel` takes the key. `schedule` still returns the record id.
- **Transports** behind one small interface (`publish(body, notBefore)` →
  message id, `remove(messageId)`):
  - **QStash** with `@upstash/qstash` (`publishJSON` to
    `${APP_BASE_URL}/api/push/deliver` with `notBefore` in Unix seconds;
    `messages.delete` to remove). Used when `QSTASH_TOKEN`, both signing keys
    and an `https://` `APP_BASE_URL` are set.
  - **Local** for development: an in-process `setTimeout` that calls
    `deliver` directly (QStash cannot reach localhost). Used only when QStash
    is not configured and `NODE_ENV !== "production"`.
  - Neither available (production without QStash): `schedule` returns a typed
    "not configured" result.
  - BullMQ or an internal worker for Docker is 36d; only the interface is
    shaped for it here.
- **`POST /api/push/deliver`**, public in the proxy since 30a: reads the raw
  body, verifies `Upstash-Signature` with the current and next signing keys
  (`Receiver` from `@upstash/qstash`), validates `{ key, version }`, then calls
  `deliver`. Bad or missing signature → `401`; invalid body → `400`; otherwise
  `200 { delivered: boolean }`, also for stale messages so QStash does not
  retry them. When QStash is not configured the route answers `404`.
- **Daily counter:** every QStash publish increments `PushDailyCount` for the
  current UTC day; when the count passes 500 a warning is logged once that day
  (`QStash: 501 mensajes hoy (límite gratuito 1000)`). The local transport is
  not counted.
- **`/ajustes`:** in the subscribed state, a "Notificación de prueba en 60 s"
  button calls `POST /api/push/test-scheduled`, which schedules key `test` 60 s
  ahead (a second tap replaces the first: only the latest rings). The card
  confirms "Programada para las HH:MM:SS" or shows the error.
- **Env and docs:** `.env.example` documents `QSTASH_TOKEN`,
  `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, `APP_BASE_URL` and
  the optional `QSTASH_URL` (regional endpoint shown in the Upstash console).

## Out of scope

- Rest-timer and block-notification scheduling (31b, 35) and any
  hide-when-focused logic in the service worker (31b).
- BullMQ / Redis / Docker scheduler (36d).
- Retrying a failed send after a claim; pushes are short-lived (TTL), so a
  missed one is not resent.
- A UI for the daily counter.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Tables and scheduler core with tests** - `ScheduledPush` and
   `PushDailyCount` models with one additive migration;
   `src/lib/notifications/scheduler.ts` with the store, transport, sender and
   clock injected; `src/lib/notifications/budget.ts` (pure "should warn"
   decision for the counter).
   **Done when:** the migration SQL only creates the two tables and the unique
   key index, and is shown before it is applied to the remote database; `npm
   test` covers: new key → version 1 and one publish; reschedule → version 2,
   old message removed, new one published; a failing remove still reschedules;
   `cancel` → `CANCELLED`, version bumped, message removed; `cancel` of an
   unknown key → no-op; `deliver` with the current version sends once; a
   repeated `deliver` (retry) sends nothing; `deliver` with an old version or
   after `cancel` sends nothing; the warning fires only on the transition past
   500.
2. [x] **Transports, configuration and the deliver route** - install
   `@upstash/qstash`; `qstash.ts` and `local.ts` transports,
   `scheduler-config.ts` choosing one; `src/app/api/push/deliver/route.ts`.
   **Done when:** lint, typecheck and tests pass, and against `npm run dev`:
   `POST /api/push/deliver` without a signature → `401` with QStash configured,
   `404` without it.
3. [x] **Test button** - `POST /api/push/test-scheduled` (session required)
   and the button in `NotificationsCard`.
   **Done when:** `npm run build` passes, and with `npm run dev` and this
   desktop browser subscribed, the button shows the scheduled time and the
   notification arrives about 60 s later through the local transport; tapping
   twice delivers only one. After the deploy with QStash, the same button on
   Android with the PWA installed and the screen locked is the Phase 0
   acceptance check, recorded as pending if it cannot run before `/complete`.
4. [x] **Docs and env** - `.env.example` and the overview-facing notes.
   **Done when:** the variables and how to get them from the Upstash console
   are documented; final lint, typecheck, tests and build pass.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (34 files, 318 tests) and
  `npm run build` pass; the build lists `/api/push/deliver` and
  `/api/push/test-scheduled`.
- Migration `20261130174909_scheduled_pushes` applied with `prisma migrate
  deploy`; `migrate status` up to date.
- Implementation notes against the installed `@upstash/qstash` 2.13:
  `messages.cancel` (not the deprecated `delete`); `notBefore` in Unix
  seconds; `Receiver.verify` also checks the exact `/api/push/deliver` URL so a
  signature for another endpoint is rejected.
- curl against `npm run dev` (port 3001, local transport): `/api/push/deliver`
  → 404 without QStash; `/api/push/test-scheduled` without a session → 401;
  two scheduled tests plus a simultaneous tap in the browser left one `test`
  row at version 3 that moved from `SCHEDULED` to `SENT` about 60 s later;
  `PushDailyCount` stayed empty (local transport is not counted). The user
  received exactly one notification.
- **Pending:** `/api/push/deliver` → 401 on a bad signature and the real
  QStash round trip need Upstash credentials and the HTTPS deploy; the Phase 0
  acceptance (Android, installed PWA, screen locked) runs after that deploy.

## Files / areas

- New: `src/lib/notifications/{scheduler,budget,qstash,local,scheduler-config}.ts`
  with tests for `scheduler` and `budget`, `src/app/api/push/deliver/route.ts`,
  `src/app/api/push/test-scheduled/route.ts`,
  `prisma/migrations/<ts>_scheduled_pushes/`.
- Changed: `prisma/schema.prisma`, `src/components/ajustes/NotificationsCard.tsx`,
  `package.json`, `.env.example`.

## Data / contracts

- **`ScheduledPush`:** `id Int @id @default(autoincrement())`,
  `key String @unique` (≤ 100 chars, e.g. `test`, `rest-timer:12`,
  `block:2026-12-01:09:00`), `sendAt DateTime`, `payload Json` (validated push
  payload), `ttlSec Int @default(60)`, `providerMessageId String?`,
  `status ScheduledPushStatus` (`SCHEDULED | SENT | CANCELLED`),
  `version Int @default(1)`, `updatedAt DateTime @updatedAt`.
- **`PushDailyCount`:** `day DateTime @id @db.Date` (UTC day), `count Int`.
- **QStash message body:** `{ "key": string, "version": positive int }`.
- **Deliver claim:** `updateMany({ where: { key, version, status: SCHEDULED },
  data: { status: SENT } })`; the send happens only when exactly one row was
  updated. This is what makes delivery idempotent.
- **`schedule` result:** `{ status: "scheduled", id, sendAt }` or
  `{ status: "not_configured" }`. `sendAt` in the past is accepted and
  delivered as soon as possible.
- **`POST /api/push/test-scheduled`:** `200 { sendAt: ISO string }`;
  `503 { error }` when no transport or VAPID is configured; `500 { error }`.

## Testing

Vitest for `scheduler.ts` (in-memory store and fake transport, injected clock)
and `budget.ts`. Signature verification is delegated to the official
`Receiver`; the route is covered by the curl checks and the live test. No
browser harness is configured.

## Notes for the AI

- Check the installed `@upstash/qstash` API before wiring it (`Client`,
  `publishJSON({ url, body, notBefore })`, `messages.delete(id)`,
  `Receiver({ currentSigningKey, nextSigningKey }).verify({ signature, body })`)
  in `node_modules`, not from memory.
- Verify the signature over the exact raw body text (`await request.text()`),
  then parse it.
- The local transport lives in the dev server's memory: a hot reload drops
  pending timers, which is acceptable for development only.
- Upstash counts published messages toward the free 1,000/day; deletes are not
  counted here.
- Remind the user before pushing that Vercel needs the four QStash variables
  and that `APP_BASE_URL` must be the deployed `https://` URL.

## Open questions

- None blocking. Needed from the user before the live QStash test: an Upstash
  account (free) and its `QSTASH_TOKEN` and signing keys; development works
  without them through the local transport.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":10717,"specSha256":"a1bc6608d8515eae0e9138bda749baed5864755792552d74aea7d9c0f2febe5c","branch":"refs/heads/feature/scheduler-de-pushes-diferidos","head":"f04d4ca461359b1d949cca9366580e49d313f9d2","baseRef":"refs/heads/master","baseCommit":"f04d4ca461359b1d949cca9366580e49d313f9d2","sourceTree":"28802cadc7dc01e8370651c6a26944f1748188b1","absentOptional":[]} -->
