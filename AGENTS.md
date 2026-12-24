# AGENTS.md

Instructions for AI coding agents working in this project. This is the cross-tool
entry point. Codex, Google Antigravity, and OpenCode read `AGENTS.md`. Other
compatible tools do too. Claude Code reads `CLAUDE.md`, which imports this file,
so there is a single source of truth.

Claude Code, Codex, and every other AI tool must not add AI attribution to
commits or pull requests, including AI `Co-Authored-By` trailers or generated-by
signatures. Preserve genuine human attribution. See
[Commit and PR attribution](blueprint/context/ai-interaction.md#commit-and-pr-attribution)
for optional tool settings.

## What this is

Kairos (repo `kairos-web`) is a personal, single-user day planner. It splits
the day into 30-minute blocks with a free-text activity, an optional tag and a
completion checkbox, and keeps an immutable, browsable history of each day. On
top it adds workout tracking with a progression engine, Pomodoro focus
sessions, notifications, usage time from ActivityWatch and Biblioteca, a
personal library with three lists: Libros, Entertainment and Resources. One
password protects everything. The same backend serves this Next.js web app and
the native Android app (`kairos-android`), whose contract is `docs/mobile-api.md`.

This project is built with the **AI Blueprint**, a workflow layer, not an
app skeleton. To start a new project, scaffold the app first in an empty folder
(create-next-app, Vite, etc.), then overlay these files on top. Never run a
framework scaffolder inside a directory that already holds the blueprint files
(`AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `blueprint/`); it fails
because the directory isn't empty.

The workflow is defined by the local skills and context files below.

## Proportional engineering

Build for established requirements, not hypothetical scale, threats, or future
flexibility. Reuse existing code, the standard library, native platform features,
and installed dependencies before adding machinery.

- Unknown scale or extensibility defaults to the smaller reversible design. Do
  not infer enterprise, multi-tenant, hostile-user, or compliance requirements.
- Derive trust and data-integrity boundaries from actual reachability: untrusted
  input, auth/session/ownership, shared persisted data, destructive operations,
  payments, secrets, and sensitive data.
- Ask only when an unknown materially changes behavior, architecture, persisted
  data, interoperability, a real security boundary, or cost. Otherwise choose the
  simplest repository-native implementation.
- Add an abstraction, dependency, service, configuration surface, compatibility
  layer, or security mechanism only for a current requirement.
- Simplicity never removes real trust-boundary validation, data-loss prevention,
  accessibility, explicit security requirements, configured tests, or project rules.
- Stack-specific template standards apply only when the project uses that stack.

## Read these when relevant

- `blueprint/config.json` - deterministic project workflow settings
- `blueprint/workflow.md` - workflow reference for configuration, skills, dashboard activity, and checks
- `blueprint/context/project-overview.md` - the project's source of truth
- `blueprint/context/coding-standards.md` - read before changing code
- `blueprint/context/ai-interaction.md` - read when running the Blueprint workflow
- `blueprint/context/current-feature.md` - the one feature or fix being built in this checkout
- `blueprint/context/decisions.md` - the user's recorded answers to product questions

Reuse relevant context already loaded in the session. Claude Code imports only
this file; its Blueprint skills load the other files on demand.

## Workflow

Build one feature or fix at a time, behind review gates. The feature
loop is `/feature` -> `/implement` -> `/check` -> `/audit current` ->
`/complete`; approve the Feature spec before Implement. Each command is a local
skill at `.agents/skills/<skill>/SKILL.md` or `.claude/skills/<skill>/SKILL.md`
that carries its own instructions. Claude Code and Google Antigravity use slash
commands such as `/feature`, Codex uses `$feature`, and other tools can follow
the matching `SKILL.md` when asked.

Skills: `adopt`, `audit`, `blueprint-doctor`, `blueprint-status`, `brief`,
`check`, `ci`, `complete`, `debug`, `discovery`, `explore`, `feature`, `fix`,
`implement`, `onboard`, `overview`, `prototype`, and `tests`, plus the
explicit-only `autopilot` and `continuous`.

- Feature and fix specs copy exact wording from the requirements source the
  project plan names. When the user answers a product question during
  `/feature`, `/implement`, or `/fix`, record it in
  `blueprint/context/decisions.md` so later features read it.
- Keep one active work item per checkout. Parallel work needs its own clone or
  Git worktree and branch; never replace another worker's active spec.
- `blueprint/config.json` can make review or verification stricter and tune
  local workflow settings. It never grants permission to commit, merge, push,
  deploy, publish, send, delete data, waive a failing check, or accept a finding.
- Never create or edit `blueprint/.state/run.json` directly. Tracked skills
  record dashboard activity through the managed helper.

## API docs

`/docs` shows the OpenAPI document built in `src/lib/openapi/`. A new or changed
endpoint is documented there in the same commit; `src/lib/openapi/pending.ts`
lists the ones not documented yet, and `npm test` fails for any other route.
Endpoints used by Android also stay in `docs/mobile-api.md`.

## Commands

- Dev server: `npm run dev` (http://localhost:3000)
- Build: `npm run build`
- Production server: `npm run start`
- Lint: `npm run lint`
- Vercel build: `npm run vercel-build` (runs `prisma migrate deploy`, then `next build`; Vercel uses it automatically)
- Test: `npm test` (Vitest, single run; test files live next to source as `src/**/*.test.ts`)
- Test watch: `npm run test:watch`
- Password hash: `npm run auth:hash` (prints an `APP_PASSWORD_HASH` value for a password read from stdin)
- VAPID keys: `npm run push:vapid` (prints a `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` pair)

Browser testing is also opt-in. Run `/tests browser` or `$tests browser` to add
or normalize a browser harness and document its exact command as `Browser
tests`. Check and Continuous Mode can then reuse it without installing tooling
mid-feature.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Directrices de comportamiento

Sesgo hacia la cautela sobre la velocidad. En cambios triviales, usa criterio.

1. **Piensa antes de codificar** (`/feature`, `/fix`): declara tus suposiciones
   en la spec. Si hay varias interpretaciones, preséntalas; no elijas en silencio.
   Si algo no está claro, detente y pregunta. Si existe un enfoque más simple, dilo.
2. **Simplicidad primero** (`/implement`): el mínimo código que cumpla la spec.
   Nada de features, abstracciones o configurabilidad no pedidas, ni manejo de
   errores para escenarios imposibles.
3. **Cambios quirúrgicos** (`/implement`): toca solo lo que la feature actual
   requiere. No "mejores" código, comentarios o formato adyacentes; respeta el
   estilo existente. Elimina solo lo que TUS cambios dejaron sin uso; el código
   muerto preexistente se menciona, no se borra. Cada línea cambiada debe
   trazarse a la spec.
4. **Guiado por objetivos** (`/feature`, `/check`): cada spec incluye criterios
   de aceptación verificables (tests que fallan antes y pasan después). Itera
   hasta que `/check` los pruebe.
