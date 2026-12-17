# Feature: Subida desde la PC

**From build-plan:** feature 46b
**Build attempt:** 1
**Branch:** feature/subida-desde-la-pc
**Status:** verified

## Goal

A Node script on the PC reads ActivityWatch every 3 minutes and uploads the
day's usage totals to Kairos with `USAGE_PC_TOKEN`, through the 46a API:

- It uploads today and yesterday (Guayaquil), and the category rules.
- It skips any of them whose content has not changed since its last successful
  upload.
- It never asks ActivityWatch for window titles and never sends titles or URLs.

A Windows scheduled task runs it every 3 minutes while the user is logged in,
without a console window. `docs/activitywatch.md` documents the setup.

## Requirements

Copied word for word from the user's feature 46 prompt (the contract source for
this spec) and from `blueprint/context/decisions.md`.

### Decisiones ya tomadas (aplican a la 46b)

- **Rango.** Hoy y los 7 días anteriores.
- **Fecha.** El que mide manda la fecha del día que midió (`YYYY-MM-DD` en
  America/Guayaquil). El servidor la acepta solo si está entre hoy − 7 y hoy,
  con su propio reloj (`resolveToday`/`toDateKey`). Fuera de eso responde 400.
- **Reemplazo completo.** Cada subida trae el día completo y reemplaza lo
  guardado de ese dispositivo y ese día, sin sumar.
- **`measuredAt`.** Cada subida trae el instante en que se midió. Si lo
  guardado ya es más nuevo, la subida no lo pisa: responde 200 con
  `stored: false`.
- **Cambios.** Los clientes suben solo si el día cambió desde la última
  subida, con una huella local. El servidor no necesita detectarlo.
- **Token de la PC.** Es la variable de entorno nueva `USAGE_PC_TOKEN`, al
  estilo de `API_READ_TOKEN`: mínimo 32 caracteres; si no existe, el token
  queda apagado. Solo abre dos rutas:
  - `PUT /api/usage/days/<fecha>/pc`
  - `PUT /api/usage/rules`

### 46b. Subida desde la PC

**`scripts/usage-upload.ts`**, con `npm run usage:upload` (tsx, como los
otros scripts). Reutiliza `src/lib/activitywatch` (`connect`, `dayRange`,
`summarizePeriod`, `categorizeRules`). Corre en Node en la PC, así que no
hay CORS.

#### Cada corrida

1. Lee `KAIROS_URL` y `USAGE_PC_TOKEN` del entorno o de `.env.local`, que no
   está en git. Nunca imprime el token.
2. Se conecta a ActivityWatch. Si está apagado, escribe una línea y sale con
   código 0.
3. Consulta hoy y ayer (Guayaquil) con una consulta que no pide títulos:
   - Hoy, `buildQuery` devuelve también `titles`. Agrega una variante que
     devuelva solo `apps` y `cats`, con su prueba.
   - El tiempo activo es el mismo de la web: ventana ∩ no-AFK, categorizado,
     escalado por `summarizePeriod`.
4. Para cada día arma el cuerpo:
   - `totalSeconds` = `activeSeconds`.
   - `apps` con `name` = el `app` de ActivityWatch (el ejecutable).
   - `categories` con el `path` completo.
   - Segundos redondeados a enteros.
   - `unlocks` es `null`.
   - `measuredAt` = ahora.
5. Calcula una huella del cuerpo sin `measuredAt`. Si es igual a la última
   subida con éxito de ese día, no sube.
6. Sube las reglas (`categorizeRules` de `settings.classes`) solo si su
   huella cambió.
7. Guarda las huellas solo después de un 200, en un archivo de estado fuera
   del repo, por ejemplo `%LOCALAPPDATA%\Kairos\usage-upload.json`.
8. Si el servidor no responde, sale con código distinto de 0 y reintenta en
   la próxima corrida.

#### Tarea de Windows

- Corre cada 3 minutos mientras tengo la sesión iniciada, sin que aparezca
  una ventana de consola.
- Elige y prueba en esta PC una forma, por ejemplo `conhost.exe --headless` o
  un lanzador `.vbs`.
- Documenta en `docs/activitywatch.md` el comando `schtasks` exacto para
  crearla, verla y borrarla, y dónde va `USAGE_PC_TOKEN`.
- Antes de crear la tarea en mi PC o de subir datos al servidor real,
  pregúntame.

#### Pruebas

- El cuerpo armado desde un resultado de ActivityWatch de ejemplo: redondeo,
  sin títulos, `unlocks: null`.
- La huella: el mismo día da la misma huella aunque cambie `measuredAt`.
- La decisión de subir o no.

### Reglas

- No hagas commit, merge ni push sin preguntarme. Sin atribución de IA en los
  commits.
- No toques datos reales sin preguntarme: la base, la tarea programada ni
  las subidas al servidor desplegado.

## In scope

- **Query without titles.** `src/lib/activitywatch/query.ts` gains
  `buildTotalsQuery(buckets, rules)`, the same query whose `RETURN` holds only
  `apps` and `cats`. `buildQuery` (the web's query) is unchanged.
- **Query builder choice.** `queryPeriods` in `client.ts` takes an optional
  query builder, defaulting to `buildQuery`, so the web keeps its behavior and
  the script passes `buildTotalsQuery`.
- **Pure upload logic** in `src/lib/usage/pc-upload.ts`, with tests:
  - The day body from a `PeriodSummary`.
  - The rules body from `CategorizeRule[]`.
  - The fingerprint: SHA-256 of the body without `measuredAt`.
  - The upload decision against the saved state.
  - The state shape and pruning.
- **The script** `scripts/usage-upload.ts` and the npm script
  `"usage:upload": "tsx scripts/usage-upload.ts"`:
  - It orchestrates ActivityWatch, the two days, the rules, the state file,
    one output line per item, and the exit codes.
  - `--dry-run` prints what it would upload and calls nothing on Kairos. It
    reads and writes no state.
- **Windows launcher** `scripts/usage-upload.cmd`:
  - It runs `npm run -s usage:upload` from the repo root and passes its
    arguments through.
  - It writes the last run's output to `%LOCALAPPDATA%\Kairos\usage-upload.log`,
    overwritten on each run.
  - The scheduled task starts it with `conhost.exe --headless`, so no window
    appears.
- **Docs.** `docs/activitywatch.md` gains a "Subida del uso a Kairos"
  section:
  - The `.env.local` values: `KAIROS_URL`, `USAGE_PC_TOKEN`.
  - The same `USAGE_PC_TOKEN` in Vercel.
  - `npm run usage:upload` and `--dry-run`.
  - The exact `schtasks` commands to create, view, run and delete the task.
  - Where the state and log files live.
  - The privacy note: no titles or URLs.

## Out of scope

- The 46a API (done) and any server change.
- Showing usage on the web, the phone app (25b/25c), summing devices, alerts,
  deleting old days.
- Uploading days other than today and yesterday, or backfilling the window.
- Reading the browser bucket (`aw-watcher-web`) or any title or URL.
- Changing `buildQuery`, `summarizePeriod` or the web's ActivityWatch panel.
- A `.vbs` launcher. VBScript is being retired from Windows, so
  `conhost.exe --headless` is the choice, as long as the step-4 test passes.

## Build loop

- `workflow.stepReview: "feature"`: implement and verify each step, then show
  one feature-level review packet with the full diff and the done-when
  evidence.
- `workflow.checkpointCommits: "disabled"`: no checkpoint offers. `/complete`
  creates the single feature commit, after asking.
- No commit, merge, push, scheduled-task change or upload to the deployed
  server without asking first.

## Build steps

- [x] **1. Query without titles.**
  - Add `buildTotalsQuery` in `query.ts` and the optional builder argument to
    `queryPeriods`.
  - Done when tests in `query.test.ts` show:
    - Its `RETURN` has `apps` and `cats` and contains neither `titles` nor
      `"title"`.
    - Its other lines equal `buildQuery`'s.
    - `buildQuery` is unchanged.
  - `npm test` passes.
- [x] **2. Upload logic.** `src/lib/usage/pc-upload.ts` and
  `pc-upload.test.ts`.
  - **Day body.** `{ measuredAt, totalSeconds, unlocks: null, apps,
    categories }`:
    - `totalSeconds` = `Math.round(activeSeconds)`.
    - `apps[].name` = the summary's `app`.
    - Each `seconds` is rounded with `Math.round`.
    - Apps are kept in the summary's order (longest first). An empty name is
      dropped and a name over 200 characters is cut to 200.
    - At most 500 apps and 500 categories (the longest).
    - A category whose path breaks the 46a limits (1-10 parts of 1-100
      characters) is dropped.
    - These cuts keep one odd ActivityWatch entry from failing the whole
      upload with a 400.
  - **Rules body.** `{ rules: [{ path, regex, ignoreCase }] }` from
    `CategorizeRule[]`, with `ignoreCase` = `ignore_case ?? false`. Sent as
    is: an invalid set is reported by the server's 400.
  - **Fingerprint.** SHA-256 (`node:crypto`) of `JSON.stringify` of the body
    without `measuredAt`.
  - **State.** `{ url, days: { [dateKey]: hash }, rules: hash | null }`:
    - Saved state for another `url` counts as empty, so pointing at another
      server uploads everything again.
    - Days other than today and yesterday are pruned when saving.
  - Done when tests show:
    - **From a sample ActivityWatch result** (run through `summarizePeriod`,
      including a `titles` key):
      - The seconds are rounded.
      - No title appears anywhere in the body.
      - `unlocks` is `null`.
      - The paths are complete.
      - The 200-character cut, the empty-name drop and the 500 limit apply.
    - **Fingerprint:**
      - It is the same for the same day when only `measuredAt` changes.
      - It changes when any second changes.
    - **Upload decision:** it uploads when there is no saved hash, when the
      hash differs, or when the `url` changed. It skips when the hash is
      equal.
    - **Pruning** keeps only today and yesterday.
- [x] **3. The script.**
  - `scripts/usage-upload.ts` and the npm script.
  - **Loading `.env.local`.** It uses `dotenv`, already a dependency, without
    overriding variables already set in the environment. This happens in a
    first import, so `NEXT_PUBLIC_AW_URL` is set before
    `src/lib/activitywatch/config.ts` reads it.
  - **Requests to Kairos:**
    - `PUT {KAIROS_URL}/api/usage/days/<date>/pc`, then
      `PUT {KAIROS_URL}/api/usage/rules`.
    - Headers: `Authorization: Bearer`, `content-type: application/json`,
      and no `X-Client`.
    - 15-second timeout.
  - **Exit codes:**
    - 0: everything uploaded or unchanged, or ActivityWatch is off.
    - 1: `KAIROS_URL` or `USAGE_PC_TOKEN` is missing, or any Kairos request
      failed (network, timeout, non-200). The failed items keep their old
      fingerprint, so the next run retries them. Items that got a 200 are
      saved.
  - **Output:** one line per item, for example
    `2026-12-16: subido (stored: true)`, `2026-12-15: sin cambios`,
    `reglas: sin cambios`, or `2026-12-16: error 401`. It never prints the
    token, the request body or an Authorization header.
  - **Check first.** The ActivityWatch client passes `cache: "no-store"` to
    `fetch`. Confirm Node 22 accepts it. If it does not, make the smallest
    change that keeps the browser behavior.
  - Done when, with no request to the deployed Kairos:
    - `npm run usage:upload -- --dry-run` with ActivityWatch running prints
      today's and yesterday's bodies (without titles) and the rules, and
      exits 0.
    - With `NEXT_PUBLIC_AW_URL=http://localhost:1` it prints one line and
      exits 0.
    - Without `KAIROS_URL` or `USAGE_PC_TOKEN` (not in dry-run) it prints
      which one is missing and exits 1.
    - `npm test`, `npm run lint` and `npx tsc --noEmit` pass.
- [x] **4. Hidden launcher.**
  - Add `scripts/usage-upload.cmd`.
  - Done when `conhost.exe --headless "<repo>\scripts\usage-upload.cmd"
    --dry-run`, run by hand:
    - finishes with exit 0
    - writes the dry-run output to `%LOCALAPPDATA%\Kairos\usage-upload.log`
    - opens no console window (the user confirms if needed)
  - No task is created in this step.
- [x] **5. Docs.**
  - The "Subida del uso a Kairos" section in `docs/activitywatch.md`, using
    these exact commands:
    - `schtasks /Create /TN "Kairos\Subida de uso" /SC MINUTE /MO 3 /TR
      "conhost.exe --headless \"<ruta>\scripts\usage-upload.cmd\"" /F`
    - `schtasks /Query /TN "Kairos\Subida de uso" /V /FO LIST`
    - `schtasks /Run /TN "Kairos\Subida de uso"`
    - `schtasks /Delete /TN "Kairos\Subida de uso" /F`
  - `.env.example` notes that `KAIROS_URL` and `USAGE_PC_TOKEN` for the
    script go in the PC's `.env.local`.
  - Done when every command and path in the docs matches the script and the
    launcher.
- [x] **6. Live run and task (only after a yes for each).** Skipped at the
  user's request (2026-12-16): nothing was uploaded to the deployed server and
  no scheduled task was created. Verified only by unit tests, dry-runs against
  the real ActivityWatch, runs against a localhost mock, and the hidden
  launcher in dry-run. No one confirmed by sight that no window opens.
  - **(a) Upload.** Ask before uploading to the deployed server. Then:
    - Run `npm run usage:upload` once and show the output: two days stored,
      rules stored.
    - Run it again and show `sin cambios` for each, or a new upload of today
      if ActivityWatch recorded more time.
  - **(b) Task.** Ask before creating the scheduled task. Then:
    - Create it with the documented command and run it once with
      `schtasks /Run`.
    - Show `schtasks /Query` and the log.
    - Confirm that no window appeared.
  - If the user declines either part, record what was not verified.
  - Prerequisites, done by the user: `USAGE_PC_TOKEN` is set in Vercel and
    redeployed (46a's routes are live), and `.env.local` has `KAIROS_URL` and
    the same token.

## Files / areas

- `src/lib/activitywatch/query.ts`, `query.test.ts`, `client.ts`.
- `src/lib/usage/pc-upload.ts`, `pc-upload.test.ts`: new.
- `scripts/usage-upload.ts`, `scripts/usage-upload.cmd`: new.
- `package.json`: the `usage:upload` script.
- `docs/activitywatch.md`, `.env.example`.
- Reused, not changed:
  - `src/lib/activitywatch/client.ts`: `connect` (`categorizeRules` inside)
  - `src/lib/activitywatch/day.ts`: `dayRange`
  - `src/lib/activitywatch/summary.ts`: `summarizePeriod`
  - `src/lib/activitywatch/period.ts`: `periodSeconds`
  - `src/lib/date.ts`: `resolveToday`, `toDateKey`

## Data / contracts

- **Days.**
  - `today` = `toDateKey(resolveToday().date)`, and `yesterday` is one
    calendar day before.
  - Each period is `dayRange(dateKey, now)`. Yesterday's is finished; today's
    is cut at `now`. `periodSeconds` of the period feeds `summarizePeriod`.
- **Bodies** follow `docs/mobile-api.md` "Tiempo de uso":
  - `measuredAt` = `new Date().toISOString()` of the run, the same instant for
    both days.
  - Field order is fixed by construction, so the fingerprint is stable.
- **State file.**
  - Path: `%LOCALAPPDATA%\Kairos\usage-upload.json`. When `LOCALAPPDATA` is
    unset, `~/.kairos/usage-upload.json`.
  - Written only after a 200, as JSON. The directory is created if it is
    missing.
  - An unreadable or corrupt file counts as empty, which only costs a
    re-upload.
- **Log.** `%LOCALAPPDATA%\Kairos\usage-upload.log`. The launcher overwrites
  it with the last run's output.
- **The token** is read only from the environment or `.env.local` (Git
  ignores `.env*`). It is never written to the state, the log or stdout.
- **ActivityWatch off.**
  - `connect()` or the query fails, so the script prints
    `ActivityWatch no responde; nada que subir` and exits 0.
  - Kairos is not called, so nothing is lost: the next run uploads the whole
    day.

## Testing

`npm test` (Vitest, `src/**/*.test.ts`) covers steps 1-2. The script itself
has no unit test: its logic lives in `pc-upload.ts`, and step 3 is checked
with the dry-run, ActivityWatch-off and missing-variable runs. Step 6 is the
only live evidence and needs a yes. The baseline is 65 files and 846 tests,
all passing.

## Notes for the AI

- `tsx` resolves the `@/` alias from `tsconfig.json`. If it fails for
  `src/lib/activitywatch/*`, use relative imports in the script only.
- Never print or log the token, an Authorization header or a request body
  outside `--dry-run`. `--dry-run` prints bodies but not the token.
- Do not run `schtasks /Create`, `/Run` or `/Delete`, or upload without
  `--dry-run`, before the step-6 yes.
- Keep `.cmd` paths relative to `%~dp0`: the repo path has a space and an
  accented letter.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":16077,"specSha256":"a1f86dcf6ec79d853ecf5bf5355fc642af4119ae5c7f8ae0ef6c087e05080fe6","branch":"refs/heads/feature/subida-desde-la-pc","head":"dfa1884b38076a7ee217efc72270faf732fc71c6","baseRef":"refs/heads/master","baseCommit":"dfa1884b38076a7ee217efc72270faf732fc71c6","sourceTree":"6b0bb923ab45cefd37fc39800bf9dee4f4da387c","landing":"local-merge","absentOptional":[]} -->
