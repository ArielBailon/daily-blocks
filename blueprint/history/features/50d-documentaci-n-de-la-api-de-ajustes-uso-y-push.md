# Feature: Documentación de la API de ajustes, uso y push

**From build-plan:** feature 50d
**Build attempt:** 1
**Branch:** feature/documentaci-n-de-la-api-de-ajustes-uso-y-push
**Status:** verified

## Goal

`/docs` covers the last 13 endpoints: appearance, notification settings, usage
time and push. With them every endpoint of the API is documented and the pending
list is empty.

## Requirements

From `blueprint/build-plan.md` and `blueprint/context/decisions.md`:

- «Ajustes, uso y push - 13 endpoints; la lista de pendientes queda vacía.»
- [50b, 50c, 50d] División del resto de la API: «En 3 partes»: 50b auth, días, plantillas, foco y Winter Arc (15); 50c Fitness completo (22); 50d ajustes, uso y push (13) (2026-12-22).
- [50b, 50c, 50d] Probar escrituras desde `/docs`: «Sí, con aviso»: se pueden probar todos, como en FastAPI, y cada endpoint que escribe avisa en su descripción que cambia datos reales (2026-12-22).

## In scope

| Group in `/docs` | Endpoints |
|---|---|
| Ajustes (4) | `GET` and `PUT /api/appearance`, `GET` and `PUT /api/notifications/settings` |
| Tiempo de uso (4) | `GET /api/usage/days/[date]`, `PUT /api/usage/days/[date]/[device]`, `GET` and `PUT /api/usage/rules` |
| Notificaciones push (5) | `POST` and `DELETE /api/push/subscribe`, `POST /api/push/test`, `/test-scheduled` and `/deliver` |

The three groups go after "Fitness: ajustes" and before "Fitness (lectura)".

## Out of scope

- Changing any endpoint's behavior, validation or messages, or validating
  responses at runtime.
- Adding `/api/push/*` to `docs/mobile-api.md` (Web Push does not apply to
  Android), or editing the docs. A difference found is reported, not fixed here.
- Removing `pending.ts` or its test: with the list empty, they still catch a new
  route that nobody documented.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review of
the whole feature. Checkpoint commits are disabled. `/complete` creates the
feature commit.

## Build steps

- [x] **1. Settings.** Schemas and paths for appearance and notification
      settings. Move the `{ error, field }` response of `fitness-settings.ts` to
      `common.ts` so all of them share it.
      **Done when** the 4 are documented and out of `PENDING`, both `PUT` reject
      unknown fields in the document, and their 400 shows `field`.
- [x] **2. Usage time.** Schemas and paths for the 4 endpoints, plus the
      `USAGE_PC_TOKEN` security scheme. Export the two body schemas of
      `validation/usage.ts`.
      **Done when** the 4 are documented and out of `PENDING`; the examples of
      the four sections of `docs/mobile-api.md` parse; and only the two `PUT`
      list the PC token.
- [x] **3. Push.** Schemas and paths for the 5 endpoints. Move `deliveryBody`
      from the `deliver` route to `validation/push.ts`, unchanged, so the route
      and the document use the same one.
      **Done when** the 5 are documented and out of `PENDING`; `deliver` appears
      without session, with its signature header and its own 401; and the
      existing push tests still pass.
- [x] **4. Introduction and final check.** Remove the sentence about what is
      missing and update the comment of `pending.ts`.
      **Done when** `PENDING` is `[]`; `/docs` lists 57 endpoints in 13 groups;
      the tests show that the 9 new writes start with «**Cambia datos reales.**»
      and that no `GET` does; `npx tsc --noEmit` fails if a response schema and
      its type differ; in the browser the 4 reads answer with data that matches
      their schemas; and lint, tests and build pass.

## Files / areas

- New in `src/lib/openapi/`: `settings.ts` (appearance and notifications),
  `usage.ts`, `push.ts`, and one test file for their examples and types.
- Changed in `src/lib/openapi/`: `document.ts`, `document.test.ts` (access table),
  `common.ts`, `fitness-settings.ts`, `pending.ts`.
- Changed without altering behavior: `src/lib/validation/usage.ts` (two
  `export`), `src/lib/validation/push.ts` and
  `src/app/api/push/deliver/route.ts` (the moved schema).
- Read only: the other 8 route files, `src/lib/auth/gate.ts`, `src/lib/auth/access.ts`,
  `src/lib/appearance/`, `src/lib/usage/`, `src/lib/notifications/`,
  `docs/mobile-api.md`.

## Data / contracts

- No database, environment variable or dependency changes.
- **Access**, as decided by `src/lib/auth/gate.ts`:

  | Endpoints | Opened by |
  |---|---|
  | `PUT /api/usage/rules` | Session or `USAGE_PC_TOKEN` |
  | `PUT /api/usage/days/[date]/[device]` | Session; `USAGE_PC_TOKEN` only with `device` = `pc` |
  | `POST /api/push/deliver` | No session: QStash's signature in the `Upstash-Signature` header |
  | The other 10 | Session (cookie or token) |

  `API_READ_TOKEN` opens none. The document never contains a token or key value.
- **Codes**, from each route, besides the 401 without a session:

  | Endpoint | Success | Errors |
  |---|---|---|
  | `GET /appearance` | 200 | none: if the database fails it returns the default palette |
  | `PUT /appearance`, `PUT /notifications/settings` | 200 | 400, 500 |
  | `GET /notifications/settings`, `GET /usage/rules` | 200 | 500 |
  | `GET /usage/days/[date]`, both usage `PUT` | 200 | 400, 500 |
  | `POST` and `DELETE /push/subscribe` | 200 | 400, 500 |
  | `POST /push/test`, `/push/test-scheduled` | 200 | 500, 503 |
  | `POST /push/deliver` | 200 | 400, 401 (`Firma inválida`), 404, 500 |

- **`field` in the 400.** The three settings and usage `PUT` groups name the
  rejected field, or `null`. `PUT /notifications/settings` omits it when the body
  is not JSON. `GET /usage/days/[date]`, `subscribe` and `deliver` answer only
  `{ error }`.
- **Descriptions, in Spanish, must state** what the schemas cannot:
  - `PUT /appearance`: the three colors are required; uppercase is accepted and
    saved in lowercase.
  - `PUT /notifications/settings`: at least one field, no repeated tags, IANA time
    zone; saving also reschedules the web's pending block notifications.
  - `GET /usage/days/[date]`: `today` or a date from today − 7 to today; a device
    without data is `null`.
  - `PUT /usage/days/[date]/[device]`: replaces the whole day of that device; the
    newest `measuredAt` wins and an older upload answers 200 with
    `stored: false`; bounds of `measuredAt`; `unlocks` only for `phone`; `today`
    is not accepted.
  - `PUT /usage/rules`: replaces all the rules; the server does not compile the
    expressions. `GET`: `source: "default"` when none were uploaded.
  - `POST /push/subscribe`: called by the browser; repeating the same `endpoint`
    updates its keys. `DELETE`: answers 200 also when it did not exist.
  - `POST /push/test`: **sends a real notification now** to every subscribed
    device. `/test-scheduled`: the same in 60 s, and repeating it replaces the
    previous one.
  - `POST /push/deliver`: only QStash can call it, so trying it from `/docs`
    answers 401, or 404 if QStash is not configured; a stale or repeated message
    answers 200 with `delivered: false`.

## Testing

- Vitest, next to source: examples, types, access of the special cases, and the
  codes of the 13. The tests of 50a to 50c already cover coverage and the warning;
  the access table of `document.test.ts` gains `deliver` and the two usage `PUT`.
- Response types: `Appearance`, `NotificationSettingsValues`, `UsageDayDto`,
  `UsageRulesDto`; the rest from each route's return type (type-only imports).
- Browser check of `/docs` with a temporary local instance, as in 50c. Send only
  the 4 reads against the real database: no write, no test notification.

## Notes for the AI

- The appearance and notification examples of `docs/mobile-api.md` are inline, not
  `json` blocks: rely on the type check and the browser check.
- In `PUT /usage/days/[date]/[device]` the docs have two blocks: the first is the
  request and the second the response.
- The color pattern only shows lowercase; hence the description. Check that the
  `measuredAt` of the body appears as a string.
- Known difference to report, not fix: `docs/fitness-api.md` says 14 muscle
  groups; the code has 15.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8153,"specSha256":"37623ce8a5e855357f0f68134282fe39d41e7e97e16bb86aba98a56728128f52","branch":"refs/heads/feature/documentaci-n-de-la-api-de-ajustes-uso-y-push","head":"8e4bcf91b1d47a79715503d3b21010100a09afa2","baseRef":"refs/heads/master","baseCommit":"8e4bcf91b1d47a79715503d3b21010100a09afa2","sourceTree":"063317fa1de693593c082038f6a2cbdde7dd8426","landing":"local-merge","absentOptional":[]} -->
