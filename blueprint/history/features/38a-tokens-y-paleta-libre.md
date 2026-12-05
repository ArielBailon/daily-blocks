# Feature: Tokens y paleta libre

**From build-plan:** feature 38a
**Build attempt:** 1
**Branch:** feature/tokens-y-paleta-libre
**Status:** verified

## Goal

First slice of the Esencial redesign (option A). The user picks background,
text and accent freely. Every other app color is derived from those three, the
palette is stored in the database and applied by the server before first paint,
and the whole app switches to the system font. Ajustes gets the pickers, quick
palettes and a contrast meter that warns but never blocks.

## Design reference

- `DESIGN.md`, world A (Esencial): Three-Inputs rule, derivation formulas,
  presets.
- Canvas: https://claude.ai/artifact/JEi3uRYfxJ4qHPx1znC92A#page-nA, Ajustes view,
  section "Tu paleta".

## In scope

- New single-row `AppearanceSettings` model (additive migration).
- A pure palette module: hex validation, color mix, WCAG contrast ratio,
  token derivation, contrast labels and presets. Fully unit-tested.
- Server-side application: the root layout reads the row and renders a
  `<style>` that sets the `:root` tokens, so there is no flash. `themeColor`
  follows the chosen background.
- `GET`/`PUT /api/appearance`, session-only, validated with Zod.
- An `AppearanceCard` in `/ajustes`. Live preview on change, debounced
  autosave, revert plus a message on error.
- System font everywhere: remove Lora and the serif heading rule.
- A new `--muted-foreground` token (≥ 4.5:1). Mechanically replace the
  secondary-text opacity classes `text-foreground/50`, `/60`, `/70` and `/80`
  with `text-muted-foreground`, so secondary text stays legible on any palette.

## Out of scope

- Layout changes: no new nav, no removal of cards, no row sizes (38b–38f).
- Winter Arc states as accent intensities (38d). `--status-*` and `--pr-gold`
  keep their current fixed values.
- `text-foreground/30` and `/40` (decorative or disabled text). Left untouched.
- Per-device palettes, light/dark auto switching, importing or exporting
  palettes.

## Build loop

`workflow.stepReview: "feature"`: implement all steps, then one review packet.
`checkpointCommits: "disabled"`. `/complete` creates the single feature commit.

## Build steps

1. [x] **Palette logic.** Create `src/lib/appearance/palette.ts` with:
   - `HEX_RE` (`^#[0-9a-f]{6}$`, lowercase), `normalizeHex`, `mix(a, b, t)`,
     `contrastRatio(a, b)` (WCAG 2.x relative luminance) and
     `contrastLabel(ratio)`, which returns `AA` at ≥ 4.5, `solo grande` at
     ≥ 3, otherwise `falla`.
   - `PRESETS`: Grafito `#101012/#ededf0/#5b93ff`, Papel
     `#fbfbf9/#18181b/#2558c9`, Bosque `#0f1712/#e5efe8/#4ade80`, Ámbar
     `#14110c/#f3ece0/#f59e0b`, Rosa `#fff5f7/#2a1a20/#d6336c`.
     `DEFAULT_APPEARANCE` = Grafito.
   - `deriveTokens({ background, foreground, accent })`, which returns the
     values for the existing token names:

     | Token | Value |
     |---|---|
     | `--background` | bg |
     | `--surface` | `mix(bg, fg, 0.04)` |
     | `--foreground` | fg |
     | `--muted` (lines/borders) | `mix(bg, fg, 0.14)` |
     | `--muted-foreground` | start at `mix(fg, bg, 0.38)`; step k down by 0.04 until ≥ 4.5:1 against bg; when bg/fg themselves are below 4.5:1, fall back to fg |
     | `--accent` | ac |
     | `--accent-foreground` | `#000000` or `#ffffff`, whichever contrasts more with ac |

   - Tests in `palette.test.ts`:
     - known contrast ratios (black/white = 21, identical = 1);
     - mix endpoints;
     - label thresholds at 2.99, 3, 4.49 and 4.5;
     - `--muted-foreground` ≥ 4.5 for every preset;
     - fallback when fg≈bg;
     - accent-foreground choice on light and dark accents;
     - hex normalization (uppercase accepted and lowercased; `#fff`, `red`,
       `#12345g` and empty rejected).

   Done when: `npm test` passes with the new tests.

2. [x] **Model, data access and API.**
   - Add `model AppearanceSettings { id Int @id @default(1); background
     String; foreground String; accent String }` with
     `npx prisma migrate dev --name appearance_settings`.
   - Create `src/lib/appearance/settings.ts`:
     - `getAppearance()` returns the row or `DEFAULT_APPEARANCE`, and on any
       database error returns `DEFAULT_APPEARANCE`, so pages still render;
     - `updateAppearance()` upserts id 1.
   - Add a Zod schema `appearanceInput` in `src/lib/validation/appearance.ts`:
     - the three fields, all required, each matching the hex rule
       (case-insensitive and stored lowercase);
     - `.strict()`;
     - Spanish messages: "Color inválido: usa #rrggbb".
   - Add `src/app/api/appearance/route.ts`:
     - `GET` returns the values;
     - `PUT` returns 400 `{ error, field }` on invalid JSON or input, the
       saved values on success, and 500 `{ error }` on a database failure;
     - the proxy already protects it (not public, not read API).
   - Unit-test the schema: valid, uppercase normalized, missing field, extra
     field, bad hex.

   Done when: `npm test` passes, `prisma migrate status` is clean, and a `PUT`
   with valid data then `GET` round-trips (verified with the dev server and
   session).

3. [x] **Apply server-side, system font, secondary text.**
   - `layout.tsx`:
     - make it async and call `getAppearance()`;
     - render `<style>{":root{" + tokens + "}"}</style>` in `<head>`, built
       only from validated hex values and fixed token names, so there is no
       user text;
     - replace the static `viewport` with `generateViewport` that returns
       `themeColor` = background;
     - remove `Lora`/`--font-serif`.
   - `globals.css`:
     - keep the current values as the static fallback;
     - add `--muted-foreground` and `--color-muted-foreground`;
     - set `body` to `font-family: system-ui, -apple-system, "Segoe UI",
       Roboto, sans-serif`;
     - remove the serif heading rule;
     - set `color-scheme` to `light` or `dark` from bg luminance, emitted in
       the same `<style>`.
   - Replace `text-foreground/50|60|70|80` with `text-muted-foreground` across
     `src/**/*.tsx`. Mechanical: no other class changes.
   - Check that `npm run build` still prerenders, since `getAppearance()`
     falls back on database errors. If the build reports a dynamic-usage
     error, call `await connection()` in the layout before reading.

   Done when: the build passes, every page renders in Grafito with the system
   font, and a palette changed through the API shows on reload with no flash
   of the old colors.

4. [x] **Ajustes: "Tu paleta".** Add `src/components/ajustes/AppearanceCard.tsx`
   as a client component, placed first in `/ajustes` and receiving `initial`
   from `getAppearance()`.
   - **Pickers:** three rows (Fondo, Texto, Acento), each with
     `<input type="color">` labelled by its name and showing its hex. Each row
     also has a contrast chip: Texto against Fondo and Acento against Fondo,
     with ratio `x,x:1` plus the label. Fondo shows the text contrast.
   - **Quick palettes:** five preset buttons with a swatch and name. A preset
     applies all three colors.
   - **Live preview:** on any change, set the derived tokens on
     `document.documentElement.style` right away. That is the client mirror of
     the server `<style>`, same `deriveTokens`.
   - **Autosave:** debounced 400 ms `PUT`. Show a status line with
     `aria-live="polite"` ("Guardado" / "Guardando…").
   - **On error:** restore the last saved palette in the preview and show
     `role="alert"` with the server message.
   - **Contrast warning:** below 4.5:1 for text, or 3:1 for accent, show an
     inline warning ("El texto no se lee bien con este fondo") without blocking
     the save.
   - "Restablecer" applies Grafito.

   Done when: changing a color recolors the app instantly, persists after
   reload and on another browser, the meter shows the correct labels for
   Papel (AA) and for a forced low-contrast pair (falla), and keyboard-only use
   works (tab to each picker and preset, visible focus).

## Files / areas

- `prisma/schema.prisma`, new migration `*_appearance_settings`
- `src/lib/appearance/palette.ts` (+ test), `src/lib/appearance/settings.ts`
- `src/lib/validation/appearance.ts` (+ test)
- `src/app/api/appearance/route.ts`
- `src/app/layout.tsx`, `src/app/globals.css`
- `src/app/ajustes/page.tsx`, `src/components/ajustes/AppearanceCard.tsx`
- Mechanical class swap in `src/**/*.tsx`
- `blueprint/context/coding-standards.md` Styling: replace "Serif typography,
  warm/light tones" with "System font; colors only through theme tokens (user
  palette, `DESIGN.md`)"

## Data / contracts

- `AppearanceSettings`: a single row with `id = 1` and `background`,
  `foreground` and `accent` as lowercase `#rrggbb` strings. If the row is
  missing, `DEFAULT_APPEARANCE` (Grafito) applies.
- `GET /api/appearance` → `200 { background, foreground, accent }`.
- `PUT /api/appearance` takes `{ background, foreground, accent }`, all
  required, strict. It returns `200` with the saved values, `400 { error,
  field }` on bad input, `401` without a session (proxy) and `500 { error }`
  on a database failure.
- The API does not reject low contrast: the meter warns only, as the product
  commitment says.
- Security: the values reach HTML only through the injected `<style>` after
  matching `^#[0-9a-f]{6}$`, so no CSS injection is possible. Session-only
  route, and not part of the read API.

## Testing

- Vitest (configured): palette derivation, contrast and labels, presets, hex
  normalization, and the Zod schema. These cover the logic in steps 1–2.
- UI and layout (steps 3–4): build, plus manual or screenshot evidence on a
  narrow mobile viewport. There is no browser test command.
- `prisma migrate status` before `/complete`.

## Notes for the AI

- Next.js 16 in this repo differs from training data. Read
  `node_modules/next/dist/docs/` for `generateViewport` and for using dynamic
  data in the root layout before writing step 3.
- The root layout also wraps `/login`. Reading appearance there is fine: the
  colors are not sensitive and `getAppearance()` needs no session.
- `public/offline.html` is static and keeps its own colors. That is
  acceptable for 38a.
- Keep `--status-*`, `--pr-gold` and `status-red` error text unchanged. Their
  contrast on extreme palettes is a known limitation until 38d.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":10523,"specSha256":"ba29e39853b5bbb0e61d8fd28267249614a4cbc3f4ee60bef86179931d1f3b35","branch":"refs/heads/feature/tokens-y-paleta-libre","head":"baeeb78be8650f0678c24e801e005c1a3e459490","baseRef":"refs/heads/master","baseCommit":"baeeb78be8650f0678c24e801e005c1a3e459490","sourceTree":"eef612aebb71f2d265c52409588797ad7ab0efc3","absentOptional":[]} -->
