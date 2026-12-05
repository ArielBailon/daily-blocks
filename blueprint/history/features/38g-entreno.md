# Feature: Entreno

**From build-plan:** feature 38g
**Build attempt:** 1
**Branch:** feature/entreno
**Status:** verified

## Goal

Sixth slice of the Esencial redesign (option A), the training side of Fitness:
the Rutina day list and the active workout. Cards become hairline sections, the
set table gets 44 px fields and an accent check, and the rest timer becomes the
one floating layer DESIGN.md allows, docked above the tab bar. Built before
38f by the user's choice.

## Design reference

- `DESIGN.md`: Layout ("Active-workout view docks a rest timer 12 px from the
  edges, 92 px above the bottom" — i.e. 12 px above the 80 px tab bar),
  Elevation ("The single shadow is the floating rest timer
  (`0 10px 28px rgba(0,0,0,0.28)`), which inverts to `--fg` fill on `--bg`
  text"), Inputs ("Set-table kg/reps fields are 44 px tall, centered, `--ckr`
  radius" = 4 px in A), Block row and check (done = `--ck` fill + `--ckf`
  glyph, i.e. accent / accent-foreground), Buttons (primary 48 px, 56 px for
  "Empezar"; secondary 44 px), Typography (Title 19 px for in-screen headings).
- Shared classes from 38d/38e in `src/components/layout/sections.ts`
  (`SECTION`, `SECTION_LABEL`, `ROW_LIST`, `ROW`, `PRIMARY_BUTTON`,
  `SECONDARY_BUTTON`, `FIELD`).

## In scope

- **Rutina day list** (`src/app/fitness/workout/page.tsx`, no active session):
  the `<details>` cards become a hairline list; each summary is a 44 px+ row
  (label 15 px 600, "Hoy" in accent, subtitle 13 px muted, ▾ chevron); the
  open body lists exercises as hairline rows. `StartDayButton` is the primary
  "Empezar" button at 56 px. Open-by-default for today unchanged.
- **Active workout header** (`ActiveWorkout.tsx`): stays sticky; title 19 px
  600, date and meta lines 13 px muted tabular; elapsed time right-aligned
  tabular; badges (Descarga, Retorno) stay pills; autosave/error line unchanged.
- **Active workout sections** (`TodayState`, `Checklist`, post-session walk,
  finish block): no cards; `SECTION` + `SECTION_LABEL` with hairline rows.
  Checklist and walk "done" boxes become 22 px boxes: accent fill +
  accent-foreground glyph when done, 2 px `muted-foreground` border otherwise
  (replacing `status-green`). Fields use `FIELD`; buttons use
  `PRIMARY_BUTTON` / `SECONDARY_BUTTON`; the destructive confirm keeps
  `bg-status-red`. The elbow-pain scale buttons stay 44 px with `rounded-md`.
  The "Añadir ejercicio" dashed tile becomes a `SECONDARY_BUTTON`.
- **Exercise blocks** (`ExerciseCard.tsx`): each exercise is a section separated
  from the next by a hairline (no card); name 15 px 600; status chips stay
  pills. Set table: kg/reps inputs `h-11`, centered, `rounded` (4 px), 1 px
  `border-muted`, `bg-background`; header labels 11 px 700 muted; the set check
  is a 44 × 44 target with a 22 px box — accent fill + accent-foreground ✓ when
  done (replacing `status-green`); a completed row gets `bg-accent/16`
  (replacing `bg-status-green/20`). The expanded stepper editor keeps its
  48 px steppers, using `rounded` corners. Notes, superset and action buttons
  use the shared button classes. All handlers and aria unchanged.
- **Rest timer** (`RestTimerBar.tsx`): a floating panel instead of a full-width
  bar — `fixed`, `left-3 right-3`, `bottom` = `calc(var(--nav-h) + 12px)`,
  `max-w-3xl` centered, `rounded-md`, `bg-foreground text-background`, shadow
  `0 10px 28px rgba(0,0,0,0.28)`, z above the tab bar. Inside: "Descanso" label
  and the time (tabular, large), −30 s / +30 s buttons with a 1 px
  `border-background/30` border, "Saltar" in accent. The sync-error and
  "Sin notificaciones" lines stay, in `text-background` (error bold) so they
  read on the inverted fill. `ActiveWorkout` keeps its bottom padding while the
  timer runs, adjusted so the last set row clears the panel.
- **Sheets** (`AddExerciseSheet`, `SubstituteSheet`): keep the bottom-sheet
  dialog shape (it is a modal layer); search field uses `FIELD`, close button
  `SECONDARY_BUTTON`, option rows become 44 px hairline rows.

## Out of scope

- Any change to workout logic, autosave, rest-timer timing, notifications,
  APIs or data. Rest notifications in the background are feature 39.
- `FitnessTabs` dot, `pr-gold`, `STATUS_CHIP` colors, charts.
- Login and Ajustes (38f).

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet. `checkpointCommits` is disabled; `/complete` creates the feature commit.

## Build steps

1. [x] **Rutina.** Restyle the routine day list and `StartDayButton`.
   Done when: `/fitness/workout` without an active session shows a hairline
   list of days, today open, and "Empezar" still starts the session.
2. [x] **Active workout frame.** Restyle the header, `TodayState`,
   `Checklist`, the walk section, the finish block and "Añadir ejercicio".
   Done when: during a session no card remains around those blocks; checklist
   and walk boxes use the accent check; walk fields, elbow scale, finish and
   cancel still work with the same messages.
3. [x] **Exercise blocks and set table.** Restyle `ExerciseCard.tsx`.
   Done when: at 390 px each set row has 44 px kg/reps fields and a 44 px
   check; marking a set fills the box with the accent and tints the row;
   picking a set still opens the steppers; notes, substitute, add/remove set
   and remove exercise still work.
4. [x] **Floating rest timer.** Restyle `RestTimerBar.tsx` and the
   `ActiveWorkout` bottom padding.
   Done when: after completing a set the timer floats 12 px above the tab bar
   and 12 px from the sides, inverted colors with the shadow; −30 s, +30 s and
   Saltar work; the tab bar stays tappable; the last set row can scroll above
   the panel.
5. [x] **Sheets.** Restyle `AddExerciseSheet` and `SubstituteSheet`.
   Done when: both sheets open, search/choose works, rows are 44 px with
   hairlines; `npm test` and `npm run lint` pass.

## Files / areas

- `src/app/fitness/workout/page.tsx`, `src/components/fitness/StartDayButton.tsx`
- `src/components/fitness/ActiveWorkout.tsx`, `TodayState.tsx`,
  `Checklist.tsx`, `ExerciseCard.tsx`, `RestTimerBar.tsx`,
  `AddExerciseSheet.tsx`, `SubstituteSheet.tsx`
- Reused: `src/components/layout/sections.ts`, `--nav-h` in
  `src/app/globals.css`

## Data / contracts

- No schema, API, route or persisted-data change. Every fetch, autosave call,
  handler, `role`, `aria-*` and message stays as it is.
- User text (exercise names, notes) keeps rendering through React.

## Testing

- No new logic; the existing suite (including `rest-timer`, `rest`, `draft`
  tests) must stay green.
- Gates: `npm test`, `npm run lint`, `npm run build`. No browser harness; the
  set table, check states, floating timer and sheets are checked by hand or with
  `/check` at 390 px during a real session.
- Baseline: `npm test` 54 files / 600 tests, lint, typecheck and build passed
  at the end of 38e today (2026-12-05); not rerun for this spec.

## Notes for the AI

- Next.js here differs from training data; check `node_modules/next/dist/docs/`
  before using an unfamiliar API.
- Change markup and classes only. `ActiveWorkout.tsx` and `ExerciseCard.tsx`
  hold autosave and timer state: do not move or rename hooks, refs or handlers.
- The set check is a `role="checkbox"` button; keep it, draw the 22 px box
  inside the 44 px button.
- Keep `RestTimerBar`'s `role="timer"` and its aria-label.
- Keep every touch target at least 44 px (steppers stay 48 px).


<!-- blueprint:completion {"schemaVersion":1,"specBytes":7469,"specSha256":"0bd6e0f318f11a885f0094741dc692f79ab8fbfadbd099f1e307eac338c9949c","branch":"refs/heads/feature/entreno","head":"0f180b462e22f8266a87c1b753be97337c249948","baseRef":"refs/heads/master","baseCommit":"0f180b462e22f8266a87c1b753be97337c249948","sourceTree":"3afe64ea13e3a3f39b8806aac22e0feb9eb11edf","absentOptional":[]} -->
