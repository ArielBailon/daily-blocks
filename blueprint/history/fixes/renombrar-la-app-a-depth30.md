# Fix: Renombrar la app a Depth30

**Type:** Fix
**Status:** verified
**Branch:** `fix/renombrar-la-app-a-depth30`

## The problem

The app is moving to `https://depth30.arielbailon.dev` under the name
**Depth30**, but every user-facing surface still says "daily-blocks" or
"Daily Blocks": the PWA name under the icon, browser tab titles, the login and
home headings, the offline page, push notification titles and the
ActivityWatch guide (whose CORS example still points at the old
`daily-blocks-mu.vercel.app` origin).

## The fix

Replace the **user-facing** name with `Depth30`; keep internal identifiers.

- **Change** (display name → `Depth30`):
  - `src/app/manifest.ts` - `name` and `short_name`.
  - `src/app/layout.tsx` - metadata `title` and `appleWebApp.title`.
  - `src/app/login/page.tsx` - metadata title ("Entrar · Depth30") and the `<h1>`.
  - `src/app/ajustes/page.tsx` - metadata title ("Ajustes · Depth30").
  - `src/app/page.tsx` - the `<h1>` "Daily Blocks".
  - `public/offline.html` - `<title>`.
  - `public/sw.js` - the fallback notification title (not the cache name).
  - `src/app/api/push/test/route.ts`, `src/app/api/push/test-scheduled/route.ts`
    - the test notification titles.
  - `src/lib/notifications/qstash.ts` - the example origin in the comment →
    `https://depth30.arielbailon.dev`.
  - `docs/activitywatch.md` - the product name, and the production origin in
    `cors_origins` and the Chrome permission note →
    `https://depth30.arielbailon.dev`.
- **Keep** (internal or tied to the repo, renamed in 36 if at all):
  - `package.json` `name`, the GitHub repo URL in
    `ActivityWatchStatus.tsx`, the service-worker cache name
    `daily-blocks-offline-v1`, the focus `localStorage` key
    `daily-blocks:focus-custom`.
  - `src/lib/activitywatch/titles*.ts` - they parse generic window titles; the
    "daily-blocks" strings there are example VS Code folder titles, not the
    app's name.
- No logic, data or route changes.

**Logo (added at the user's request, 2026-12-01).** The official logo is
`depth30-official.png` (1254×1254, opaque black background) at the repo root.
- Move the source to `assets/brand/depth30-official.png` (not served).
- Replace the drawn icons (`src/app/icon.tsx`, `src/app/apple-icon.tsx`,
  `src/lib/app-icon.tsx`) with static PNGs resized from the logo, under paths
  the proxy already serves without a session: `public/icon/192.png`,
  `public/icon/512.png`, `public/apple-icon.png` (180). Regenerate
  `src/app/favicon.ico` (16 + 32, cropped to the rounded tile so it stays
  legible). Generated once with the `sharp` already in `node_modules`; no new
  dependency, the script is not committed.
- Point every reference at the new files: `manifest.ts` icons, `layout.tsx`
  `metadata.icons` (icon + apple), `public/sw.js` and `useRestTimer.ts`
  notification `icon`/`badge`. `access.test.ts` covers `/icon/192.png` and
  `/apple-icon.png` as public.
- Manifest `background_color` → `#000000` so the Android splash matches the
  logo; `theme_color` stays the app's `#171512`.
- Show the logo next to the name on the login page and the Hoy heading.

## Build steps

1. [x] **Logo assets and references** - the "Logo" list above.
   **Done when:** `/icon/192.png`, `/icon/512.png`, `/apple-icon.png` and
   `/favicon.ico` are the new logo; no code references `renderAppIcon`,
   `/icon/192"` or `/icon/512"`; `npm test` (incl. `access.test.ts`) passes.
2. [x] **Rename the display name** - the files listed under "Change".
   **Done when:** `grep` finds no "daily-blocks"/"Daily Blocks" in `src/` or
   `public/` except the kept identifiers above; `npm test`, `npm run lint` and
   `npm run build` pass.

## Verify

- Locally or in production: the browser tab reads "… · Depth30", the login
  and home pages say Depth30, and "Enviar notificación de prueba" arrives titled
  "Depth30".
- On the phone, after installing the PWA from `depth30.arielbailon.dev`, the
  icon label reads "Depth30".
- **User action (outside the repo):** add `https://depth30.arielbailon.dev` to
  ActivityWatch's `cors_origins` on the PC (see the updated
  `docs/activitywatch.md`), or the "Actividad en la PC" panel stops working on
  the new domain.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":4221,"specSha256":"11f396ccab8c4918f1fb1e7e50f5ef2e9af720a4ab94bae06ded66d84b7a58d9","branch":"refs/heads/fix/renombrar-la-app-a-depth30","head":"78729d27ba702006916895e745f97d382cb32b58","baseRef":"refs/heads/master","baseCommit":"78729d27ba702006916895e745f97d382cb32b58","sourceTree":"2ca327b57699a0a7ce9853386960e5f86507d3b7","absentOptional":[]} -->
