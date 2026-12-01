# Feature: Programación y ajustes

**From build-plan:** feature 35b
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/programaci-n-y-ajustes`

## Goal

Turn the 35a transitions into real push notifications: whenever a day is
generated or edited, cancel and reschedule that day's pending block
notifications (key `block:<date>:<startTime>`) through the existing
`PushScheduler`, with a configurable lead time (default 5 min, 0 = at the
start), muted tags, and a notification-only time zone (default
America/Guayaquil; the rest of the app keeps `APP_TIME_ZONE`).

## In scope

- **Data (one additive migration)**: model `NotificationSettings`, single row
  `id = 1` like `FitnessSettings`: `blockLeadMin Int @default(5)` (0..60),
  `mutedTags BlockTag[] @default([])`, `timeZone String
  @default("America/Guayaquil")`. Read with defaults when the row is missing.
- **Time zone helper** - `zonedTimeToUtcIn(timeZone, dateKey, minutes)` in
  `src/lib/date.ts`, sharing the wall-clock logic of `zonedTimeToUtc`
  (which keeps its signature and behavior).
- **Pure planning** - `planBlockPushes(...)` in a new
  `src/lib/notifications/block-pushes.ts`:
  - Transitions from 35a over **all** blocks; then muted tags are dropped (a
    muted DEEP block does not notify, but `A, DEEP, A` still notifies both A's).
  - `sendAt` = the block start in the notification time zone minus the lead
    time; only `sendAt > now` is kept (past ones are neither sent nor kept).
  - Message: title "Ahora: <activity>" with lead 0, "En <n> min: <activity>"
    otherwise; `<activity>` is the block text, or the tag label when the text
    is blank; body = the tag label when the block has both text and tag; `url:
    "/"`, `tag: "block"` with `renotify` (each notification replaces the
    previous one on the device).
  - Output: `{ schedule: [{ key, sendAt, payload }], cancel: string[] }`, where
    `cancel` = the day's currently SCHEDULED `block:<date>:*` keys not in
    `schedule`.
- **Sync** - `syncDayBlockPushes(deps, date)` in
  `src/lib/notifications/block-sync.ts`: loads the plan's blocks, the
  settings, the day's SCHEDULED block records and now; applies the plan;
  **skips** a key whose current record is SCHEDULED with the same `sendAt` and
  payload (no republish, saves QStash budget); cancels the rest. Best effort:
  without VAPID or a transport it does nothing; errors are logged and never
  fail the caller. A closed day or a missing plan cancels everything pending
  for that date.
- **Store** - the scheduler store gains `listScheduled(prefix)` (SCHEDULED
  records whose key starts with `prefix`, including `sendAt`); `ScheduledRecord`
  gains `sendAt`.
- **Wiring** - after a successful `POST /api/days/[date]/generate`,
  `PATCH /api/days/[date]/blocks/[id]` and `DELETE /api/days/[date]/blocks`,
  and after saving the notification settings (today and every later day that
  has a plan), call the sync and await it before responding.
- **Settings API** - `GET` / `PUT /api/notifications/settings` (session only,
  like `/api/fitness/settings`; not on the read API): validates `blockLeadMin`
  (integer 0..60), `mutedTags` (array of known tags, no duplicates) and
  `timeZone` (an IANA zone accepted by `Intl.DateTimeFormat`); errors as
  `{ error, field }`.
- **UI - /ajustes** - a "Avisos de bloques" section in `NotificationsCard` (or
  a sibling card): "Antelación (min)" number field, one checkbox per tag under
  "Silenciar etiquetas", and a time-zone `<select>` from
  `Intl.supportedValuesOf("timeZone")`. Same autosave and inline
  `role="alert"` errors as `TrainingSettingsCard`. A hint explains that block
  notifications need notifications enabled above.

## Out of scope

- An on/off switch for block notifications (muting every tag or disabling
  push in the browser covers it today), per-block overrides, quiet hours.
- Changing `APP_TIME_ZONE` or any non-notification date logic.
- The open-source scheduler (36d).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure planning and time zone** - `zonedTimeToUtcIn`,
   `planBlockPushes`, the message builder.
   **Done when:** `npm test` covers: lead 5 → 5 min before in
   America/Guayaquil (07:30 local = 12:25 UTC); lead 0 → title "Ahora: …";
   another zone (Europe/Madrid) shifts the instant; a 00:00 block with lead 5
   fires the previous evening; past instants dropped; muted tag dropped while
   the surrounding A's still notify; blank text uses the tag label; `cancel`
   lists stale keys only; same input twice → equal output; `zonedTimeToUtc`
   tests still pass.
2. [x] **Settings** - migration, loader with defaults, validation, API,
   `/ajustes` section.
   **Done when:** `prisma migrate dev` applies the additive migration;
   `npm test` covers the validation (lead −1 and 61 rejected, unknown tag,
   duplicate tag, invalid zone); lint and build pass.
3. [x] **Sync and wiring** - `listScheduled`, `syncDayBlockPushes`, calls from
   generate / block PATCH / blocks DELETE / settings save.
   **Done when:** `npm test` covers the sync with fake deps (schedules new
   keys, skips unchanged ones, cancels removed ones, does nothing when not
   configured, swallows a transport error); typecheck and build pass; manual
   try (needs VAPID and QStash, or the local transport): generate today with
   blocks a few minutes ahead and receive the notification; edit a block and
   see the pending one replaced.

## Files / areas

- `prisma/schema.prisma` + new migration.
- `src/lib/date.ts` (+ test); new `src/lib/notifications/block-pushes.ts`,
  `block-sync.ts`, `block-settings.ts` (+ tests).
- `src/lib/notifications/scheduler.ts`, `scheduler-config.ts` (store).
- `src/app/api/days/[date]/generate/route.ts`,
  `src/app/api/days/[date]/blocks/route.ts`,
  `src/app/api/days/[date]/blocks/[id]/route.ts`; new
  `src/app/api/notifications/settings/route.ts`.
- `src/app/ajustes/page.tsx`, `src/components/ajustes/` (new block
  notifications section).

## Data / contracts

```ts
type NotificationSettingsValues = { blockLeadMin: number; mutedTags: BlockTag[]; timeZone: string };
// defaults: { blockLeadMin: 5, mutedTags: [], timeZone: "America/Guayaquil" }

function zonedTimeToUtcIn(timeZone: string, dateKey: string, minutes: number): Date;

function planBlockPushes(input: {
  date: string;
  blocks: TransitionBlock[];
  settings: NotificationSettingsValues;
  now: Date;
  scheduledKeys: string[]; // SCHEDULED block:<date>:* keys
}): { schedule: { key: string; sendAt: Date; payload: PushPayloadInput }[]; cancel: string[] };

// GET/PUT /api/notifications/settings -> NotificationSettingsValues | 400 { error, field } | 500 { error }
```

## Testing

Vitest (`npm test`) for the time-zone helper, the planning, the validation
and the sync with fake deps. Real delivery needs VAPID + QStash (or the local
transport) and is a manual try; no live evidence is claimed unless run.

## Notes for the AI

- Decisions (2026-11-30 master plan): only changes between consecutive blocks
  notify; muted categories apply to tags; key `block:<date>:<startTime>`; the
  configurable time zone applies only to notifications. (2026-12-01): empty
  blocks ignored, no end-of-day notification.
- Decisions made at spec time (confirm in review): message wording, lead
  range 0..60, `tag: "block"` with renotify, no on/off switch, skip
  republishing unchanged keys.
- Follow `rest-push.ts` for the real deps (`readVapidConfig`,
  `pushScheduler`) and keep the sync best effort like `syncRestPush`.
- Migrations: `prisma migrate dev` with a named additive migration; never
  `db push`. Read the Next.js route-handler guide before adding the route.
- Verify baseline: no `Verify` command is declared; `npm test` (527),
  `npm run lint` and `npm run build` passed on this tree during 35a's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7971,"specSha256":"98cc0dab881f8151072aefa96f4244caa009ac8c3071d07f9374f18e356d4da8","branch":"refs/heads/feature/programaci-n-y-ajustes","head":"3bf452b616f9afcea863a1c28ff1797c6a2fa51b","baseRef":"refs/heads/master","baseCommit":"3bf452b616f9afcea863a1c28ff1797c6a2fa51b","sourceTree":"3cd7e5768a67722c75e22016c11987f467d5e9a1","absentOptional":[]} -->
