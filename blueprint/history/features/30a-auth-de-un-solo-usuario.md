# Feature: Auth de un solo usuario

**From build-plan:** feature 30a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/auth-de-un-solo-usuario`

## Goal

Today every page and API route is public at the deployed URL. After this
feature nothing is reachable without a session: the single user logs in at
`/login` with one password and gets a signed cookie for ~30 days. The read API
also accepts `Authorization: Bearer <API_READ_TOKEN>` so the user's personal
fitness agent can keep reading without a browser session. This is the
prerequisite for push subscriptions (30b) and the scheduler (30c).

## In scope

- **Password:** a single password whose hash lives in `APP_PASSWORD_HASH`.
  Hashed with `scrypt` from `node:crypto` (no new dependency; see Open
  questions). A script prints the hash for a password read from stdin:
  `npm run auth:hash`.
- **Session:** `POST /api/auth/login` verifies the password and sets the cookie
  `db_session`: a stateless token `<payload>.<signature>` where the payload is
  base64url JSON `{ "v": 1, "iat": <unix s>, "exp": <unix s> }` and the
  signature is HMAC-SHA256 over the payload with `SESSION_SECRET`. Cookie flags
  `httpOnly`, `sameSite=lax`, `path=/`, `maxAge` 30 days, `secure` in
  production. `POST /api/auth/logout` clears it. Rotating `SESSION_SECRET`
  logs out every device.
- **Guard:** `src/proxy.ts` runs on every request except Next internals and
  protects all pages and route handlers. Public paths: `/login`,
  `/api/auth/login`, `/api/push/deliver` (30c verifies its QStash signature
  itself), `/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/icon/*`,
  `/apple-icon*`, `/favicon.ico`.
  - Without a valid session, a page request redirects to
    `/login?next=<path+query>`; an API request gets `401
    { "error": "No autorizado" }`.
  - `/login` with a valid session redirects to `/`.
- **Bearer for the read API:** `GET` on `/api/v1/fitness/*`, `/api/days` (the
  list only, not `/api/days/[date]/...`) and `/api/arc/stats` is also allowed
  with `Authorization: Bearer <API_READ_TOKEN>`. Any other method or path
  ignores the bearer. When `API_READ_TOKEN` is unset, bearer access is off.
- **Comparisons in constant time:** password hash, HMAC signature and bearer
  token, all through `crypto.timingSafeEqual` (bearer and signature compared
  as fixed-length digests, so length never short-circuits).
- **Rate limiting:** 5 failed logins within 15 minutes from the same client key
  lock that key for 15 minutes. State lives in a new `LoginThrottle` table
  (serverless instances share nothing in memory). The key is the first entry
  of `x-forwarded-for` (set by Vercel), falling back to `"unknown"`. A
  successful login clears the key. While locked, the password is not checked.
- **Fail closed:** if `APP_PASSWORD_HASH` or `SESSION_SECRET` is missing or
  malformed (secret shorter than 32 chars), every protected request is denied
  and `/login` shows "La autenticación no está configurada" instead of the
  form. Nothing is ever logged with the password, hash, token or secret.
- **`/login` page:** password field with a visible label, "Entrar" button,
  pending state while submitting, and these error states announced with
  `role="alert"`: wrong password ("Contraseña incorrecta"), locked
  ("Demasiados intentos. Intenta de nuevo en N min."), not configured,
  unexpected ("No se pudo iniciar sesión"). The field keeps focus after an
  error and the message clears when typing. On success it goes to `next` when
  `next` is a same-origin path (starts with `/`, not `//` or `/\`), else `/`.
- **NavBar:** hidden on `/login`; a "Salir" action that calls logout and goes
  to `/login`.
- **Auth.js later:** every caller goes through `src/lib/auth/session.ts`
  (`readSession`, `createSessionCookie`, `clearSessionCookie`), so swapping the
  session mechanism later touches one module, not the routes.
- **Docs and env:** `.env.example` documents `APP_PASSWORD_HASH`,
  `SESSION_SECRET` and `API_READ_TOKEN`; `docs/fitness-api.md` replaces
  "Sin autenticación" with the Bearer contract; AGENTS.md Commands lists
  `npm run auth:hash`.

## Out of scope

- Auth.js, a GitHub provider or `ALLOWED_EMAIL` (36g).
- `/api/push/deliver` itself and its QStash signature check (30c);
  `PushSubscription`, `/ajustes` (30b).
- A `setup` script that generates every secret (36a). Here: only the hash
  script; `SESSION_SECRET` and `API_READ_TOKEN` are generated with a one-liner
  documented in `.env.example`.
- Multiple users, roles, password change UI, server-side session revocation.
- CORS on the read API (still none: the agent calls it server-to-server).

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Pure auth logic with tests** - `src/lib/auth/password.ts`
   (`hashPassword`, `verifyPassword`, format parsing), `session.ts` token
   helpers (`signSession`, `verifySession` with `now` injected), `throttle.ts`
   (pure decision: given the stored row and `now`, allowed or locked with
   minutes left, and the next row after a failure or success), `access.ts`
   (classify method + pathname as `public`, `readApi` or `protected`; parse a
   Bearer header; validate `next`). `scripts/hash-password.ts` plus the
   `auth:hash` package script.
   **Done when:** `npm test` passes with tests for a correct and a wrong
   password, a malformed hash, an expired, tampered and wrong-secret token,
   the 5th failure locking, unlock after 15 min, success clearing, every
   public path, `/api/days` vs `/api/days/2026-11-30/blocks`, non-GET on the
   read API, and `next` values `/fitness?x=1` (kept), `//evil.com`,
   `/\evil.com` and `https://evil.com` (rejected); `npm run auth:hash` prints
   a hash that `verifyPassword` accepts.
2. [x] **Throttle table and login/logout routes** - `LoginThrottle` model and
   an additive migration; `src/lib/auth/login.ts` orchestrates throttle +
   verify + cookie; `POST /api/auth/login` (zod body `{ password }`, max 200
   chars) and `POST /api/auth/logout`. Responses: `200 { ok: true }`,
   `401 { error, code: "INVALID" }`, `429 { error, code: "LOCKED",
   retryAfterMin }` with `Retry-After`, `503 { error, code: "NOT_CONFIGURED" }`,
   `400` for an invalid body.
   **Done when:** `npx prisma migrate dev --create-only` produces only the
   `CREATE TABLE "LoginThrottle"` SQL, which is shown before it is applied
   (`DATABASE_URL` is the remote database); lint, typecheck and tests pass.
3. [x] **Proxy, `/login` page and NavBar** - `src/proxy.ts` with a matcher that
   skips `_next/static`, `_next/image` and `favicon.ico`, delegating the
   decision to `access.ts` and `readSession`; `src/app/login/page.tsx` with a
   client `LoginForm`; NavBar hides on `/login` and gains "Salir".
   **Done when:** `npm run build` passes, and against `npm run dev` with the
   env vars set (the user starts it): `/` without a cookie redirects to
   `/login?next=%2F`; a wrong password shows the error; 5 wrong passwords show
   the lock message; the right password lands on `next`;
   `/api/v1/fitness/summary` is 401 without credentials and 200 with the
   Bearer; a `POST` to a write route with only the Bearer is 401;
   `/manifest.webmanifest`, `/sw.js` and `/icon/192` load without a session;
   "Salir" returns to `/login`.
4. [x] **Docs and env** - `.env.example`, `docs/fitness-api.md`, AGENTS.md
   Commands.
   **Done when:** the three files describe the variables, how to generate
   them, and the Bearer contract; final lint, typecheck, tests and build pass.

## Verification (2026-11-30)

- `npm run lint`, `npx tsc --noEmit`, `npm test` (32 files, 295 tests) and
  `npm run build` (registers `ƒ Proxy`) pass.
- Migration `20261130171838_login_throttle` applied with `prisma migrate
  deploy`; `prisma migrate status` reports the schema up to date.
- curl against `npm run dev` (port 3001; 3000 was another app): `/` and
  `/fitness?x=1` redirect to `/login?next=...`; read API 401 without
  credentials or with a wrong Bearer, 200 with the Bearer on
  `/api/v1/fitness/summary`, `/api/days`, `/api/arc/stats`; Bearer gives 401
  on `/api/days/[date]/blocks`, `POST .../generate` and `/api/fitness/sessions`;
  forged session cookie 401; PWA assets 200 without a session; wrong password
  `401 INVALID`; empty body `400`.
- Browser (user): wrong password shows the error, the right one lands on Hoy,
  "Salir" returns to `/login` without the NavBar. The 5-failure lock message
  was not exercised live; the lock logic is covered by `throttle.test.ts`.

## Files / areas

- New: `src/lib/auth/{password,session,throttle,access,login}.ts` with tests,
  `src/proxy.ts`, `src/app/login/page.tsx`, `src/components/auth/LoginForm.tsx`,
  `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`,
  `scripts/hash-password.ts`, `prisma/migrations/<ts>_login_throttle/`.
- Changed: `prisma/schema.prisma`, `src/components/layout/NavBar.tsx`,
  `package.json` (script only), `.env.example`, `docs/fitness-api.md`,
  `AGENTS.md`.

## Data / contracts

- **`APP_PASSWORD_HASH`:** `scrypt:<N>:<r>:<p>:<salt b64url>:<hash b64url>`,
  N=16384, r=8, p=1, 16-byte random salt, 64-byte key. Colons, not `$`: Next
  expands `$VAR` inside `.env` values, which would corrupt a `$`-delimited
  hash.
- **`SESSION_SECRET`:** at least 32 characters, e.g.
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
  **`API_READ_TOKEN`:** same generator; optional.
- **`LoginThrottle`:** `key String @id`, `failures Int @default(0)`,
  `windowStart DateTime`, `lockedUntil DateTime?`. Upserted per attempt; no
  other table changes.
- **Cookie:** `db_session`, value `<b64url payload>.<b64url HMAC>`, payload
  `{ v: 1, iat, exp }`, `exp = iat + 30 days`. A token with another `v`, a
  past `exp`, or a bad signature is no session.
- **Unauthorized API shape:** `401 { "error": "No autorizado" }`, matching the
  existing `{ error }` convention in `src/lib/fitness/http.ts`.

## Testing

Vitest for every pure module in step 1 (`now` and secrets injected; no DB). The
routes and proxy are thin orchestration covered by build, typecheck and the
manual pass in step 3; no browser harness is configured.

## Notes for the AI

- Next 16: the file is `src/proxy.ts` and exports `proxy`; it runs on the
  Node.js runtime, so `node:crypto` works there (see
  `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`).
  `matcher` values must be literals.
- The proxy only verifies the HMAC and expiry: no database call per request.
  The DB is touched only by the login route (throttle).
- Keep the read-API path list in `access.ts` only; the proxy must not
  duplicate it.
- `ActivityWatchProvider` calls `localhost:5600` from the browser and is not
  affected.
- **Deployment risk:** the app fails closed. Before pushing this to Vercel, set
  `APP_PASSWORD_HASH` and `SESSION_SECRET` (and `API_READ_TOKEN` if the agent
  will be used) in the Vercel project, or the deployed app will only show
  "La autenticación no está configurada".

## Open questions

- **Hash algorithm (not blocking):** the master plan says "bcrypt/argon2".
  This spec uses `scrypt` from `node:crypto`, a memory-hard KDF in the same
  class, to avoid a native or extra dependency. If you specifically want
  bcrypt or argon2, say so before `/implement` and step 1 adds that package
  instead; nothing else changes.
- **Lockout values (not blocking):** 5 failures within 15 min lock for 15 min,
  as code constants in `throttle.ts`. The plan only says "5 attempts, then a
  temporary lock"; tell me if you want other values.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":11722,"specSha256":"5a215d613f9778d3bbd824c23ae785dc84237ebb3f255f1114e861baa932c8a9","branch":"refs/heads/feature/auth-de-un-solo-usuario","head":"eb1c2aed575bc0ce31770e08287539b2776a116f","baseRef":"refs/heads/master","baseCommit":"eb1c2aed575bc0ce31770e08287539b2776a116f","sourceTree":"29822e7cbdf904c6a2497a1454eb9b0bbae2332a","absentOptional":[]} -->
