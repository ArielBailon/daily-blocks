# Feature: Token de sesión para clientes nativos

**From build-plan:** feature 41
**Build attempt:** 1
**Branch:** feature/token-de-sesi-n-para-clientes-nativos
**Status:** verified

## Goal

Que la app Android "kairos-android" pueda entrar con la misma contraseña y
llamar a todas las rutas protegidas con `Authorization: Bearer <token de
sesión>`. La web (cookie) y el agente (`API_READ_TOKEN`) siguen funcionando
igual. Un `SESSION_VERSION` permite revocar tokens perdidos, sin tabla de
sesiones. Referencia: `docs/mobile-plan.md` §4.

## In scope

- `POST /api/auth/login` con `client: "native"` devuelve `{ token, expiresAt }`
  en JSON en vez de poner la cookie.
- Cuerpos de error estables con `code` en el login (aditivo para la web).
- `proxy.ts` acepta un Bearer de sesión válido en **todas** las rutas
  protegidas, páginas incluidas, además de la cookie.
- 401 JSON estable `{ error, code: "UNAUTHORIZED" }` en toda ruta `/api/*`
  sin credencial válida.
- `SESSION_VERSION` (variable de entorno) en el payload de la sesión, para
  cookie y token por igual.
- Documentar `SESSION_VERSION` en `.env.example`.

## Out of scope

- Endpoints de lectura del móvil (42), entreno offline (43), `docs/mobile-api.md`
  con `X-Client` y 426 (44), el nombre Kairos (45).
- Revocación por token o por dispositivo, tabla de sesiones, refresh tokens.
- Cambios en `LoginForm`, `LogoutButton` o la pantalla `/login`.
- Cambiar el bloqueo (5 fallos, ventana de 15 min, bloqueo de 15 min, por IP).

## Build loop

`workflow.stepReview: "feature"`: se construyen los pasos seguidos y se
presenta un solo paquete de revisión al final. `checkpointCommits: disabled`:
sin commits intermedios; `/complete` crea el commit final.
Calidad: `qualityGates.regular` deja audit, revisión independiente, check y
guía en `manual`, así que ningún gate se dispara solo. Como el usuario lo pidió
y la feature toca autenticación, después de `/implement` se corren `/check` y
`/audit current` (todas las lentes, incluida seguridad). Una revisión
independiente (`/audit independent current`) queda disponible si el usuario la
pide.

## Build steps

- [x] 1. **Versión de sesión y emisión del token.** `readAuthConfig` lee
      `SESSION_VERSION` (ver contrato). El payload pasa a `{ v: 1, sv, iat,
      exp }`; `verifySession` exige `sv` igual a la versión configurada (sin
      `sv` cuenta como 1). Una función devuelve `{ token, expiresAt }` y la
      cookie usa el mismo token. Valor inválido de `SESSION_VERSION` = auth no
      configurada (falla cerrado).
      **Done when:** tests en `session.test.ts` y `config` cubren: token con
      `sv` actual válido; `sv` distinto rechazado; token sin `sv` válido con
      versión 1 y rechazado con 2; `expiresAt` = emisión + 30 días; valores de
      `SESSION_VERSION` vacíos, `0`, `-1`, `1.5`, `abc` → falla cerrado o
      default según el contrato. `npm test` en verde.
- [x] 2. **Login nativo y errores estables.** `loginInput` acepta `client`
      opcional (`"native"` únicamente). `attemptLogin` devuelve el token de
      sesión; la ruta responde cookie + `{ ok: true }` sin `client`, o el JSON
      del token con `Cache-Control: no-store` y sin `Set-Cookie` con
      `client: "native"`. Los cuerpos inválidos dan 400 con
      `code: "INVALID_BODY"` y el 500 lleva `code: "SERVER_ERROR"`.
      **Done when:** tests de validación (`client` ausente, `"native"`, otro
      valor, no string) y de la forma de respuesta en verde; la web sigue
      entrando (se comprueba en `/check`).
- [x] 3. **Bearer de sesión en el proxy y 401 estable.** Decisión pura de
      acceso (nuevo `src/lib/auth/gate.ts`, sin imports de Next) que recibe
      método, ruta, cookie, header `Authorization`, config y hora, y devuelve
      `allow`, `unauthorized` (API) o `login` (página) (y `home` para `/login`
      con cookie válida, como hoy). `proxy.ts` solo la orquesta. El 401 de API
      lleva `code: "UNAUTHORIZED"`.
      **Done when:** tests de `gate` cubren: cookie válida; Bearer de sesión
      válido en GET y en escritura (POST/PATCH/DELETE) de una ruta protegida;
      Bearer vencido, firmado con otro secreto, con `sv` viejo o mal formado →
      `unauthorized` en `/api/*` y `login` en una página; `API_READ_TOKEN` en
      GET de la API de lectura → `allow`; `API_READ_TOKEN` en escritura o en
      una ruta no de lectura → `unauthorized`; rutas públicas siguen públicas.
      `npm test` en verde.
- [x] 4. **Documentación y verificación.** `.env.example` describe
      `SESSION_VERSION`. `npm run lint`, `npm test` y `npm run build` en verde.
      **Done when:** los tres comandos pasan y la sección del contrato de este
      spec coincide con el código.
- [x] 5. **F-08: quitar `signSession`.** Los tests usan
      `issueSession(...).token` y se borra el wrapper sin uso en producción.
      **Done when:** no queda `signSession` en `src/`; lint, typecheck y
      `npm test` en verde.

## Files / areas

- `src/lib/auth/config.ts` - `sessionVersion` en `AuthConfig`.
- `src/lib/auth/session.ts` (+ `session.test.ts`) - `sv` en el payload,
  emisión con `expiresAt`, verificación con versión.
- `src/lib/auth/login.ts` - devuelve el token en vez de la cookie armada.
- `src/lib/validation/auth.ts` (+ test nuevo) - campo `client`.
- `src/app/api/auth/login/route.ts` - rama nativa y códigos estables.
- `src/lib/auth/gate.ts` + `gate.test.ts` (nuevos) - decisión de acceso.
- `src/proxy.ts` - usa `gate`.
- `src/lib/auth/access.ts` - sin cambios de lista; `parseBearer` se reutiliza.
- `.env.example` - `SESSION_VERSION`.
- `src/app/api/auth/logout/route.ts` - sin cambios.

## Data / contracts

Este es el contrato que consume Android. 44 lo pasará a `docs/mobile-api.md`.

### Login nativo

`POST /api/auth/login`, `Content-Type: application/json`

```json
{ "password": "<1-200 caracteres>", "client": "native" }
```

- `client` es opcional. Ausente = flujo web (cookie). Cualquier valor que no
  sea exactamente `"native"` → 400. Las claves extra se ignoran.

| Caso | Status | Cuerpo | Headers |
|---|---|---|---|
| Éxito nativo | 200 | `{ "token": "<opaco>", "expiresAt": "2027-01-09T15:00:00.000Z" }` | `Cache-Control: no-store`; sin `Set-Cookie` |
| Éxito web (sin `client`) | 200 | `{ "ok": true }` | `Set-Cookie: db_session=…` (igual que hoy) |
| JSON inválido, falta contraseña, contraseña > 200, `client` inválido | 400 | `{ "error": "<mensaje en español>", "code": "INVALID_BODY" }` | |
| Contraseña incorrecta (fallos 1-4) | 401 | `{ "error": "Contraseña incorrecta", "code": "INVALID" }` | |
| Bloqueado (el 5.º fallo y todo intento durante el bloqueo) | 429 | `{ "error": "Demasiados intentos. Intenta de nuevo en N min.", "code": "LOCKED", "retryAfterMin": N }` | `Retry-After: <N*60>` |
| Auth sin configurar | 503 | `{ "error": "La autenticación no está configurada", "code": "NOT_CONFIGURED" }` | |
| Error inesperado (p. ej. base de datos) | 500 | `{ "error": "No se pudo iniciar sesión", "code": "SERVER_ERROR" }` | |

- `token`: string opaco para el cliente (hoy `<base64url>.<base64url>`, el
  mismo formato firmado con HMAC-SHA256 y `SESSION_SECRET` que la cookie). El
  cliente no debe parsearlo.
- `expiresAt`: ISO 8601 en UTC con milisegundos (`Date.toISOString()`), igual
  a la emisión + 30 días (`SESSION_MAX_AGE_S`), truncada al segundo. No hay
  renovación: al vencer, se vuelve a entrar con la contraseña.
- El bloqueo es el mismo para web y nativo: 5 fallos en 15 min por IP
  (`x-forwarded-for`) bloquean 15 min; un acierto borra el contador.
- El campo `error` es para mostrar; el cliente decide por `status` + `code`.

### Rutas protegidas con Bearer

- Toda ruta que no sea pública (`classifyRequest` ≠ `public`) acepta
  `Authorization: Bearer <token>` con un token de sesión válido, en cualquier
  método, igual que la cookie. Esquema `Bearer` sin distinguir mayúsculas.
- Orden: cookie válida **o** Bearer de sesión válido → pasa. Si no, en GET de
  la API de lectura (`/api/v1/fitness/*`, `/api/days`, `/api/arc/stats`) un
  Bearer igual a `API_READ_TOKEN` → pasa (como hoy). Si no, se niega.
- Negado en `/api/*` (cualquier método): **401**,
  `{ "error": "No autorizado", "code": "UNAUTHORIZED" }`. Es el mismo cuerpo
  para token ausente, mal formado, con otra firma, vencido o revocado; no se
  dice por qué. Nunca un redirect HTML en `/api/*`.
- Negado en una página: redirect a `/login?next=…` (igual que hoy).
- Un token válido nunca da 403: con un solo usuario no hay permisos parciales.
  `API_READ_TOKEN` en una ruta de escritura sigue dando 401.

### Revocación: `SESSION_VERSION`

- Variable de entorno opcional. Sin definir o vacía = `1`. Debe ser un entero
  positivo escrito solo con dígitos (`1`, `2`, `17`). Cualquier otro valor
  hace que la auth quede como no configurada (falla cerrado: login 503, todo
  lo protegido negado), igual que un `SESSION_SECRET` corto.
- Cada token y cada cookie llevan `sv` en el payload. Se aceptan solo si `sv`
  es igual a la versión configurada. Un token sin `sv` (las cookies de hoy)
  cuenta como `sv = 1`, así que el despliegue no cierra la sesión de la web.
- Subir `SESSION_VERSION` en Vercel y volver a desplegar revoca **todas** las
  sesiones: tokens nativos y cookies de la web. Cada dispositivo vuelve a
  entrar con la contraseña. Rotar `SESSION_SECRET` hace lo mismo.

### Logout

- `POST /api/auth/logout` sigue protegido y sin cambios: con cookie o Bearer
  válido responde **200** `{ "ok": true }` (más un `Set-Cookie` que borra la
  cookie, inofensivo para Android). **No revoca nada en el servidor**: con
  tokens sin estado no hay qué borrar.
- Android cierra sesión borrando el token guardado. Llamar al endpoint es
  opcional. Si responde 401, el token ya no valía, y el resultado es el mismo.
- Para invalidar un token perdido o robado: subir `SESSION_VERSION`.

### Sin cambios

- Web: el login sin `client` y la cookie `db_session` (httpOnly, SameSite=Lax,
  `secure` en producción, 30 días) funcionan igual. `LoginForm` solo lee
  `error`, así que el `code` nuevo es aditivo.
- Agente: `API_READ_TOKEN` igual (solo GET en la API de lectura).
- Rutas públicas: la misma lista de `access.ts`.
- Sin CSRF extra: un Bearer no lo manda el navegador solo.

## Testing

- Vitest, tests junto al código (`src/**/*.test.ts`); el proyecto no tiene
  tests de route handlers, así que la lógica se prueba en `src/lib/auth/`
  (session, config, validación, gate) y las rutas solo orquestan.
- `/check` contra `npm run dev` con `curl`: login nativo (éxito, 401, 400,
  bloqueo al 5.º intento), Bearer en GET y en una escritura protegida, Bearer
  inválido → 401 JSON, `API_READ_TOKEN` en lectura y escritura, logout con
  Bearer, y la web entrando con cookie en el navegador.
- Línea base antes de construir: 55 archivos y 613 tests en verde
  (`npx vitest run`).

## Notes for the AI

- Next.js de este repo tiene cambios: revisa `node_modules/next/dist/docs/`
  sobre `proxy` antes de tocar `src/proxy.ts`.
- El proxy ya corre en Node (usa `node:crypto`); no metas base de datos en él.
- Usa `safeEqual` y la verificación HMAC existentes; no agregues dependencias
  (nada de JWT).
- No registres ni devuelvas el token fuera del 200 del login nativo.
- Calcula `expiresAt` desde el `exp` del payload, no por separado.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":11409,"specSha256":"46673cc06f057a585da92a81e6f97aad5cc76414728d9c9adcc1f500163f4873","branch":"refs/heads/feature/token-de-sesi-n-para-clientes-nativos","head":"105d4ce97fd383e4c5e27a6809d5818501a83c87","baseRef":"refs/heads/master","baseCommit":"105d4ce97fd383e4c5e27a6809d5818501a83c87","sourceTree":"2fba580a618cf6e8566f305e828d6c36e480e53f","absentOptional":[]} -->

## Findings

### 41/F-08 [P3] closed - `signSession` is now a test-only export

**File:** src/lib/auth/session.ts:38
**Found:** 2026-12-10 by /audit (scope: current; lens: quality)
**Why it matters:** Feature 41 moved token creation to `issueSession`, which
returns `{ token, expiresAt }` and is what `login.ts` uses. `signSession` is now
a one-line wrapper that no production code calls; only `session.test.ts` and
`gate.test.ts` use it. It is harmless, but it leaves two ways to mint a session
in the one module that owns the session format.
**Suggested fix:** In the tests, replace `signSession(s, v, t)` with
`issueSession(s, v, t).token` and delete `signSession`. No current requirement
would be lost.
**Resolution:** Fixed in /implement (spec step 5): `signSession` deleted, tests
use `issueSession(...).token`. Closed 2026-12-10 by /audit (scope: current;
lens: quality): re-examined `session.ts`, `session.test.ts` and `gate.test.ts`;
no references remain, no production caller changed, lint, typecheck and 681
tests pass, and the repair introduced no new issue.
