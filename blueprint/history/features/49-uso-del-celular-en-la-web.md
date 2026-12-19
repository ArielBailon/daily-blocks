# Feature: Uso del celular en la web

**From build-plan:** feature 49
**Build attempt:** 1
**Branch:** feature/uso-del-celular-en-la-web
**Status:** verified

## Goal

The usage panel in Hoy and Historial gets two tabs, "PC" and "Celular", like the
Android app. Celular shows the phone's day as the server has it, also while
ActivityWatch is off.

## Requirements

From `blueprint/build-plan.md` and `blueprint/context/decisions.md`:

- «el panel de Hoy e Historial pasa a tener pestañas "PC" y "Celular". Celular muestra total, desbloqueos, "actualizado hace N min", categorías y apps desde `GET /api/usage/days/[date]` (hoy y los 7 días anteriores), se actualiza cada minuto y funciona aunque ActivityWatch esté apagado.»
- «que en la pc pueda ver el uso de mi celular, en mi celular ya coexisten los dos»
- [46a, 46b] **Rango.** Hoy y los 7 días anteriores.
- [46a] **Por dispositivo.** El celular y la PC se guardan y se muestran por separado, sin una suma combinada.

## In scope

- Tabs in the panel, and the Celular view with its loading, empty, out of range
  and error states.
- Category names, colors and layout shared by both tabs.
- A color per phone app, from the rules at `GET /api/usage/rules`.

## Out of scope

- API, database and Android changes.
- Showing the panel on narrow screens: it stays desktop only.
- Showing the server's PC totals when ActivityWatch is off.
- Adding both devices together, or detail inside a phone app (the phone does not
  send it).
- Remembering the chosen tab between visits.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review.
Checkpoint commits are disabled. `/complete` creates the final commit.

## Build steps

- [x] 1. **Pure helpers.** In `src/lib/usage/phone.ts`: `updatedLabel(ageMs)`,
      `unlocksLabel(count)`, `isUsageDay(dateKey, todayKey)` and
      `categorizeName(name, rules)`.
      Done when tests prove: under a minute is `Actualizado ahora`, then
      `Actualizado hace 5 min`, `Actualizado hace 2 h`, `Actualizado hace 1 día`
      and `Actualizado hace 2 días`; a negative age reads as now;
      `1 desbloqueo` and `47 desbloqueos`; today and today − 7 are usage days,
      today − 8 and tomorrow are not; the deepest rule wins and, on a tie, the
      later one; a rule that does not compile is skipped; no match is
      `Uncategorized`.
- [x] 2. **Shared pieces.** Move the category colors, names, bar, category list
      and app rows out of `PcTimePanel.tsx` so both tabs use them. No visible
      change.
      Done when the PC view looks the same as today and the checks pass.
- [x] 3. **Tabs and Celular view.** The panel is titled "Tiempo de uso", with
      the total of the chosen tab, and opens on PC. Build the states below.
      Done when, in the user's Chrome: the tabs work with mouse and arrow keys;
      Celular shows total, unlocks, age, categories and apps of today; Historial
      shows a day inside the range and the notice for an older one; Celular
      still works with ActivityWatch unavailable; the console has no errors.

## Files / areas

- `src/lib/usage/phone.ts` (new, with tests)
- `src/components/activitywatch/PcTimePanel.tsx`
- `src/components/usage/` (new): the panel with its tabs, the Celular view and
  the shared pieces
- `src/app/page.tsx`, `src/app/historial/page.tsx`: render the new panel
- `docs/activitywatch.md`: one line about the Celular tab

## Data / contracts

Reads only, with the session cookie. Types come from `UsageDayDto` and
`UsageRulesDto` as type-only imports.

**Celular states:**

| State | Text |
|---|---|
| Loading | `Cargando…` |
| Error, nothing loaded yet | `No se pudo leer el uso de este día.` and a `Reintentar` button |
| `phone` is null | `Sin datos del celular este día.` |
| No apps | `Sin uso registrado este día.` and the age |
| Older than 7 days | `El uso del celular solo se ve de hoy y los 7 días anteriores.` (no request) |
| Data | total, `47 desbloqueos` (left out when null), age, categories, top apps and "Otras (N)" |

**PC states:** as today, plus `Cargando…` while it waits, since the panel is
now always visible. A future day shows no panel, as today.

**Refresh:** Celular reads when its tab opens. Today is read again every 60 s
while the page is visible, and on coming back to it. A past day is read once. A
failed refresh keeps the data on screen, and its age keeps growing.

**Age:** `serverNow − measuredAt`, plus the time elapsed in the browser since the
answer. It never compares the PC's clock with the server's.

**App color:** the day stores categories in total, not per app, so the web
classifies each app's name with the same rules and order as Android. Android
also looks at the package name, which is not stored: an app it matched only that
way shows as "Sin categoría" here, while the category totals stay right. If the
rules cannot be read, apps show without color and the rest works.

## Testing

- Vitest for step 1. The repo has no component tests; steps 2 and 3 are checked
  with the build and in the user's Chrome.
- `npm test`, `npm run lint` and `npm run build`.

## Notes for the AI

- Tabs follow the ARIA tab pattern: `tablist`, `tab`, `tabpanel`,
  `aria-selected`, and arrow keys with one tab stop. Theme tokens only.
- "Today" comes from the server through the pages, not from the browser.
- Keep the polling shape of `useDaySummary`, so a slow answer for another day
  never shows.
- The panel is hidden on narrow screens with CSS: do not request the phone's day
  there. Reading only when the Celular tab opens covers it.
- The repo is public: no real usage data in tests or docs.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":5656,"specSha256":"d081365af0e2ac75a1c7acb640808556e82d8613dafedd7740b342da4246098b","branch":"refs/heads/feature/uso-del-celular-en-la-web","head":"a943e74a6d548d2f95daecb4cdfca88358509513","baseRef":"refs/heads/master","baseCommit":"a943e74a6d548d2f95daecb4cdfca88358509513","sourceTree":"a3b0bb22007e634c8dc4aebf8f5f4297f74f7aca","landing":"local-merge","absentOptional":[]} -->
