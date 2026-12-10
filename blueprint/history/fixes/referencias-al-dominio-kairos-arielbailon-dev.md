# Fix: Referencias al dominio kairos.arielbailon.dev

**Type:** Fix
**Status:** verified
**Branch:** fix/referencias-al-dominio-kairos-arielbailon-dev

## The problem

La app pasa de `https://depth30.arielbailon.dev` a
`https://kairos.arielbailon.dev` (2026-12-10). Vercel ya sirve el dominio
nuevo con certificado y `APP_BASE_URL` apunta a él. El código no depende del
dominio (el manifest usa `start_url: "/"`, no hay chequeos de origen), pero
dos lugares del repo todavía nombran el dominio viejo:

- `docs/activitywatch.md:42` - el `cors_origins` de ejemplo; quien lo copie
  deja a ActivityWatch bloqueando la web nueva por CORS.
- `docs/activitywatch.md:63` - la URL que hay que abrir la primera vez.
- `src/lib/notifications/qstash.ts:10` - comentario de ejemplo de
  `appBaseUrl`.

## The fix

Cambiar esas tres menciones a `https://kairos.arielbailon.dev`. Nada más:

- No tocar `blueprint/history/` (es historia: el fix
  `renombrar-la-app-a-depth30` y la feature 27 describen lo que pasó).
- No cambiar el nombre "Depth30" de la app (`manifest.ts`, `layout.tsx`,
  `sw.js`): eso es la feature 45.
- Sin cambios de lógica ni de configuración.

## Build steps

- [x] 1. Reemplazar `depth30.arielbailon.dev` por `kairos.arielbailon.dev`
      en `docs/activitywatch.md` (2 lugares) y en el comentario de
      `src/lib/notifications/qstash.ts`.
      **Done when:** `grep -rn "depth30.arielbailon.dev"` fuera de
      `blueprint/history/`, `node_modules` y `.next` no encuentra nada, y
      `npm run lint`, `npm test` y `npm run build` siguen en verde.

## Verify

- Búsqueda de arriba vacía; lint, tests y build en verde.
- Sin cambios de comportamiento: la web en `https://kairos.arielbailon.dev`
  ya fue comprobada (certificado válido, login 400 `INVALID_BODY`, API 401
  `UNAUTHORIZED`, `/api/push/deliver` alcanzable).


<!-- blueprint:completion {"schemaVersion":1,"specBytes":1844,"specSha256":"0543508c98d9f004b49753ceb6559cb4826bc0fd29dbcb80b6396d5b6c3ed4a3","branch":"refs/heads/fix/referencias-al-dominio-kairos-arielbailon-dev","head":"4e7036788743d2746935ef65c729fe09c2e2f244","baseRef":"refs/heads/master","baseCommit":"4e7036788743d2746935ef65c729fe09c2e2f244","sourceTree":"6e39a72e40877dd94c8810edd8458589cd4a74a1","absentOptional":[]} -->
