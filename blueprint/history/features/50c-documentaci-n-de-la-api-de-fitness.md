# Feature: Documentación de la API de Fitness

**From build-plan:** feature 50c
**Build attempt:** 1
**Branch:** feature/documentaci-n-de-la-api-de-fitness
**Status:** verified

## Goal

`/docs` also covers the 22 endpoints of `/api/fitness/*`, the ones the web and
the Android app use to run a workout, read history and progress, and manage
weight, goal, deload and settings.

## Requirements

From `blueprint/build-plan.md` and `blueprint/context/decisions.md`:

- «Fitness - los 22 endpoints de `/api/fitness/*`.»
- [50b, 50c, 50d] División del resto de la API: «En 3 partes»: 50b auth, días, plantillas, foco y Winter Arc (15); 50c Fitness completo (22); 50d ajustes, uso y push (13) (2026-12-22).
- [50b, 50c, 50d] Probar escrituras desde `/docs`: «Sí, con aviso»: se pueden probar todos, como en FastAPI, y cada endpoint que escribe avisa en su descripción que cambia datos reales (2026-12-22).

## In scope

Paths are under `/api/fitness`. Groups follow the sections of
`docs/mobile-api.md`.

| Group in `/docs` | Endpoints |
|---|---|
| Fitness: entreno (10) | `GET /workout`, `POST /sessions`, `GET`, `PATCH` and `DELETE /sessions/[id]`, `GET` and `PUT /sessions/[id]/checklist`, `POST /sessions/[id]/finish`, `/discard` and `/rest-timer` |
| Fitness: historial y progreso (4) | `GET /dashboard`, `GET /sessions`, `GET /sessions/[id]/summary`, `GET /progress` |
| Fitness: peso, meta y descarga (6) | `GET` and `PUT /bodyweight`, `GET` and `PATCH /goal`, `POST /deload`, `DELETE /deload/[id]` |
| Fitness: ajustes (2) | `GET` and `PUT /settings` |

## Out of scope

- Appearance, notification settings, usage and push (50d). They stay in `PENDING`.
- The 7 endpoints of `/api/v1/fitness/*`: done in 50a, group unchanged.
- Changing any endpoint's behavior, validation or messages, or validating
  responses at runtime.
- Moving the offline workout rules out of `docs/mobile-api.md`, or editing the
  docs. A difference found between them and the code is reported, not fixed here.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review of
the whole feature. Checkpoint commits are disabled. `/complete` creates the
feature commit.

## Build steps

- [x] **1. Weight, goal, deload and settings.** Schemas and paths for these 8
      endpoints. Let a request body be optional in `common.ts` only if step 3
      needs it there.
      **Done when** the 8 are documented and out of `PENDING`; the goal and
      weight schemas are shared with v1 where the type is the same; the
      `GET /settings` example of `docs/mobile-api.md` parses; and `PUT /settings`
      documents that unknown fields are rejected and that its 400 may carry
      `field`.
- [x] **2. History and progress.** Schemas and paths for the 4 reads.
      **Done when** the 4 are documented and out of `PENDING`, the examples of
      `dashboard`, `sessions` and `summary` parse, and `limit` of
      `GET /sessions` is an integer from 1 to 50.
- [x] **3. Workout.** `SessionDto`, the checklist and the other schemas and paths
      of the 10 workout endpoints.
      **Done when** the 10 are documented and out of `PENDING`; the examples of
      `workout`, `SessionDto`, the checklist and `rest-timer` parse; the body of
      `finish` is optional; the 200 of `PATCH` shows both `{ ok: true }` and the
      full session; and the three `op` forms of `rest-timer` appear.
- [x] **4. Introduction and final check.** Update the text about what is missing
      and the order of the groups.
      **Done when** `PENDING` has 13 entries; the existing tests show that the 12
      new writes start with «**Cambia datos reales.**», that no `GET` does, and
      that the 22 open only with a session; `npx tsc --noEmit` fails if a response
      schema and its type differ; in the browser `/docs` lists 44 endpoints and
      the 10 reads answer with data that matches their schemas; and lint, tests
      and build pass.

## Files / areas

- New in `src/lib/openapi/`: `fitness-workout.ts`, `fitness-history.ts`,
  `fitness-body.ts` (weight, goal, deload), `fitness-settings.ts`, and one test
  file for their examples and types.
- Changed: `document.ts`, `pending.ts`, `common.ts`; `fitness-v1.ts` only to
  export pieces that are the same (muscles, goal, walk, readiness).
- Read only: the 15 route files, `src/lib/validation/fitness.ts`,
  `src/lib/fitness/` (`sessions.ts`, `views.ts`, `dashboard.ts`, `history.ts`,
  `session-summary.ts`, `progress.ts`, `rest-timer.ts`, `body.ts`, `params.ts`,
  `modifiers.ts`), `docs/mobile-api.md`.

## Data / contracts

- No database, environment variable or dependency changes.
- **Access.** All 22 open with the session cookie or the session token.
  `API_READ_TOKEN` opens none of them. Each documents 401 and 500.
- **Other codes**, from each route:

  | Endpoint | Success | Errors |
  |---|---|---|
  | `GET /workout`, `/dashboard`, `/progress`, `/goal`, `/settings` | 200 | none |
  | `GET /sessions`, `GET /bodyweight` | 200 | 400 |
  | `POST /sessions` | 201 | 400, 404, 409 |
  | `GET /sessions/[id]`, `GET .../checklist` | 200 | 404 |
  | `PATCH /sessions/[id]`, `PUT .../checklist`, `POST .../finish`, `POST .../rest-timer` | 200 | 400, 404, 409 |
  | `POST .../discard`, `GET .../summary` | 200 | 404, 409 |
  | `DELETE /sessions/[id]` | 204, no body | 404 |
  | `PUT /bodyweight`, `PATCH /goal`, `PUT /settings` | 200 | 400 |
  | `POST /deload` | 201 created, 200 already scheduled | 409 |
  | `DELETE /deload/[id]` | 200 | 404, 409 |

- **Deload state.** The dashboard includes the `id` of a scheduled or running
  week; v1 hides it. They are two components with different names.
- **`GET /progress`** never answers 400: a missing, invalid or future `semana`
  gives the current week.
- **Descriptions, in Spanish, must state** what the schemas cannot:
  - `PATCH /sessions/[id]`: at least one field; `exercises[].sets` replaces every
    set of that slot; a rejected request saves nothing; `exerciseNotes` changes the
    exercise's fixed notes, not only this session; the steps of `walk`; and when it
    answers with the full session.
  - `finish`: idempotent, needs at least one completed set, accepts no body.
  - `DELETE /sessions/[id]`: deletes the session in any status, with its sets.
  - `rest-timer`: unless `notify` is `false`, it can schedule a real push
    notification.
  - `PUT /bodyweight`: overwrites that day's weight; no future dates.
  - `PATCH /goal`: the low goal cannot exceed the high one.
  - `PUT /settings`: multiples of 0.25 kg and no repeated plates.
  - `POST /deload`: no body; the server picks next Monday.
- Client times (`completedAt`, `finishedAt`): ISO 8601 with a zone. Point to the
  offline section of `docs/mobile-api.md` for how the server bounds them.

## Testing

- Vitest, next to source: examples, types, optional body and union responses. The
  tests of 50a and 50b already cover coverage, access and the warning.
- Import route, loader and Prisma-backed modules as types only.
- Browser check of `/docs` with a temporary local instance, as in 50b. Send only
  reads against the real database. For the endpoints with `id`, take one from
  `GET /sessions`; if there is none, say so instead of creating it.

## Notes for the AI

- Reuse the types in the code: `SessionDto`, `ChecklistDto`, `WorkoutView`,
  `DashboardView`, `ProgressView`, `SessionSummary`, `RestOpResponse`, `GoalDto`,
  `BodyWeightDto`, `FitnessSettingsValues`. Take the history page from the route's
  return type.
- `docs/mobile-api.md` shortens `done` and `planned` in the `progress` example, so
  it does not parse as is: rely on the type check and the browser check.
- `SessionDto` has no example under its own endpoint: its anchor is the
  `SessionDto` heading.
- Several input fields use `transform` (`rir`, `notes`, client times). The
  document describes what the client sends: check that `rir` and `completedAt`
  stay optional and that times are strings.
- Known difference to report, not fix: `docs/fitness-api.md` says 14 muscle
  groups; the code has 15.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8064,"specSha256":"85a505873126f2f3771b16de0f3aa6f61257a2567775c2215c20d3062f95573a","branch":"refs/heads/feature/documentaci-n-de-la-api-de-fitness","head":"6961b9aeb530aae73dab191d206bc79ff31efad6","baseRef":"refs/heads/master","baseCommit":"6961b9aeb530aae73dab191d206bc79ff31efad6","sourceTree":"4940370151b0b1ecb1d54f47c3b4f22ac3df076c","landing":"local-merge","absentOptional":[]} -->
