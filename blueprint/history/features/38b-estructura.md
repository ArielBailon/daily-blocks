# Feature: Estructura

**From build-plan:** feature 38b
**Build attempt:** 1
**Branch:** feature/estructura
**Status:** verified

## Goal

Second slice of the Esencial redesign (option A). Replace the top link bar with
the shared mobile skeleton: a fixed bottom bar of five tabs (Hoy, Historial,
Winter Arc, Fitness, Más; Más groups Plantillas and Ajustes) and one shared
screen header (title plus a one-line status). Screen bodies are restyled later
(38c–38f); this slice only changes the frame around them.

## Design reference

- `DESIGN.md`: Layout (fixed bottom nav 80 px, 48 px tab targets, 22 px bottom
  safe area; header title + one-line progress subtitle, optional right action),
  Components → Navigation (24 px line icon over 11 px label, inactive `--mu`,
  active `--navac`, 1 px top border `--ln`, hidden on Entrar), Typography
  (Display A: system-ui 600, 26 px; Meta 13 px tabular).
- Token mapping in this repo (38a): `--mu` → `text-muted-foreground`, `--ln` →
  `border-muted`, `--navac` → `text-accent` (same active color the current
  NavBar and FitnessTabs use), `--nav` → `bg-background`.

## In scope

- New bottom tab bar replacing `NavBar` at every viewport width (one skeleton,
  as `DESIGN.md` states). Five tabs with inline SVG line icons and labels,
  `aria-current="page"` on the active one, hidden on `/login`.
- Active-tab rules as a pure, unit-tested function:
  `/` → Hoy; `/historial…` → Historial; `/winter-arc…` → Winter Arc;
  `/fitness…` → Fitness; `/mas`, `/plantillas…`, `/ajustes…` → Más; anything
  else → no active tab.
- New `/mas` page: header "Más" and a list of 44 px rows with hairlines:
  Plantillas →, Ajustes →, the ActivityWatch status (existing component, still
  desktop-only), and "Salir" (logout, moved from the old NavBar with the same
  behavior: POST `/api/auth/logout`, then `/login` even if the request fails).
- Shared `ScreenHeader` (title, optional status, optional right action). Title
  and status each stay on one line (truncate). Applied to Hoy, Historial,
  Winter Arc, Plantillas, Ajustes, Más, and the Fitness Dashboard, History,
  Progress, Workout (empty state) and session detail pages.
- Statuses from data the pages already load:
  - Hoy (today): `<fecha larga> · N de M hechos`, or `<fecha larga> · sin
    generar` with no blocks. Title "Hoy" (replaces logo + "Depth30").
  - Hoy (future `?fecha=`): title is the long date; status `Día futuro · M
    bloques` or `Día futuro · sin generar`.
  - Historial: the selected long date plus ` · N de M hechos` when a plan
    exists, or "Elige una fecha" with none selected. The duplicate `<h2>` date
    is removed.
  - Winter Arc: the existing "Día X de 90" / before / after text moves into the
    status.
  - Plantillas: `N plantilla(s)`.
  - Fitness session detail: the existing long date; its "← Historial" link
    stays above the header.
  - Ajustes, Más and the other Fitness pages: no status.
- Fitness section tabs: the four-tab control (`FitnessTabs`) stops being a
  second fixed bottom bar on mobile. The existing top underline control is
  shown at every width, labels unchanged (renaming belongs to 38e).
  `fitness/layout.tsx` drops its mobile bottom padding.
- Clearance for the new bar: one CSS variable for the bar height
  (`58px + max(22px, env(safe-area-inset-bottom))` = 80 px without an inset);
  the page flow ends with a spacer of that height plus 24 px (≈ 104 px, per
  `DESIGN.md`). The existing fixed bars — `FocusBar` (Hoy) and `RestTimerBar`
  (active workout) — sit on top of the tab bar (`bottom` = that variable) instead
  of covering it, with their own bottom padding reduced to 0.75 rem.

## Out of scope

- Restyling screen bodies: Hoy rows, collapsed done blocks, start-at-now (38c);
  Historial / Winter Arc / Plantillas lines (38d); Fitness views, segmented
  control labels Resumen/Rutina/Historial/Progreso, docked rest timer at 92 px
  (38e); Login and Ajustes sections (38f).
- The active workout's own sticky header in `ActiveWorkout.tsx` (38e).
- New tokens (`--nav`, `--navac` as separate variables) — mapped to existing
  ones above.
- PWA manifest shortcuts, offline page.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then present one review
packet for the whole feature. `checkpointCommits` is disabled: no commits per
step; `/complete` creates the feature commit.

## Build steps

1. [x] **Active-tab rule.** Add `src/lib/navigation.ts` exporting the tab list
   (`href`, label) and `activeTab(pathname)` returning the tab key or `null`,
   with `src/lib/navigation.test.ts` covering every rule above plus edge cases
   (`/fitness/history/12` → Fitness, `/plantillas?id=3`-style paths without the
   query, `/historialx` must not match Historial, `/login` → `null`).
   Done when: `npm test` passes with the new cases.
2. [x] **Bottom tab bar and Más.** Rewrite `src/components/layout/NavBar.tsx` as
   the fixed bottom bar (5-column grid, centered inner width ≤ `max-w-lg`,
   48 px targets, 24 px icons, 11 px semibold labels, `border-t border-muted`,
   `bg-background`, `aria-label="Principal"`, z-index below the focus / rest
   bars and dialogs) plus the in-flow spacer; return `null` on `/login`. Move it
   after `{children}` in `src/app/layout.tsx`. Add the height variable to
   `globals.css`. Create `src/app/mas/page.tsx` and a client
   `src/components/layout/LogoutButton.tsx`; remove `ActivityWatchStatus` and
   Salir from the bar.
   Done when: every page shows the bar at the bottom at 390 px and desktop
   widths, the right tab is highlighted on each route (including `/plantillas`,
   `/ajustes` → Más), the last content on a long page scrolls clear of the bar,
   `/login` shows no bar, and Salir on `/mas` logs out.
3. [x] **No overlapping bars.** Remove the mobile bottom `<nav>` from
   `FitnessTabs.tsx` and show the top control at all widths; drop the bottom
   padding in `src/app/fitness/layout.tsx`. Set `FocusBar` and `RestTimerBar`
   `bottom` to the bar-height variable.
   Done when: on mobile, Fitness pages show one bottom bar (the main one) and
   the section tabs on top; an active focus session's bar and an active rest
   timer both render above the tab bar with the tabs still tappable.
4. [x] **ScreenHeader.** Add `src/components/layout/ScreenHeader.tsx` (server
   component: `<header>` with `<h1>` title at 26 px / 600 / tight leading and an
   optional 13 px `text-muted-foreground tabular-nums` status `<p>`, both
   `truncate`; optional `action` slot right-aligned). Replace the `<h1>`s and
   ad-hoc headers on the pages listed in scope and compute the statuses there.
   Done when: each listed page shows the title and its status as specified, a
   long title or status truncates on one line at 390 px instead of wrapping,
   and `npm test` and `npm run lint` pass.

## Files / areas

- `src/lib/navigation.ts`, `src/lib/navigation.test.ts` (new)
- `src/components/layout/NavBar.tsx` (rewrite), `LogoutButton.tsx`,
  `ScreenHeader.tsx` (new)
- `src/app/layout.tsx`, `src/app/globals.css`
- `src/app/mas/page.tsx` (new; protected by default through `src/proxy.ts` /
  `classifyRequest`, no change needed there)
- `src/components/fitness/FitnessTabs.tsx`, `src/app/fitness/layout.tsx`
- `src/components/focus/FocusBar.tsx`, `src/components/fitness/RestTimerBar.tsx`
- Pages: `src/app/page.tsx`, `historial/page.tsx`, `winter-arc/page.tsx`,
  `plantillas/page.tsx`, `ajustes/page.tsx`, `fitness/page.tsx`,
  `fitness/workout/page.tsx`, `fitness/history/page.tsx`,
  `fitness/history/[id]/page.tsx`, `fitness/progress/page.tsx`
- Date text: reuse `formatDateLong` (`src/lib/fitness/format.ts`) or the
  `Intl.DateTimeFormat("es")` already in `historial/page.tsx`; do not add a new
  date library.

## Data / contracts

- No schema, API or persisted-data change. `/mas` is a new authenticated page
  with no data of its own.
- Header statuses render values computed on the server from data already
  loaded (block counts, dates, preset count, arc progress); no user free text is
  rendered there except the session name in Fitness detail, which React escapes.

## Testing

- Unit: `activeTab` in `src/lib/navigation.test.ts` (Vitest, `npm test`).
- Gates: `npm test`, `npm run lint`, `npm run build`. No Verify command or
  browser-test harness is configured; layout behavior (bar position, overlap,
  truncation) is checked manually or in `/check` at 390 px and desktop widths.
- Baseline at spec time: `npm test` 53 files / 578 tests passed; `npm run lint`
  clean. Build not run at spec time.

## Notes for the AI

- Next.js in this repo differs from training data: consult
  `node_modules/next/dist/docs/` before using a routing or layout API you are
  not sure about. Keep `usePathname` / `Link` as the current NavBar does.
- Keep icons inline SVG like `FitnessTabs` (`stroke="currentColor"`,
  `aria-hidden`); do not add an icon dependency. Fitness can reuse the dumbbell
  path from `FitnessTabs`; Más is three dots.
- Labels must stay visible text (not icon-only) so each tab has an accessible
  name; the active link gets `aria-current="page"`.
- Z-order: dialogs (`AddExerciseSheet`, `SubstituteSheet`) are `<dialog>`
  top-layer and `BreakScreen` covers the screen; the tab bar must stay below
  them and below `FocusBar` / `RestTimerBar` (z-40).
- The Hoy logo + "Depth30" heading goes away; the login page keeps its logo.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":9451,"specSha256":"fb78e645b32361e0cb88c8f962626b5abf85f2824b1ec87058f670e08b5d7a71","branch":"refs/heads/feature/estructura","head":"a27e46838495878b101ac7f80418e3015a08fa18","baseRef":"refs/heads/master","baseCommit":"a27e46838495878b101ac7f80418e3015a08fa18","sourceTree":"3b7daa1fa338be0ce956842284103e218e2c1321","absentOptional":[]} -->
