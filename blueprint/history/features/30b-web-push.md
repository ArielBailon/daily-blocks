# Feature: Web Push

**From build-plan:** feature 30b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/web-push`

## Goal

Let the installed PWA receive notifications even with the screen locked.
The user turns notifications on per device from a new `/ajustes` page; the
server can then send a push to every subscribed device with standard Web Push
(VAPID) through the `web-push` library, with no Firebase SDK or account. This
is the delivery half of the shared infrastructure: 30c schedules deferred
pushes on top of `sendPush`, and 31b (rest timer) and 35 (block notifications)
use both.

## In scope

- **Service worker** (`public/sw.js`): a `push` handler that shows a
  notification from the JSON payload, and a `notificationclick` handler that
  closes it and focuses an open window of the app (navigating it to the
  payload URL), or opens a new one. The existing offline behavior stays as it
  is.
- **`PushSubscription` model:** one row per subscribed browser/device, unique
  by `endpoint`.
- **`POST /api/push/subscribe`** stores or refreshes the browser's subscription
  (upsert by endpoint). **`DELETE /api/push/subscribe`** removes it. Both need
  the session (30a proxy); bodies validated with zod.
- **`POST /api/push/test`** sends a test notification right away to every
  subscribed device and returns the counts. This proves delivery now; the
  delayed "60 s" test belongs to 30c.
- **`/ajustes` page** with a "Notificaciones" card and an "Ajustes" link in the
  NavBar. The card shows this device's state and asks for permission **only
  after a tap**:
  - unsupported browser (no service worker, `PushManager` or `Notification`):
    explains that this browser cannot receive notifications, and that on
    iPhone the app must be installed on the home screen first;
  - server not configured (VAPID keys missing): explains which variables are
    missing;
  - permission denied: explains how to re-enable it in the browser settings;
    no button;
  - not subscribed: "Activar notificaciones";
  - subscribed: "Enviar notificación de prueba" and "Desactivar en este
    dispositivo";
  - pending state on every button while working, and errors announced with
    `role="alert"`.
- **`sendPush(payload, options)`** in `src/lib/notifications/push.ts`: sends to
  every stored subscription with `urgency: "high"` and a TTL taken from
  `options.ttlSec` (default 60 s). On success it sets `lastSuccessAt`; when the
  push service answers `404` or `410` it deletes that subscription; other
  failures are counted and logged with the status code only (never the
  endpoint or keys). Returns `{ sent, removed, failed }`. When VAPID is not
  configured it returns a typed "not configured" result instead of throwing.
- **`npm run push:vapid`** prints a fresh VAPID key pair to paste into the
  environment.
- **Dependency:** `web-push` (runtime) and `@types/web-push` (dev).

## Out of scope

- Scheduling, `ScheduledPush`, QStash and `/api/push/deliver` (30c), including
  the delayed "Notificación de prueba en 60 s" button.
- Hiding a push when the app is open and focused on the workout session, and
  the `rest-timer` tag (31b).
- Block notifications and their settings (35).
- Fitness settings on `/ajustes` (31a onward).
- Firebase SDK or account; any other channel (email, SMS).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Model, dependency and send logic** - install `web-push` and
   `@types/web-push`; `PushSubscription` model and an additive migration;
   `src/lib/notifications/config.ts` (reads VAPID env), `payload.ts` (zod
   schema and builder for the notification payload), `push.ts` (`sendPush`
   with an injectable sender for tests); `scripts/generate-vapid.ts` plus the
   `push:vapid` script.
   **Done when:** the migration SQL contains only `CREATE TABLE
   "PushSubscription"` and its unique index, shown before it is applied to the
   remote database; `npm test` passes with tests for payload validation
   (required title and url, same-origin path only, length limits), `sendPush`
   updating `lastSuccessAt` on success, deleting on 404 and 410, counting
   other failures, and returning "not configured" without VAPID; `npm run
   push:vapid` prints two keys.
2. [x] **Subscribe, unsubscribe and test routes** - `POST`/`DELETE
   /api/push/subscribe` and `POST /api/push/test`, with zod bodies in
   `src/lib/validation/push.ts`.
   **Done when:** lint, typecheck and tests pass, and curl with a session
   cookie against `npm run dev` shows: an invalid body → `400`; a valid
   subscription → `200` (stored once even when posted twice); `DELETE` →
   `200`; no session → `401`.
3. [x] **Service worker and `/ajustes`** - `push` and `notificationclick` in
   `public/sw.js`; `src/app/ajustes/page.tsx` (passes the VAPID public key and
   whether VAPID is configured to the client); `NotificationsCard` client
   component; "Ajustes" in the NavBar.
   **Done when:** `npm run build` passes, and with `npm run dev` (the user
   starts it) in a desktop browser: "Activar notificaciones" asks for
   permission only after the tap; after allowing, "Enviar notificación de
   prueba" shows a system notification; clicking it focuses or opens the app
   on the payload URL; "Desactivar en este dispositivo" returns the card to
   "not subscribed"; denying permission shows the denied state. Android with
   the installed PWA and the screen locked is the acceptance check after the
   deploy (HTTPS), recorded as pending if it cannot run before `/complete`.
4. [x] **Docs and env** - `.env.example` documents `VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `npm run push:vapid`; AGENTS.md
   Commands lists `push:vapid`.
   **Done when:** both files are updated; final lint, typecheck, tests and
   build pass.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (33 files, 306 tests) and
  `npm run build` pass; the build lists `/ajustes`, `/api/push/subscribe` and
  `/api/push/test`.
- Migration `20261130173455_push_subscriptions` applied with `prisma migrate
  deploy`; `migrate status` up to date. `npm run push:vapid` prints a key pair.
- curl against `npm run dev` (port 3001) with a locally signed session and a
  fake `https://push.example.invalid/...` endpoint: no session → 401 on all
  three routes; invalid body and `http:` endpoint → 400; posting the same
  subscription twice → 200, 200 and one row; `DELETE` twice → 200, 200; no
  test rows left. `POST /api/push/test` → 503 while `VAPID_SUBJECT` was
  missing or lacked `mailto:`, then `200 { sent: 0, removed: 0, failed: 0 }`.
- Browser (user, desktop): enabling asks for permission on tap, the test
  notification arrived, clicking it opened the app, disabling returned the
  card to "not subscribed" (0 rows afterwards). The denied state was not
  exercised.
- **Pending:** Android with the installed PWA and the screen locked, which
  needs the HTTPS deploy.

## Files / areas

- New: `src/lib/notifications/{config,payload,push}.ts` with tests,
  `src/lib/validation/push.ts`, `src/app/api/push/subscribe/route.ts`,
  `src/app/api/push/test/route.ts`, `src/app/ajustes/page.tsx`,
  `src/components/ajustes/NotificationsCard.tsx`, `scripts/generate-vapid.ts`,
  `prisma/migrations/<ts>_push_subscriptions/`.
- Changed: `public/sw.js`, `prisma/schema.prisma`,
  `src/components/layout/NavBar.tsx`, `package.json` (dependency and script),
  `.env.example`, `AGENTS.md`.

## Data / contracts

- **`PushSubscription`:** `id Int @id @default(autoincrement())`,
  `endpoint String @unique`, `p256dh String`, `auth String`,
  `createdAt DateTime @default(now())`, `lastSuccessAt DateTime?`.
- **Subscribe body:** the browser's `PushSubscription.toJSON()` shape,
  `{ endpoint, keys: { p256dh, auth } }`; `endpoint` must be an `https:` URL
  (max 1000 chars); keys are base64url strings (max 200 chars). Extra fields
  such as `expirationTime` are ignored. Response `200 { ok: true }`.
- **Unsubscribe body:** `{ endpoint }`; deleting an unknown endpoint is still
  `200` (idempotent).
- **Test response:** `200 { sent, removed, failed }`; `503 { error }` when
  VAPID is not configured; `500 { error }` on an unexpected failure.
- **Push payload** (JSON, what `sw.js` reads): `{ title: string (1-100),
  body?: string (≤ 300), url: same-origin path starting with "/" (default
  "/"), tag?: string (≤ 64), renotify?: boolean, vibrate?: number[] }`. The
  service worker always adds `icon: "/icon/192"` and passes `data: { url }`.
  `renotify` is only sent together with a `tag`, as browsers require.
- **Env:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
  (`mailto:` or `https:` URL, required by the push services). Missing any of
  them = not configured: `/ajustes` says so and `sendPush` sends nothing.

## Testing

Vitest for `payload.ts` and `push.ts` (sender and Prisma calls injected; no
network or database). Routes, the service worker and the card are covered by
build, typecheck, curl and the manual browser pass; no browser harness is
configured.

## Notes for the AI

- The public VAPID key reaches the client as a prop from the server page, so
  no `NEXT_PUBLIC_` variable is needed. Convert it with the usual
  base64url → `Uint8Array` helper for `applicationServerKey`.
- `public/sw.js` is plain JS served as is (no bundling); keep it dependency
  free. `sw.js` is already public in the proxy and served with `no-cache`, so
  the new version installs on the next load.
- Use `navigator.serviceWorker.ready` before `pushManager.subscribe`; the
  registration already exists (`ServiceWorkerRegister`, scope `/`).
- The `notificationclick` handler must stay same-origin: build the target
  with `new URL(data.url, self.location.origin)` and ignore anything whose
  origin differs.
- On Android, Chrome delivers through FCM transparently; no Firebase code is
  involved.

## Open questions

- None blocking. Default TTL is 60 s (the plan only says "short and
  configurable"; callers pass `ttlSec`). The immediate test push is added here
  so this feature can be verified on its own; 30c adds the delayed one.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":10266,"specSha256":"4c72fc2a2074e2c1c3b4b25443c5c944aac179295bb9e362b1e81c3992028aba","branch":"refs/heads/feature/web-push","head":"043963f4c154a8aab0fc2b99332c2736c5648dcb","baseRef":"refs/heads/master","baseCommit":"043963f4c154a8aab0fc2b99332c2736c5648dcb","sourceTree":"d66fc2f3188457abce79d65a3cd456d932027435","absentOptional":[]} -->
