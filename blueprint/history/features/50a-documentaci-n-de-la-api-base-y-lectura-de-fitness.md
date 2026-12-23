# Feature: Documentación de la API, base y lectura de Fitness

**From build-plan:** feature 50a
**Build attempt:** 1
**Branch:** feature/documentaci-n-de-la-api-base-y-lectura-de-fitness
**Status:** verified

## Goal

An interactive API reference at `/docs`, like FastAPI's, behind the existing
login. It is generated from Zod schemas, covers the 7 read endpoints of
`/api/v1/fitness/*`, and a test makes every other route either documented or
explicitly pending.

## Requirements

From `blueprint/build-plan.md` and `blueprint/context/decisions.md`:

- «Documentación de la API - página interactiva en `/docs`, como la de FastAPI, detrás del login: OpenAPI 3.1 generado con `zod-openapi` desde los esquemas Zod y mostrado con Scalar.»
- «Base y API de lectura de Fitness - `/docs`, `/api/openapi.json`, los 7 endpoints de `/api/v1/fitness/*` y un test que falla si una ruta no está documentada ni en la lista de pendientes.»
- [50] Documentación de la API con `zod-openapi` y Scalar en `/docs`, por fases: «Ok, hazlo. Colócalo como una nueva feature.» (2026-12-22).

## In scope

- `GET /api/openapi.json`: the OpenAPI 3.1 document.
- `GET /docs`: the Scalar page that reads it, with "try it" on the same origin.
- Response schemas for the 7 v1 endpoints: `summary`, `sessions`, `bodyweight`,
  `volume`, `progression`, `routine`, `progression-status`.
- Coverage test over every `src/app/api/**/route.ts`, with a pending list.

## Out of scope

- Documenting the rest of the API (50b).
- Changing any existing endpoint's behavior, or validating responses at runtime.
- Replacing `docs/fitness-api.md` or `docs/mobile-api.md`. They stay; their
  conventions and explanations are not moved.
- Generating Kotlin clients.
- Opening `/docs` or `/api/openapi.json` to `API_READ_TOKEN` or to the public.
- A link to `/docs` in the app's navigation.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review of
the whole feature. Checkpoint commits are disabled. `/complete` creates the
feature commit.

## Build steps

- [x] **1. Response schemas.** Create `src/lib/openapi/fitness-v1.ts` with a Zod
      schema per v1 response, shared pieces (deload state, muscle map, error)
      defined once, and Spanish descriptions taken from `docs/fitness-api.md`.
      The test checks, at type level, that each schema and its loader's return
      type are mutually assignable, and at runtime that the JSON examples of
      `docs/fitness-api.md` parse.
      **Done when** `npm test` passes, `npx tsc --noEmit` passes, and removing or
      renaming a field in one schema makes `npx tsc --noEmit` fail.
- [x] **2. OpenAPI document.** Install `zod-openapi`. Create
      `src/lib/openapi/document.ts`, which builds the document from the step 1
      schemas and the existing query schemas in `src/lib/validation/fitness.ts`,
      and `src/app/api/openapi.json/route.ts`, which returns it.
      **Done when** a test shows `openapi` starts with `3.1`, the 7 paths exist
      with `GET` only, `exercise` is a required parameter of
      `/api/v1/fitness/progression`, and `limit` there is an integer from 1 to
      200. `GET /api/openapi.json` returns 401 without a session and 200 JSON
      with one.
- [x] **3. Coverage test.** `src/lib/openapi/coverage.test.ts` lists every
      exported HTTP method of every `src/app/api/**/route.ts` and compares it
      with the document plus `PENDING` in `src/lib/openapi/pending.ts`.
      **Done when** the test passes now and fails, naming the method and path,
      in each case: a route neither documented nor pending, a pending entry that
      is already documented, and a documented or pending entry with no route.
- [x] **4. `/docs` page.** `src/app/docs/route.ts` returns a small HTML page that
      loads Scalar's standalone build and points it to `/api/openapi.json`.
      **Done when**, in the browser, `/docs` without a session goes to
      `/login?next=%2Fdocs` and returns after login; with a session it lists the
      7 endpoints, and "try it" on `GET /api/v1/fitness/summary` answers 200
      with the session cookie and no token pasted. `npm run lint`, `npm test`
      and `npm run build` pass.
- [x] **5. Docs.** Mention `/docs` in `docs/fitness-api.md`, and in `AGENTS.md`
      add that a new or changed endpoint is documented in `src/lib/openapi/`.
      **Done when** both files name `/docs` and `src/lib/openapi/`.

## Files / areas

- New: `src/lib/openapi/` (`fitness-v1.ts`, `document.ts`, `pending.ts` and
  tests), `src/app/api/openapi.json/route.ts`, `src/app/docs/route.ts`.
- Changed: `package.json`, `package-lock.json`, `docs/fitness-api.md`,
  `AGENTS.md`. `src/lib/validation/fitness.ts` only if a query schema needs
  OpenAPI metadata; its validation does not change.
- Read only: `src/lib/fitness/api-v1.ts`, `src/lib/auth/access.ts`,
  `src/proxy.ts`.

## Data / contracts

- No database or environment variable changes.
- **Auth.** Both new routes are protected by default; do not add them to
  `PUBLIC_PATHS`. Without a session, `/api/openapi.json` answers
  `401 { "error": "No autorizado", "code": "UNAUTHORIZED" }` and `/docs`
  redirects to login.
- **Security schemes** in the document: session cookie (`SESSION_COOKIE`) and
  HTTP Bearer. The v1 endpoints accept either; their Bearer may be a session
  token or `API_READ_TOKEN`. No real token appears in the document or the HTML.
- **Server** is `/`, so "try it" calls the origin that served the page.
- **Errors.** Every v1 endpoint documents 401 and 500. The four with parameters
  (`sessions`, `bodyweight`, `volume`, `progression`) add 400, and `progression`
  adds 404. The body is `{ error }`, plus `code` on 401.
- **Text.** Info title "API de Kairos"; summaries and descriptions in Spanish.
- `/api/openapi.json` documents itself or is a named exception in the coverage
  test, never a `PENDING` entry.
- `PENDING` holds `"METHOD /api/path/[param]"` strings. 50b empties it.

## Testing

- Vitest, next to source: schemas against the documented examples, document
  shape, and route coverage.
- Import loaders in tests as types only, so no test needs a database.
- `/docs` has no Browser tests command: check it by hand or with screenshots.

## Notes for the AI

- Read the route handler guide in `node_modules/next/dist/docs/` first, and the
  installed `zod-openapi` README; do not rely on memory for its API.
- Scalar is loaded with a script tag, not an npm package. The page shares the
  origin and session of the app, so pin the exact version on jsDelivr
  (`@scalar/api-reference@1.89.0/dist/browser/standalone.js`, checked to exist on
  2026-12-22) and set `integrity` (SHA-384 of that file) and
  `crossorigin="anonymous"`.
- In Scalar's configuration, turn off telemetry and any request proxy, so test
  requests go straight to this app. Confirm the option names in its docs, and
  confirm in the network tab that no request carries API data to another host.
- `.refine()` rules (valid date, `from` before `to`) do not reach JSON Schema:
  state them in the descriptions and set the `date` format.
- Without internet `/docs` does not load Scalar. That is accepted.

## Open questions

- For 50b, not blocking here: "try it" on writing endpoints would change real
  data in production. Decide then whether `/docs` allows it there. 50a only
  documents `GET`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":7362,"specSha256":"be3d18a7dcb374e99166ff38b70fa3283499296ce459d66be24b8d93912687a7","branch":"refs/heads/feature/documentaci-n-de-la-api-base-y-lectura-de-fitness","head":"e2abff6d8ac093314de44c18b5e550af9c351d02","baseRef":"refs/heads/master","baseCommit":"e2abff6d8ac093314de44c18b5e550af9c351d02","sourceTree":"79f9178e6cc92bf67678edf5a8ddfd02fa3488dd","landing":"local-merge","absentOptional":[]} -->
