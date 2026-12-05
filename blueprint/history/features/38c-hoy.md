# Feature: Hoy

**From build-plan:** feature 38c
**Build attempt:** 1
**Branch:** feature/hoy
**Status:** verified

## Goal

Third slice of the Esencial redesign (option A). Hoy becomes a dense list of
44 px rows with time, activity, tag and the check on the right. Earlier blocks
fold into one "N bloques hechos · … · Mostrar" row, so the list opens at the
current block. The day-generation form moves behind a "Planificar" button in
the header.

## Design reference

- `DESIGN.md`: Layout (lists inset 12 px, rows `--rowh` 44 px, grid
  `50px | 1fr | tag | 44px check`), the Start-at-Now Rule, Block row and check
  (time 13 px tabular, bold on the hour; tag 11 px; 44 × 44 check holding a
  22 px box with 2 px border; pending `--mu` border; done `--ck` fill + `--ckf`
  glyph, name `--donec` with line-through; now = row tint `--nowbg`), Buttons
  → Secondary (44 px, 1 px line border).
- Canvas source `.playwright-mcp/d30/project/NuevaA.dc.html`, Hoy view: header
  "Hoy" + "… · N de M hechos" with a secondary "Planificar" button; fold row
  "N bloques hechos · 07:00 a 11:30" with an underlined "Mostrar".
- Token mapping (38a/38b): `--mu` → `muted-foreground`, `--ln` → `muted`,
  `--ck`/`--ac` → `accent`, `--ckf`/`--acf` → `accent-foreground`,
  `--nowbg` → `accent` at 16 %, `--donec` → `muted-foreground`.

## Decisions (answered by the user on 2026-12-05)

- **Fold by time** (Start-at-Now Rule), not by check state: on today's plan,
  every block before the one preceding "now" folds, whether checked or not.
- **"Planificar" button** in the header opens and closes the generation form.
- **Keep ▶ focus and inline editing** in every row.

## In scope

- Fold rule as a pure, tested function in `src/lib/blocks.ts`:
  `foldCount(blocks, minutes)` = index of the current block (from
  `findCurrentAndNext`), else of the next block, else `blocks.length` (day
  over), minus 1, floored at 0. Examples: now inside block 5 → 4 folded (blocks
  0–3; block 4, the one before now, stays visible); before the first block → 0;
  after the last → all but the last.
- Folding applies only to today. Future days (`?fecha=`) and empty plans never
  fold. The server computes the count once per request with
  `localMinutesOfDay()` (app time zone) and passes it down, so server and client
  render the same markup. The fold does not change while the page is open.
- Fold row: one 44 px row at the top of the list, 13 px, 600,
  `text-muted-foreground`: `N bloques hechos · HH:MM a HH:MM` (first and last
  folded start times; "1 bloque hecho · HH:MM" in the singular) and an
  underlined "Mostrar" in `text-foreground`. The whole row is a `<button>` with
  `aria-expanded`. Shown → the folded rows appear under it and the label becomes
  "Ocultar". Not rendered when nothing folds. Folded rows stay mounted (hidden),
  so their pending autosave and the focus marks keep working.
- "Now" tint: the row containing the current time gets `bg-accent/16`.
  Recomputed every minute on the client from `Date.now() + offsetMs` (the clock
  offset `FocusProvider` already tracks), starting from the server value so the
  first render matches. Today only.
- Dense block row (`BlockRow`): one 44 px line, inset list with 1 px
  `border-muted` hairlines, no card, no on-the-hour background:
  - time column 50 px, 13 px `tabular-nums`, `font-semibold` on the hour, else
    `text-muted-foreground`;
  - activity: the existing inline input (ellipsis via `text-overflow`), 15 px;
    done → `text-muted-foreground line-through`;
  - tag: the existing `<select>` moved to its own column after the activity,
    11 px bold, `text-accent` when set, muted "—" when empty;
  - ▶ focus button 44 × 44 (unchanged behavior and disabled rules);
  - check: 44 × 44 label around a 22 px custom box (`appearance-none`, 2 px
    border `muted-foreground`; checked → `accent` fill with an
    `accent-foreground` check glyph; disabled on future days at 40 % opacity).
    Keeps the native checkbox, its `aria-label`, and a focus-visible ring.
  - The existing error line stays under the row.
- Header: `ScreenHeader` keeps 38b's title and status and gains a secondary
  "Planificar" button (44 px, 1 px `border-muted`, 13 px 600) with
  `aria-expanded` / `aria-controls` that toggles the `GenerateDayForm` panel
  right under the header. The panel starts open when the day has no blocks and
  closed otherwise. The form itself is unchanged.
- Empty day (no blocks): the panel is open and the list area shows the existing
  "Todavía no generaste este día…" text without a card. "Se guarda
  automáticamente." stays under a non-empty list.

## Out of scope

- Historial's read-only rows, Winter Arc, Plantillas (38d); Fitness (38e); Login
  and Ajustes (38f).
- Changing `GenerateDayForm` fields, validation or API calls, the focus flow
  (`FocusBar`, `PresetPicker`, `BreakScreen`), `PcTimePanel` and
  `DistractionAlert` (they keep their current place and look).
- Per-tag colors (`--t1..--t3`); tags use the accent as today.
- Auto-scrolling; the fold is what puts the current block near the top.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet. `checkpointCommits` is disabled; `/complete` creates the feature commit.

## Build steps

1. [x] **Fold rule.** Add `foldCount` to `src/lib/blocks.ts` with cases in
   `src/lib/blocks.test.ts`: now inside a middle block, on a block boundary
   (e.g. exactly 09:30), in a gap between blocks, before the first block, after
   the last, the first block current (→ 0), the second current (→ 0), empty list
   (→ 0).
   Done when: `npm test` passes with the new cases.
2. [x] **Dense row.** Restyle `src/components/hoy/BlockRow.tsx` to the row
   above (time | activity | tag | ▶ | check) with the custom check, keeping all
   save, mark, focus and error logic untouched. Add an optional `isNow` prop for
   the tint. Replace the card wrapper in `src/app/page.tsx` with the inset
   hairline list.
   Done when: at 390 px each row is 44 px tall on one line; typing, tagging,
   checking and ▶ still work; a failed save still shows the error line.
3. [x] **Fold and now.** Add a client `src/components/hoy/BlockList.tsx` that
   receives the blocks, `foldCount`, `isToday` and the server's initial minutes;
   renders the fold row, the rows (folded ones hidden until "Mostrar"), and
   passes `isNow`; updates "now" every minute using `useFocus().offsetMs`.
   Compute `foldCount` and the initial minutes in `src/app/page.tsx`.
   Done when: today opens with earlier blocks folded behind the fold row and
   the block before now as the first block row; "Mostrar"/"Ocultar" toggles
   them with `aria-expanded`; the current row is tinted; a future day shows
   every block with no fold and no tint; `npm test` and `npm run lint` pass.
4. [x] **Planificar.** Add a client `src/components/hoy/PlanPanel.tsx` that
   renders `ScreenHeader` with the "Planificar" action and the collapsible
   `GenerateDayForm` panel; use it in `src/app/page.tsx` in place of the
   current header + form.
   Done when: an empty day shows the form open; a generated day shows it closed
   and "Planificar" opens and closes it with `aria-expanded` updating;
   generating and clearing still work.

## Files / areas

- `src/lib/blocks.ts`, `src/lib/blocks.test.ts`
- `src/components/hoy/BlockRow.tsx`, `BlockList.tsx` (new), `PlanPanel.tsx`
  (new), `GenerateDayForm.tsx` (only its outer spacing, if needed)
- `src/app/page.tsx`
- Reused: `findCurrentAndNext`, `isOnTheHour`, `localMinutesOfDay`
  (`src/lib/date.ts`), `useFocus().offsetMs`, `ScreenHeader`.

## Data / contracts

- No schema, API or persisted-data change. Block PATCH calls and their
  payloads stay exactly as they are.
- Activity text keeps rendering as an input value (React-escaped); the fold row
  shows only counts and times.

## Testing

- Unit: `foldCount` in `src/lib/blocks.test.ts` (`npm test`).
- Gates: `npm test`, `npm run lint`, `npm run build`. No browser harness is
  configured; row height, fold, tint and panel behavior are checked by hand or
  with `/check` at 390 px and desktop widths.
- Baseline: `npm test` 54 files / 591 tests and `npm run lint` passed at the
  end of 38b today (2026-12-05); not rerun for this spec.

## Notes for the AI

- Next.js here differs from training data; check `node_modules/next/dist/docs/`
  before using an unfamiliar API.
- Hidden folded rows: hide the `<li>` (class or `hidden` attribute) instead of
  unmounting, because `BlockRow` flushes pending saves on unmount and holds the
  focus marks.
- `BlockList` must use the server minutes for its first render (no
  `Date.now()` during render) to avoid a hydration mismatch.
- The custom check must stay a real `<input type="checkbox">` so keyboard and
  screen readers keep working; draw the box with `appearance-none` and a
  sibling or background SVG glyph.
- Keep every touch target at least 44 px.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":8979,"specSha256":"c6e7613674117179f5e5575f5854dfee88667d3e6572546c7e0705dd26712d95","branch":"refs/heads/feature/hoy","head":"38b1b5523821e20cd6d812e29111df4daac93ae2","baseRef":"refs/heads/master","baseCommit":"38b1b5523821e20cd6d812e29111df4daac93ae2","sourceTree":"e1c934bb443d50fd62a5ce475fd0f7e7b10c67f3","absentOptional":[]} -->
