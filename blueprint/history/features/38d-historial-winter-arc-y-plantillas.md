# Feature: Historial, Winter Arc y Plantillas

**From build-plan:** feature 38d
**Build attempt:** 1
**Branch:** feature/historial-winter-arc-y-plantillas
**Status:** verified

## Goal

Fourth slice of the Esencial redesign (option A). Historial, Winter Arc and
Plantillas follow the same rules as Hoy: hairlines instead of cards, 44 px
rows, tabular numbers. Winter Arc day states become intensities of the user's
accent instead of fixed green / yellow / red.

## Design reference

- `DESIGN.md`: Elevation (flat, depth is 1 px lines), Layout (44 px rows),
  Typography (Label 700 13 px `--mu` for section labels; Meta 13–14 px
  tabular), Block row (time 13 px bold on the hour, tag 11 px, done = muted with
  line-through, check box filled with `--ck`), Inputs (48 px min height, `--bg`
  fill, 1 px `--ln` border), world A: "arc states are accent intensities
  (100 / 50 / 15 %)", Colors: `--ok` / `--wa` / `--bad` = Winter Arc
  cumplido / parcial / no.
- 38c's Hoy row (`src/components/hoy/BlockRow.tsx`) is the visual model for the
  time / activity / tag / check columns.
- Token mapping as in 38a–38c (`--mu` → `muted-foreground`, `--ln` → `muted`,
  `--ac` → `accent`, `--acf` → `accent-foreground`).

## In scope

- **Arc tokens (38a derivation).** `deriveTokens` in
  `src/lib/appearance/palette.ts` adds three derived tokens, following the
  Three-Inputs Rule (never hand-set):
  - `--arc-partial` = `mix(bg, accent, 0.5)`;
  - `--arc-partial-foreground` = black or white, whichever contrasts more with
    `--arc-partial`;
  - `--arc-missed` = `mix(bg, accent, 0.15)`.
  `globals.css` gets Grafito fallbacks for them and `@theme` color entries
  (`arc-partial`, `arc-partial-foreground`, `arc-missed`). Unit-tested.
- **Arc day states** (`src/components/winter-arc/status.ts`): green (cumplido) =
  `bg-accent text-accent-foreground`; yellow (parcial) =
  `bg-arc-partial text-arc-partial-foreground`; red (no cumplido) =
  `bg-arc-missed text-foreground`; gray (pendiente) = 1 px `border-muted`,
  `text-muted-foreground` (unchanged). Labels change to match, because the
  colors are no longer green/yellow/red: `cumplido`, `parcial`, `no cumplido`,
  `pendiente` (aria-labels in the grid and "Estado:" in the day detail).
  `DayStatus` values and every API payload stay `green|yellow|red|gray`.
- **Arc grid**: cells keep size, numbers and links. Today = day number
  underlined (2 px) plus ", hoy" in the aria-label (no accent ring, which would
  vanish on an accent cell); selected = `ring-2 ring-foreground ring-offset-2
  ring-offset-background`. A one-line legend under the grid: four 12 px swatches
  with "Cumplido · Parcial · No cumplido · Pendiente", 13 px muted.
- **Winter Arc sections** (streaks, `WeekPace`, `RulePercentages`, `DayDetail`):
  no card (`rounded-xl border bg-surface p-4` goes away). Each section is a
  13 px 700 muted label followed by a list of 44 px rows separated by 1 px
  `border-muted` lines (top and bottom line on the list), label left and
  tabular value right. Streaks: one row each ("Racha actual", "Mejor racha")
  with the number right-aligned, 600. Same content and copy otherwise.
- **Historial rows** (read-only list in `src/app/historial/page.tsx`): same
  columns as Hoy — time 50 px (13 px tabular, 600 on the hour, else muted) ·
  activity (15 px; wraps instead of truncating, since this is the only place to
  read it; `min-h-11`) · tag (11 px 700 accent, nothing when empty) · a 44 px
  column with a 22 px box: done = filled `accent` with an `accent-foreground`
  glyph, else a 2 px `muted-foreground` border; `aria-hidden` box plus a
  visually hidden "hecho" / "pendiente". Done activity stays
  `text-muted-foreground line-through`. Hairline list, no card, no on-the-hour
  background. "Este día no tiene bloques." keeps its place without a card.
- **`FocusCard`** (Historial): same section pattern as Winter Arc (label + 44 px
  hairline rows); "Sin sesiones de foco." unchanged.
- **`HistoryDatePicker`**: input per DESIGN Inputs (`min-h-12`, `bg-background`,
  1 px `border-muted`, `rounded-md`, 16 px text), focus border accent kept.
- **Plantillas (`PresetEditor`)**: the preset row list becomes the same 44 px
  dense row as Hoy (time 50 px · activity input 15 px · tag select 11 px 700 in
  its own column), hairline list, no card, no on-the-hour background. Fields
  (Plantilla select, Nombre) follow DESIGN Inputs; "Guardar" is the primary
  button (`min-h-12`, accent fill, 700 15 px); the four secondary buttons are
  `min-h-11`, 1 px `border-muted`, 600 14 px. All behavior, validation, messages
  and API calls unchanged.

## Out of scope

- `PcTimePanel` (shared with Hoy) and its colors; `DistractionAlert`.
- Other uses of `status-green/yellow/red` (Fitness, Ajustes errors, Login,
  ActivityWatch categories) — 38e/38f or never.
- Winter Arc rules, streak math, data loading, the `?dia=` URL, the v1 API.
- Fitness (38e), Login and Ajustes (38f).

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet. `checkpointCommits` is disabled; `/complete` creates the feature commit.

## Build steps

1. [x] **Arc tokens.** Extend `ThemeTokens` / `deriveTokens` and add cases to
   `src/lib/appearance/palette.test.ts`: the three new keys exist for every
   preset; `--arc-partial` and `--arc-missed` equal the expected `mix` values;
   `--arc-partial-foreground` is `#000000` or `#ffffff` and contrasts at least
   as well as the other choice. Add fallbacks and `@theme` entries to
   `src/app/globals.css`.
   Done when: `npm test` passes and `rootCss` output contains the new tokens.
2. [x] **Winter Arc.** Update `status.ts`, `ArcGrid.tsx` (today/selected marks,
   legend), `WeekPace.tsx`, `RulePercentages.tsx`, `DayDetail.tsx` and the
   streak section in `src/app/winter-arc/page.tsx` to the section/row pattern.
   Done when: `/winter-arc` shows no cards; cumplido/parcial/no cumplido/
   pendiente cells are accent 100 % / 50 % / 15 % / outline with readable
   numbers on the Grafito and Papel presets; today and the selected day are
   distinguishable; screen readers hear the new state names.
3. [x] **Historial.** Restyle the read-only rows, `FocusCard` and
   `HistoryDatePicker`.
   Done when: `/historial?fecha=<a past day with blocks>` shows hairline 44 px
   rows with time, wrapping activity, tag and the done box; an empty day and
   "no plan" still show their messages; `FocusCard` has no card.
4. [x] **Plantillas.** Restyle `PresetEditor` rows, fields and buttons.
   Done when: `/plantillas` shows the dense hairline rows; editing a row,
   renaming, saving, creating, duplicating, making default and deleting still
   work with the same messages; `npm test` and `npm run lint` pass.

## Files / areas

- `src/lib/appearance/palette.ts`, `palette.test.ts`, `src/app/globals.css`
- `src/components/winter-arc/status.ts`, `ArcGrid.tsx`, `WeekPace.tsx`,
  `RulePercentages.tsx`, `DayDetail.tsx`, `src/app/winter-arc/page.tsx`
- `src/app/historial/page.tsx`, `src/components/historial/FocusCard.tsx`,
  `HistoryDatePicker.tsx`
- `src/components/plantillas/PresetEditor.tsx`

## Data / contracts

- No schema, API or persisted-data change. `AppearanceSettings` still stores
  only background, foreground and accent; the new tokens are derived at render
  time, like the 38a ones, from already-validated hex values.
- `DayStatus` and every API payload keep `green|yellow|red|gray`; only UI
  labels change.
- User text (activity, preset names) keeps rendering through React (escaped).

## Testing

- Unit: new `deriveTokens` cases in `src/lib/appearance/palette.test.ts`
  (`npm test`).
- Gates: `npm test`, `npm run lint`, `npm run build`. No browser harness;
  colors, legend, rows and buttons are checked by hand or with `/check` at
  390 px and desktop widths, on a dark (Grafito) and a light (Papel) preset.
- Baseline: `npm test` 54 files / 597 tests, lint, typecheck and build passed
  at the end of 38c today (2026-12-05); not rerun for this spec.

## Notes for the AI

- Next.js here differs from training data; check `node_modules/next/dist/docs/`
  before using an unfamiliar API.
- Reuse `mix` and `contrastRatio` from `palette.ts`; do not add a color library.
- Keep `status-green/yellow/red` tokens in `globals.css`: other screens still
  use them.
- The Historial box is decorative; the state must also be in text for screen
  readers (`sr-only`).
- Keep all `PresetEditor` handlers and state untouched; change markup and
  classes only.
- Keep every touch target at least 44 px.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":8565,"specSha256":"a2e4ec3aff8f8b8e6c6a8ae2b539bf4275b1c8d754aa1ee438376ce23735c37a","branch":"refs/heads/feature/historial-winter-arc-y-plantillas","head":"a7d6b7a4aaec17f869175efba09c6776987318b2","baseRef":"refs/heads/master","baseCommit":"a7d6b7a4aaec17f869175efba09c6776987318b2","sourceTree":"132ab0364bbd58d04b5802a4a3073ff9cba3f090","absentOptional":[]} -->
