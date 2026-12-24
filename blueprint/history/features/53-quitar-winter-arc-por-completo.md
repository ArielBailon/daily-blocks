# Feature: Quitar Winter Arc por completo

**From build-plan:** feature 53
**Build attempt:** 1
**Branch:** `feature/quitar-winter-arc-por-completo`
**Status:** verified

## Goal

Winter Arc desaparece de la web y de la API de este repo: la vista, su pestaña,
su motor de reglas, su endpoint y lo que solo existía para ellos. Hoy, el foco,
los avisos, Fitness y todos los datos quedan igual.

## Requirements

Del build plan (53), palabra por palabra:

> Quitar Winter Arc por completo - salen `/winter-arc`, su pestaña, sus
> componentes, `src/lib/arc/`, `GET /api/arc/stats` con su permiso para
> `API_READ_TOKEN`, sus tests, su parte de `/docs` y `docs/mobile-api.md`,
> y las métricas de foco y los colores que solo usaba esa vista. No tiene
> tablas propias, así que no hay migración ni se borran datos. Las
> etiquetas de bloque (Deep, Gym, Walk, Job Hunting, Pantallas) se quedan:
> las usan Hoy, el foco y los avisos. Android tiene una pestaña Winter Arc
> que lee ese endpoint: se quita en `kairos-android` y se instala esa
> versión antes del push de este repo.

De `decisions.md`:

- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).
- [53] La app Android no puede quedar inhabilitada: «no quiero que mi version mobile quede inhabilitada» (2026-12-23).

## In scope

- Borrar la página, los componentes, `src/lib/arc/` y la ruta
  `GET /api/arc/stats`, con sus tests.
- Quitar la pestaña: la barra queda en Hoy · Fitness · Más, con tres columnas.
- Quitar `/api/arc/stats` de lo que abre `API_READ_TOKEN`.
- Quitar el endpoint de `/docs` y de `docs/mobile-api.md`.
- Borrar `src/lib/focus/metrics.ts` y su test: tras la 52, solo los usa esta
  vista.
- Quitar los tres colores `arc` de la paleta y de `globals.css`.
- Quitar Winter Arc de los textos vivos: `AGENTS.md`, `README.md`, `PRODUCT.md`,
  `DESIGN.md`, `.impeccable/design.json`, `docs/fitness-api.md` y `.env.example`.

## Out of scope

- El repo `kairos-android`: quitar su pestaña e instalar esa versión es trabajo
  de allá. Es requisito del push, no de este cambio local.
- El push a `origin` y subir `MIN_ANDROID_VERSION_CODE`. Subirla bloquearía la
  app instalada si aún es la anterior.
- `prisma/`, incluida la migración `20261003180000_winter_arc_tags`, el enum
  `BlockTag`, `src/lib/block-tags.ts` y los datos.
- Los colores `status-green`, `status-yellow` y `status-red`: los usan Fitness,
  Ajustes, el login y Tiempo de uso.
- `GET /api/days`, su `focusSessions` y `src/lib/focus/load.ts`.
- Registros: `blueprint/history/`, `decisions.md`, `docs/mobile-plan.md` (el plan
  original de Android) y `docs/brand/alternativas/`.
- `blueprint/project-plan.md` (es del usuario) y `project-overview.md` (lo genera
  `/overview`).
- Biblioteca (54) y una redirección desde `/winter-arc`: la ruta responde el 404
  normal, como `/historial` en la 52.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

## Build steps

- [x] **1. Quitar la vista, su pestaña y las métricas de foco.**
  - Primero, actualizar `src/lib/navigation.test.ts` y verlo fallar.
  - `src/lib/navigation.ts`: quitar `"winter-arc"` de `TabKey`, `TABS` y
    `activeTab`. `NavBar.tsx`: quitar el ícono y pasar `grid-cols-4` a
    `grid-cols-3`.
  - Borrar `src/app/winter-arc/`, `src/components/winter-arc/`,
    `src/lib/focus/metrics.ts` y `src/lib/focus/metrics.test.ts`.
  - `closePastPlans` conserva su `export`: la usa `generate/route.ts`.
  - **Done when:** los tests prueban que `TABS` es exactamente `Hoy`, `Fitness`,
    `Más` y que `activeTab("/winter-arc")` es `null`, y
    `git grep -n "focus/metrics" -- src` no encuentra nada.
- [x] **2. Quitar `GET /api/arc/stats` y su permiso.**
  - Primero, cambiar los tests de acceso y verlos fallar: con `API_READ_TOKEN`,
    `/api/arc/stats` pasa a `protected` en `access.test.ts` y a `unauthorized` en
    `gate.test.ts`; `/api/days` y `/api/v1/fitness/*` siguen abiertos.
  - Quitar la ruta de `isReadApi` en `src/lib/auth/access.ts`.
  - Borrar `src/app/api/arc/`, `src/lib/arc/` y `src/lib/openapi/arc.ts`; quitar
    `arcPaths` y la etiqueta "Winter Arc" de `document.ts`, y sus casos de
    `app-schemas.test.ts` y `document.test.ts`.
  - `docs/mobile-api.md`: quitar la sección y su línea del índice.
    `docs/fitness-api.md` y `.env.example`: el token queda para
    `/api/v1/fitness/*` y `GET /api/days`.
  - **Done when:** pasan los tests de `src/lib/auth` y `src/lib/openapi`,
    incluido el que compara las rutas con `/docs`, y la salida de
    `npm run build` no lista `/api/arc/stats` ni `/winter-arc` y sí `/api/days`.
- [x] **3. Quitar los colores que solo usaba la vista.**
  - `src/lib/appearance/palette.ts`: quitar `--arc-partial`,
    `--arc-partial-foreground` y `--arc-missed` del tipo y de `deriveTokens`, y
    sus casos de `palette.test.ts`.
  - `src/app/globals.css`: quitar esos tokens y sus `--color-arc-*`. El
    comentario de los `--status-*` deja de hablar de Winter Arc y describe su uso
    actual (avisos, estados y categorías).
  - **Done when:** `git grep -nE "arc-(partial|missed)" -- src` no encuentra nada,
    los demás tests de la paleta pasan sin cambios y los tres `--status-*`
    conservan su valor.
- [x] **4. Poner al día los textos vivos.**
  - `AGENTS.md`, `README.md` y `PRODUCT.md`: quitar el reto de la descripción,
    del posicionamiento y de los datos disponibles.
  - `DESIGN.md` y `.impeccable/design.json`: tres pestañas (Hoy, Fitness, Más), y
    fuera los colores `*-arc-*`, los roles `--ok` / `--wa` / `--bad` / `--okText`
    y las menciones a Winter Arc o Arc en los mundos. Los roles `--t1..--t3` y el
    resto de cada mundo no cambian.
  - **Done when:** `.impeccable/design.json` es JSON válido con tres pestañas y
    `repeat(3,…)`; una búsqueda de "winter" en el repo solo da los registros de
    "Out of scope", los skills y el test de `/winter-arc`; y pasan `npm test`,
    `npm run lint` y `npm run build`.

## Files / areas

| Área | Archivos | Cambio |
|---|---|---|
| Vista | `src/app/winter-arc/`, `src/components/winter-arc/` | se borran |
| Reglas | `src/lib/arc/` | se borra |
| API | `src/app/api/arc/`, `src/lib/openapi/arc.ts` | se borran |
| Foco | `src/lib/focus/metrics.ts`, `metrics.test.ts` | se borran |
| Navegación | `src/lib/navigation.ts`, `navigation.test.ts`, `NavBar.tsx` | sin la pestaña |
| Acceso | `src/lib/auth/access.ts`, `access.test.ts`, `gate.test.ts` | sin el permiso |
| `/docs` | `document.ts`, `document.test.ts`, `app-schemas.test.ts` | sin el endpoint |
| Paleta | `palette.ts`, `palette.test.ts`, `src/app/globals.css` | sin los tokens `arc` |
| Textos | `docs/mobile-api.md`, `docs/fitness-api.md`, `.env.example`, `AGENTS.md`, `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` | sin Winter Arc |

## Data / contracts

- Sin migración y sin borrar datos: Winter Arc se calculaba al vuelo con los
  bloques, que se quedan.
- `GET /api/arc/stats` deja de existir: 404 con sesión; 401 con `API_READ_TOKEN`
  o sin credenciales.
- `API_READ_TOKEN` abre solo `GET /api/v1/fitness/*` y `GET /api/days`.
- Ningún otro endpoint cambia. `git diff` sobre `prisma` y sobre el resto de
  `src/app/api` queda vacío.
- La versión instalada de Android (1.4) lee este endpoint. Mientras no haya push,
  producción lo sigue sirviendo y la app no lo nota.

## Antes del push (fuera de esta feature)

1. `kairos-android` quita su pestaña Winter Arc.
2. Esa versión queda instalada en el celular.
3. Las demás features están cerradas (51b y 54) y el usuario da el sí al push.

## Testing

- `navigation.test.ts`: tres pestañas en orden y `/winter-arc` sin pestaña.
- `access.test.ts` y `gate.test.ts`: el token de lectura ya no abre
  `/api/arc/stats` y sigue abriendo lo demás.
- `document.test.ts`, `coverage.test.ts` y `app-schemas.test.ts`: `/docs` y las
  rutas coinciden.
- `palette.test.ts`: solo salen los casos `arc`.
- Se borran los tests de `src/lib/arc/` y de `metrics.ts` con su código.
- Al final, `npm test`, `npm run lint` y `npm run build`.
- No hay comando de tests de navegador. A mano: la barra con tres pestañas en el
  celular y en la PC, y Ajustes › Apariencia con los colores de siempre.

## Notes for the AI

- Casi todos los archivos tocados son CRLF; `AGENTS.md` es LF. Conservar el de
  cada uno.
- Si el build falla por `.next/dev/types/validator.ts`, es un resto de
  `next dev`, no un error del código.
- Los tests nunca tocan la base: es la de producción.
- No tocar `kairos-android` desde esta feature.
- Commits y PR sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8786,"specSha256":"c64158e9bcbb4d196993a4b271a1522fc18ffc1b07f5cb38e08b714a6584d74a","branch":"refs/heads/feature/quitar-winter-arc-por-completo","head":"0e9c9cbd9b2703525bcf366a08ad26bbf46e2edd","baseRef":"refs/heads/master","baseCommit":"0e9c9cbd9b2703525bcf366a08ad26bbf46e2edd","sourceTree":"3a0530dd77434967f959b352436a43cd2c8050eb","landing":"local-merge","absentOptional":[]} -->
