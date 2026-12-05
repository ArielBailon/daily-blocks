# Feature: Login y Ajustes

**From build-plan:** feature 38f
**Build attempt:** 1
**Branch:** feature/login-y-ajustes
**Status:** verified

## Goal

Last slice of the Esencial redesign (option A): a minimal sign-in screen and
Ajustes as plain sections of hairline rows instead of four cards. Completing it
closes feature 38.

## Design reference

- `DESIGN.md`: Inputs (48 px min height, `--bg` fill, 1 px line border, 16 px
  text), Buttons (primary 48 px, accent fill, 700 15 px; secondary 44 px, 1 px
  line border, 600 14 px), Elevation and Don'ts (no cards, flat surfaces split
  by 1 px lines), Navigation ("Hidden on Entrar" — already true in `NavBar`),
  Signature move A ("palette panel in Ajustes: three swatches with hex and live
  contrast ratio badge" — kept as is).
- Shared classes in `src/components/layout/sections.ts` (`SECTION`,
  `SECTION_LABEL`, `ROW_LIST`, `ROW`, `PRIMARY_BUTTON`, `SECONDARY_BUTTON`,
  `FIELD`), as used by 38d, 38e and 38g.

## In scope

- **Login** (`src/app/login/page.tsx`, `src/components/auth/LoginForm.tsx`):
  no card around the form. Logo + "Depth30" title stay; the form is a label
  (`SECTION_LABEL`), the password field (`FIELD`) and a full-width
  `PRIMARY_BUTTON` "Entrar". The error line stays `role="alert"` in
  `text-status-red`, linked by `aria-describedby`. The "autenticación no
  configurada" message loses its card and stays a `role="alert"` paragraph in
  `text-status-red`. Logo corners `rounded-md`.
- **Ajustes page** (`src/app/ajustes/page.tsx`): same header and width; the
  four blocks are stacked sections with more space between them (`gap-8`), no
  cards.
- **Each Ajustes block** (`AppearanceCard`, `NotificationsCard`,
  `BlockNotificationsCard`, `TrainingSettingsCard`): the `<section>` uses
  `SECTION` (no border, surface or padding); the `<h2>` heading uses
  `SECTION_LABEL`; the intro text stays 13–14 px muted. Content is a
  `ROW_LIST` of `ROW`-style lines where it is a list:
  - **Tu paleta:** the three color rows stay (swatch, label + hex, ratio
    badge) inside `ROW_LIST`; the badge keeps its AA / red border logic. The
    "Paletas rápidas" subheading becomes `SECTION_LABEL`; preset chips and
    "Restablecer" unchanged.
  - **Notificaciones:** text states unchanged; buttons become
    `PRIMARY_BUTTON` (Activar, Enviar prueba) and `SECONDARY_BUTTON`
    (programar prueba, Desactivar).
  - **Avisos de bloques:** the lead-time field is a row (label left, field
    right, `FIELD` at `w-24`); "Silenciar etiquetas" is a `SECTION_LABEL`
    legend over a `ROW_LIST` of 44 px rows, each a `<label>` with its native
    checkbox (`accent-accent`, kept native); the time-zone select uses `FIELD`.
  - **Entrenamiento:** each group legend is a `SECTION_LABEL`; each setting is
    a 44 px+ row with the label left and a right-aligned `FIELD` (`w-24`,
    `w-48` for plate sizes, tabular).
  - Field errors stay under their row as `role="alert"` `text-status-red`
    with the same ids; the save-status lines (`aria-live="polite"`) and
    `role="alert"` save errors stay as they are.

## Out of scope

- Any change to auth, session, cookies, `safeNext`, APIs, save/debounce logic,
  validation, push subscription or stored settings.
- New settings, new presets, the Más page, `NavBar`.
- Rest notifications in the background (feature 39).

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet. `checkpointCommits` is disabled; `/complete` creates the feature commit.

## Build steps

1. [x] **Login.** Restyle `login/page.tsx` and `LoginForm.tsx`.
   Done when: `/login` shows logo, title, labelled 48 px field and a
   full-width "Entrar" with no card and no tab bar; a wrong password still shows
   the error, keeps focus on the field and clears it on typing; a right one
   still redirects to `next`.
2. [x] **Ajustes frame, Tu paleta and Notificaciones.** Restyle
   `ajustes/page.tsx`, `AppearanceCard.tsx`, `NotificationsCard.tsx`.
   Done when: no card remains around those two blocks; color pickers, presets,
   Restablecer, the ratio badges and the autosave line work as before; the
   notification buttons keep their states.
3. [x] **Avisos de bloques and Entrenamiento.** Restyle
   `BlockNotificationsCard.tsx` and `TrainingSettingsCard.tsx`.
   Done when: settings read as hairline rows with right-aligned fields; an
   invalid value still marks the field red (`aria-invalid`) and shows its
   error under the row; muting a tag and changing the time zone still save;
   `npm test`, `npm run lint` and `npm run build` pass.

## Files / areas

- `src/app/login/page.tsx`, `src/components/auth/LoginForm.tsx`
- `src/app/ajustes/page.tsx`, `src/components/ajustes/AppearanceCard.tsx`,
  `NotificationsCard.tsx`, `BlockNotificationsCard.tsx`,
  `TrainingSettingsCard.tsx`
- Reused: `src/components/layout/sections.ts`

## Data / contracts

- No schema, API, route or persisted-data change. Every fetch, handler,
  debounce, `id`, `role`, `aria-*`, `autoComplete` and message stays as is.
- The login form still posts `{ password }` to `/api/auth/login` and navigates
  with `window.location.assign(next)`; `next` is still sanitised by `safeNext`
  on the server.
- Field-level invalid styling keeps the `aria-[invalid=true]:border-status-red`
  variant, appended to `FIELD`.

## Testing

- No new logic; the existing suite must stay green.
- Gates: `npm test`, `npm run lint`, `npm run build`. No browser harness; login
  states and the Ajustes rows are checked by hand or with `/check` at 390 px.
- Baseline: `npm test` 54 files / 600 tests, lint, typecheck and build passed
  during the 38g `/complete` today (2026-12-05); not rerun for this spec.

## Notes for the AI

- Next.js here differs from training data; check `node_modules/next/dist/docs/`
  before using an unfamiliar API.
- Change markup and classes only; do not touch hooks, timers or fetch code in
  the Ajustes cards.
- Keep every touch target at least 44 px. `FIELD` is `w-full`; override the
  width with `w-24` / `w-48` for the right-aligned settings fields.
- The mute-tag checkboxes stay native inputs inside their `<label>` (keyboard
  and screen-reader behavior for free); only the row around them changes.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6233,"specSha256":"4c0d33ca2f3d028bcf7f8c5bd5c6ced738324b4fc49ca29a80c5781b8a680ed9","branch":"refs/heads/feature/login-y-ajustes","head":"03e04ba130880e63f2d79ec8ff21a95e951dbab2","baseRef":"refs/heads/master","baseCommit":"03e04ba130880e63f2d79ec8ff21a95e951dbab2","sourceTree":"954b16d1e9923589deaca2b38caa4dfa498e850e","absentOptional":[]} -->
