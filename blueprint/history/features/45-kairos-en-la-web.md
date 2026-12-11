# Feature: Kairos en la web

**From build-plan:** feature 45
**Build attempt:** 1
**Branch:** feature/kairos-en-la-web
**Status:** verified

## Goal

The web app carries the Kairos name and icon, the same as the Android client:

- **Name:** "Kairos" everywhere the user sees the app's name.
- **Icons:** the PWA and browser icons are drawn from `docs/brand/kairos-icon.svg`.
- **Palette:** a "Kairos" palette (`#0A0A0C` / `#F8FAFC` / `#38BDF8`) is both
  the first quick palette in Ajustes and the default palette. The user decided
  this at spec time, which closes the overview's open question.

## In scope

- **Name.** Replace every user-visible "Depth30" with "Kairos":
  - `src/app/manifest.ts`: `name`, `short_name`
  - `src/app/layout.tsx`: `metadata.title`, `appleWebApp.title`
  - `public/sw.js`: the default notification title
  - page titles in `src/app/ajustes/page.tsx`, `src/app/login/page.tsx`
    (title and `<h1>`), `src/app/mas/page.tsx`
  - `public/offline.html` `<title>`
  - the test-push titles in `src/app/api/push/test/route.ts` and
    `src/app/api/push/test-scheduled/route.ts`
- **Offline cache.** Bump `CACHE` in `public/sw.js` from
  `daily-blocks-offline-v1` to `daily-blocks-offline-v2`, as the file's own
  comment asks when `offline.html` changes. The existing `activate` handler
  already deletes the old cache.
- **Icons.** Rasterize `docs/brand/kairos-icon.svg` into the existing static
  files, keeping their paths, sizes and formats:
  - `public/icon/192.png` and `public/icon/512.png`
  - `public/apple-icon.png` (180×180)
  - `src/app/favicon.ico` (16 and 32 px PNG entries)

  These need no changes: the manifest, layout, login logo, service-worker
  `icon`/`badge` and the proxy's public paths (`/icon/`, `/apple-icon`,
  `/favicon.ico`).
- **Manifest colors.** `background_color` and `theme_color` become `#0a0a0c`
  so the Android splash matches the new icon. The stale comment that points at
  `assets/brand/depth30-official.png` is updated to point at
  `docs/brand/kairos-icon.svg`.
- **Palette.** In `src/lib/appearance/palette.ts`:
  - add `{ name: "Kairos", background: "#0a0a0c", foreground: "#f8fafc",
    accent: "#38bdf8" }` as the first `PRESETS` entry; Grafito, Papel, Bosque,
    Ámbar and Rosa follow in their current order
  - `DEFAULT_APPEARANCE` becomes Kairos

  The `globals.css` fallback tokens and their comment switch to the Kairos
  derived values, so a page painted before the server `<style>` matches the
  default.

## Out of scope

- The user's saved palette. The `AppearanceSettings` row is never written. The
  new default only shows with no row, an invalid row, a database error, or
  after pressing "Restablecer" in Ajustes.
- `offline.html` colors (still the old terracotta). Only its title changes.
- Renaming the repository, the package, or code identifiers.
- Deleting `assets/brand/depth30-official.png`.
- Putting the logo mark (`kairos-logo-mark.svg`) in the UI.
- The alternative icons in `docs/brand/alternativas/`.
- Android-side icons.
- A maskable icon variant.
- Next's `icon.tsx` / `apple-icon.tsx` file conventions, even though the plan
  names them. The repo serves static PNGs that the proxy already whitelists, so
  replacing the files in place reaches the same goal with no new routes and no
  proxy change.

## Build loop

`workflow.stepReview` is `feature`: build every step, then present one review
packet. Checkpoint commits are disabled, and `/complete` makes the single
feature commit.

## Build steps

- [x] **1. Name and offline cache.** Replace "Depth30" with "Kairos" at every
  site listed in scope, and bump the service-worker `CACHE` to `-v2`.
  Done when: `grep -rn "Depth30" src public` returns nothing (apart from
  `src/generated`) and `npm run lint` passes.
- [x] **2. Icons and manifest colors.**
  - Rasterize `docs/brand/kairos-icon.svg` into the four icon files at their
    current sizes.
  - Use `sharp` from `node_modules` if it loads on this machine; otherwise
    render the SVG in the Playwright browser and screenshot it. Run it as a
    one-off script in the scratchpad: no new dependency and no repo script.
  - Build the `.ico` by packing the 16 and 32 px PNGs into the ICO container
    (6-byte header plus a 16-byte entry per image).
  - Update the manifest colors and the comment.

  Done when: `file` reports the same dimensions as before for each icon, each
  one shows the Kairos glyph when read back, and `npm run build` passes.
- [x] **3. Kairos palette.**
  - Add the preset first and point `DEFAULT_APPEARANCE` at it.
  - In `palette.test.ts`:
    - switch the index-based assertions (`PRESETS[0]`, `PRESETS[1]`) to name
      lookups so they keep testing Grafito and Papel
    - add a test that `PRESETS[0]` and `DEFAULT_APPEARANCE` are Kairos with the
      exact hex values
    - confirm the existing "secondary text reaches 4.5:1 on every preset" test
      now covers Kairos too
  - Update the `globals.css` fallback tokens to `deriveTokens(Kairos)`.

  Done when: `npm test` passes and the `globals.css` `:root` values equal the
  derived Kairos tokens.

## Files / areas

- `src/app/manifest.ts`, `src/app/layout.tsx`, `src/app/login/page.tsx`,
  `src/app/ajustes/page.tsx`, `src/app/mas/page.tsx`
- `src/app/api/push/test/route.ts`, `src/app/api/push/test-scheduled/route.ts`
- `public/sw.js`, `public/offline.html`
- `public/icon/192.png`, `public/icon/512.png`, `public/apple-icon.png`,
  `src/app/favicon.ico`
- `src/lib/appearance/palette.ts`, `src/lib/appearance/palette.test.ts`
- `src/app/globals.css`

## Data / contracts

- **No schema, migration or API change.** `GET/PUT /api/appearance` keep their
  shape. The only behavior change: with no saved row, `GET` now returns the
  Kairos colors instead of Grafito's.
- **Preset hex values are lowercase,** matching `normalizeHex` and the stored
  form.
- **Icon files keep their paths, sizes and MIME types,** so `manifest.ts`,
  `layout.tsx` and `sw.js` keep referencing the same URLs.

## Testing

- **Unit tests:** focused Vitest coverage in `palette.test.ts` (step 3).
- **Final gate:** the fallback chain `npm run lint`, `npm test`,
  `npm run build`.
- **Not claimed from build output:** visual evidence, the installed-PWA icon
  and the push title need the running app or a device. They belong to `/check`.

## Notes for the AI

- **Icon caching:** installed PWAs and browsers cache icons and the manifest,
  so a phone may keep the old icon until the PWA is reinstalled or the OS
  refreshes the manifest. Say so in the handoff; don't add cache-busting query
  strings.
- **The SVG stays as it is:** don't change `kairos-icon.svg`. Its 112 px corner
  radius is part of the icon. The manifest icons stay `purpose: "any"`.
- **Contrast:** Kairos text on Kairos background is about 19:1 and the accent
  about 9:1. Both pass the existing "AA" meter, so no contrast warning changes.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":6891,"specSha256":"afc8ecc9901e29e49d4ccc13cc07f754488700017d57391ed99b345ef3ac6ba6","branch":"refs/heads/feature/kairos-en-la-web","head":"ea7a3e751839212a3806940dc436d81534a724a6","baseRef":"refs/heads/master","baseCommit":"ea7a3e751839212a3806940dc436d81534a724a6","sourceTree":"c8d6a1b35c0711715117a23658f9e81345c55292","absentOptional":[]} -->
