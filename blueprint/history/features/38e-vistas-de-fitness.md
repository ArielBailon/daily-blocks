# Feature: Vistas de Fitness

**From build-plan:** feature 38e
**Build attempt:** 1
**Branch:** feature/vistas-de-fitness
**Status:** verified

## Goal

Fifth slice of the Esencial redesign (option A), the read side of Fitness. The
section tabs become a four-tab underline segmented control (Resumen, Rutina,
Historial, Progreso), and Resumen, Historial, session detail and Progreso drop
their cards for hairline sections with 44 px rows. The active workout and the
Rutina day list are 38g.

## Design reference

- `DESIGN.md`: Layout ("Fitness views add a four-tab underline segmented
  control (Resumen, Rutina, Historial, Progreso)"), Elevation (flat, 1 px
  lines), Shapes (pills only for session badges), Typography (Label 700 13 px
  muted; Meta 13–14 px tabular), Buttons (primary 48 px accent; secondary 44 px
  1 px line border), Inputs (48 px, `--bg` fill, 1 px line).
- The section pattern from 38d: `src/components/layout/sections.ts`
  (`SECTION`, `SECTION_LABEL`, `ROW_LIST`, `ROW`).

## In scope

- **Segmented control** (`src/components/fitness/FitnessTabs.tsx`): labels
  Resumen (`/fitness`), Rutina (`/fitness/workout`), Historial
  (`/fitness/history`), Progreso (`/fitness/progress`). Four equal columns,
  `min-h-11`, 14 px 600, underline 2 px `accent` on the active tab with
  `text-foreground`, inactive `text-muted-foreground`, 1 px `border-muted`
  under the whole control. Keeps `aria-current="page"` and the green "Sesión en
  curso" dot on Rutina. Routes unchanged.
- **Page titles** follow the labels: "Resumen", "Rutina", "Historial",
  "Progreso" (the Rutina page's empty-state header too; its body is 38g).
- **Resumen** (`src/app/fitness/page.tsx`):
  - Stats: the three stat cards become one section "Esta semana" with rows
    Racha (días) · Esta semana · Sesiones (value right, 600, tabular).
  - `WeightCard`: section label "Peso", current weight stays the screen's big
    number (tabular), goal and progress bar kept; form fields per DESIGN Inputs,
    "Registrar" primary (48 px), goal editor buttons per DESIGN Buttons; the
    entries list becomes hairline rows. All logic and messages unchanged.
  - `QuickStart`: section label kept; the "continuar sesión" link stays the
    primary button; each routine day becomes a 44 px+ row (label + optional
    "Hoy" + subtitle, chevron) separated by hairlines instead of tiles; the
    walk day row keeps its muted look. Behavior unchanged.
  - `DeloadCard`: no card or yellow border; a section labeled "Descarga" whose
    first line carries the state; buttons per DESIGN Buttons (the destructive
    confirm keeps `bg-status-red`). Logic unchanged.
  - "Mejores marcas (1RM estimado)" and "Cardio semanal": sections with rows;
    the gold rank number stays.
- **Historial** (`HistoryList`): each session is a list item separated by
  hairlines (no card): name 15 px 600, date and "N min · N series" meta 13 px
  muted, "Ver detalle" link (44 px target), exercise pills kept (DESIGN allows
  pills for session badges), the `<details>` breakdown and the delete
  confirmation kept with buttons per DESIGN Buttons. "Cargar más" secondary
  button 44 px. Empty and error states unchanged.
- **Session detail** (`src/app/fitness/history/[id]/page.tsx`): summary
  (duration, sets, reps) becomes rows; Caminata, PRs, Volumen, Descanso and
  Próxima sesión become sections with hairline rows; status chips stay pills.
  Copy, data and empty texts unchanged.
- **Progreso** (`src/app/fitness/progress/page.tsx`): the weekly sets section
  loses its card (label + week nav 44 px buttons + `VolumeChart`); exercise
  tiles become hairline rows (name, session count, best set with the gold
  trophy, `Sparkline`). Charts themselves unchanged.

## Out of scope

- 38g: `/fitness/workout` body (routine day list, `StartDayButton`),
  `ActiveWorkout`, `ExerciseCard`, `TodayState`, `Checklist`, `RestTimerBar`,
  `AddExerciseSheet`, `SubstituteSheet`.
- Recoloring `status-green/yellow/red`, `pr-gold`, `VolumeChart`, `Sparkline`.
- Any data, API, route or logic change.
- Login and Ajustes (38f).

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet. `checkpointCommits` is disabled; `/complete` creates the feature commit.

## Build steps

1. [x] **Segmented control and titles.** Restyle `FitnessTabs.tsx` with the new
   labels and rename the four page titles.
   Done when: every Fitness route shows Resumen · Rutina · Historial ·
   Progreso as four equal tabs at 390 px with the active one underlined, the
   running-session dot still appears on Rutina, and `npm run lint` passes.
2. [x] **Resumen.** Restyle `src/app/fitness/page.tsx`, `WeightCard.tsx`,
   `QuickStart.tsx`, `DeloadCard.tsx` to sections and rows.
   Done when: `/fitness` has no cards; registering a weight, editing the goal,
   starting/continuing a session and the deload actions still work with the
   same messages.
3. [x] **Historial and detail.** Restyle `HistoryList.tsx` and the session
   detail page.
   Done when: `/fitness/history` lists sessions separated by hairlines with
   working "Ver detalle", breakdown, delete confirmation and "Cargar más";
   `/fitness/history/<id>` shows its sections as rows; empty texts unchanged.
4. [x] **Progreso.** Restyle `src/app/fitness/progress/page.tsx`.
   Done when: `/fitness/progress` has no cards, week navigation buttons are
   44 px and still move between weeks, exercise rows show name, count, best set
   and sparkline; `npm test` and `npm run lint` pass.

## Files / areas

- `src/components/fitness/FitnessTabs.tsx`
- `src/app/fitness/page.tsx`, `workout/page.tsx` (title only),
  `history/page.tsx`, `history/[id]/page.tsx`, `progress/page.tsx`
- `src/components/fitness/WeightCard.tsx`, `QuickStart.tsx`, `DeloadCard.tsx`,
  `HistoryList.tsx`
- Reused: `src/components/layout/sections.ts`, `ScreenHeader`

## Data / contracts

- No schema, API, route or persisted-data change; every fetch, handler and
  message stays as is.
- User text (session and exercise names) keeps rendering through React.

## Testing

- No new logic, so no new unit tests; existing suite must stay green.
- Gates: `npm test`, `npm run lint`, `npm run build`. No browser harness;
  layout and interactions are checked by hand or with `/check` at 390 px and
  desktop widths.
- Baseline: `npm test` 54 files / 600 tests, lint, typecheck and build passed
  at the end of 38d today (2026-12-05); not rerun for this spec.

## Notes for the AI

- Next.js here differs from training data; check `node_modules/next/dist/docs/`
  before using an unfamiliar API.
- Change markup and classes only; keep every handler, state hook, `role`,
  `aria-*` and error message.
- Reuse `sections.ts`; add a constant there only if two or more Fitness files
  need the same new class string.
- Keep every touch target at least 44 px.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6862,"specSha256":"6151c211148bd736d9e87437a65d38cfe6d646b5787d25612ffc45ea0e447d41","branch":"refs/heads/feature/vistas-de-fitness","head":"536b313858dfd32882ad6b4fa78db0c0df1d9fb1","baseRef":"refs/heads/master","baseCommit":"536b313858dfd32882ad6b4fa78db0c0df1d9fb1","sourceTree":"f65d585f13c581fa461b71535d624ac225c216e6","absentOptional":[]} -->
