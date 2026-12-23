# Feature: Documentación de auth, días, plantillas, foco y Winter Arc

**From build-plan:** feature 50b
**Build attempt:** 1
**Branch:** feature/documentaci-n-de-auth-d-as-plantillas-foco-y-winter-arc
**Status:** verified

## Goal

`/docs` also covers the 15 endpoints of auth, days, presets, focus and Winter
Arc, with their bodies, responses and errors, ready to try from the page. Those
that write say that they change real data.

## Requirements

From `blueprint/build-plan.md` and `blueprint/context/decisions.md`:

- «Auth, días, plantillas, foco y Winter Arc - 15 endpoints en `/docs`; los que escriben avisan que cambian datos reales.»
- [50b, 50c, 50d] División del resto de la API: «En 3 partes»: 50b auth, días, plantillas, foco y Winter Arc (15); 50c Fitness completo (22); 50d ajustes, uso y push (13) (2026-12-22).
- [50b, 50c, 50d] Probar escrituras desde `/docs`: «Sí, con aviso»: se pueden probar todos, como en FastAPI, y cada endpoint que escribe avisa en su descripción que cambia datos reales (2026-12-22).

## In scope

| Group | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/logout` |
| Días | `GET /api/days`, `GET /api/days/[date]`, `POST /api/days/[date]/generate`, `PATCH /api/days/[date]/blocks/[id]`, `DELETE /api/days/[date]/blocks` |
| Plantillas | `GET` and `POST /api/presets`, `PATCH` and `DELETE /api/presets/[id]` |
| Foco | `GET /api/focus/active`, `POST /api/focus/sessions`, `PATCH /api/focus/sessions/[id]` |
| Winter Arc | `GET /api/arc/stats` |

- Request bodies from the existing Zod input schemas; new response schemas.
- Security schemes that say which token opens each endpoint.

## Out of scope

- `/api/fitness/*` (50c); settings, usage and push (50d). They stay in `PENDING`.
- Changing any endpoint's behavior, validation or messages, or validating
  responses at runtime.
- Blocking or confirming writes from `/docs`: they run when the user sends them.
- Rewriting `docs/mobile-api.md`: it stays the Android contract. A difference
  found between it and the code is reported, not fixed here.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review of
the whole feature. Checkpoint commits are disabled. `/complete` creates the
feature commit.

## Build steps

- [x] **1. Shared pieces and access.** Move what several groups need out of
      `document.ts` and `fitness-v1.ts` (date and instant helpers, error body,
      response helper) into `src/lib/openapi/common.ts`. Split Bearer into two
      schemes and assign them per endpoint. Keep `additionalProperties: false`
      where a request schema is strict; keep responses open.
      **Done when** `npm test` passes, the 7 v1 endpoints keep their paths,
      parameters and response codes, and a test shows they accept the session
      cookie, the session token or `API_READ_TOKEN`.
- [x] **2. Days and Winter Arc.** Schemas and paths for the 5 day endpoints and
      `GET /api/arc/stats`.
      **Done when** the 6 are documented and out of `PENDING`; the full examples
      of `docs/mobile-api.md` for `GET /api/days/[date]`, `generate`,
      `GET /api/days` and `GET /api/arc/stats` parse; and `npx tsc --noEmit`
      fails if a response schema and its type differ.
- [x] **3. Presets and focus.** Schemas and paths for the 4 preset and 3 focus
      endpoints.
      **Done when** the 7 are documented and out of `PENDING`, the
      `FocusSessionDto` example parses, the type check covers `Preset`,
      `FocusSessionDto` and `CoverageInfo`, and the start body shows both forms
      (fixed preset, and `CUSTOM` with `workMinutes` 5 to 120 and `breakMinutes`
      0 to 30).
- [x] **4. Auth.** Login and logout.
      **Done when** both are documented and out of `PENDING`, login needs no
      credentials in the document, and a test parses every reply of `loginReply`,
      `invalidBodyReply` and `serverErrorReply` with the schema of its status
      (200, 400, 401, 429, 500, 503).
- [x] **5. Warning and final check.** Add the warning to the endpoints that write
      and update the introduction of the document.
      **Done when** a test shows that every documented `POST`, `PUT`, `PATCH` and
      `DELETE` outside auth starts its description with
      «**Cambia datos reales.**» and no `GET` does; `PENDING` has 35 entries; in
      the browser `/docs` lists the 22 endpoints in their groups and
      `GET /api/days/today` answers 200; and lint, tests and build pass.

## Files / areas

- New in `src/lib/openapi/`: `common.ts`, `days.ts`, `arc.ts`, `presets.ts`,
  `focus.ts`, `auth.ts` and their tests.
- Changed: `document.ts`, `document.test.ts`, `fitness-v1.ts`, `pending.ts`.
- Read only: the 13 route files, `src/lib/validation/{auth,day,day-range,focus,preset}.ts`,
  `src/lib/day-view.ts`, `src/lib/presets.ts`, `src/lib/focus/`, `src/lib/arc/`,
  `src/lib/auth/`, `docs/mobile-api.md`.

## Data / contracts

- No database, environment variable or dependency changes.
- **Access**, as decided by `src/lib/auth/gate.ts`:

  | Endpoints | Opens with |
  |---|---|
  | `POST /api/auth/login` | nothing (public) |
  | `/api/v1/fitness/*`, `GET /api/days`, `GET /api/arc/stats` | session cookie, session token or `API_READ_TOKEN` |
  | the rest | session cookie or session token |

- **Codes.** Every protected endpoint documents 401 (`{ error, code: "UNAUTHORIZED" }`).
  The others come from each route's code, matching the tables of
  `docs/mobile-api.md`. Creating a preset and starting focus answer 201; clearing
  a day answers 204 with no body.
- **409 of `generate`** has two shapes: `{ error }` for a closed day, and
  `{ error, needsConfirmation: true, count }` when blocks with content would be
  removed.
- **Login 200** has two shapes: `{ ok: true }` with the cookie, and
  `{ token, expiresAt }` with `client: "native"`. Errors carry `code`; 429 adds
  `retryAfterMin` and the `Retry-After` header.
- **`date` in the path.** `GET /api/days/[date]` accepts `today`, or today and
  later. The writing endpoints accept only `YYYY-MM-DD`, today and later.
- **Descriptions, in Spanish, must state** what the schema cannot: `from` and `to`
  required with at most 120 days, start before end, at least one field in the
  `PATCH` bodies, `completed` only on today's blocks, no repeated times in a
  preset, and that the default preset cannot be deleted.
- **Side effects of reads.** `GET /api/days/[date]` closes past days and
  `GET /api/focus/active` settles a session whose time ran out. Their
  descriptions say so, without the warning.
- **Auth descriptions.** Logout says that trying it ends this browser's session;
  login says that 5 failed attempts lock it for some minutes. Neither carries the
  warning: they do not change the user's data.

## Testing

- Vitest, next to source: examples, reply shapes, access, warning and coverage.
- Import route, loader and Prisma-backed modules as types only.
- Browser check of `/docs` with a temporary local instance, as in 50a. Try only
  reads against the real database; never send a write from the check.

## Notes for the AI

- Prefer the existing types (`DayDto`, `Preset`, `FocusSessionDto`,
  `CoverageInfo`, `ArcSummary`, `ArcProgress`). For shapes built inside a route
  (`GET /api/days`, `generate`), derive the type from the handler's return type if
  that works as a type-only import; do not refactor the route.
- Some examples in `docs/mobile-api.md` are partial (the 201 of focus). Use only
  the complete ones.
- `zod-openapi` closes output objects; 50a reopens every object in `override`.
  Limit that to `io === "output"`, because `startFocusInput` really rejects extra
  fields.
- Reuse the input schemas; add descriptions in the OpenAPI modules, not in
  `src/lib/validation/`.
- `/docs` needs no change: it reads `/api/openapi.json`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":7826,"specSha256":"28706f63c8212660e1d05bc5fff322dc4ba6d0f5bd0e20d56703d337aa19ed22","branch":"refs/heads/feature/documentaci-n-de-auth-d-as-plantillas-foco-y-winter-arc","head":"99094a204f745fbbef6da254584645010ea70424","baseRef":"refs/heads/master","baseCommit":"99094a204f745fbbef6da254584645010ea70424","sourceTree":"eecc97b0a507ca41c8683fa513f9fc00c1ac0325","landing":"local-merge","absentOptional":[]} -->
