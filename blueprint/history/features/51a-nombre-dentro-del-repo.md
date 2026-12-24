# Feature: Nombre dentro del repo

**From build-plan:** feature 51a
**Build attempt:** 1
**Status:** verified
**Branch:** feature/nombre-dentro-del-repo

## Goal

Kairos es el único nombre de la app dentro del repo. "daily-blocks" y "Depth30" desaparecen del
código, de los tests y de los documentos vivos, y el repo se nombra a sí mismo `kairos-web`, la
pareja de `kairos-android`.

## Requirements

De `blueprint/context/decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).
- [51] Logo antiguo `assets/brand/depth30-official.png`, sin uso desde la 45: «borra el logo antiguo» (2026-12-23).

De la primera, aquí solo aplica `kairos-web`; el resto es de la 54.

## In scope

**Código**

| Archivo | Cambio |
|---|---|
| `package.json` y `package-lock.json` | `"name": "kairos-web"` (una línea en el primero, dos en el segundo) |
| `public/sw.js` | `CACHE` pasa a `"kairos-offline-v2"` |
| `src/components/focus/PresetPicker.tsx` | `STORAGE_KEY` pasa a `"kairos:focus-custom"` |
| `src/components/activitywatch/ActivityWatchStatus.tsx` | el link a la guía apunta a `https://github.com/ArielBailon/kairos-web/blob/master/docs/activitywatch.md` |
| `src/app/layout.tsx` | el comentario del ícono deja de nombrar "Depth30" y conserva el motivo de `?v=2` |
| `src/lib/activitywatch/titles.ts` | el ejemplo del comentario usa `kairos-web` |
| `src/lib/activitywatch/titles.test.ts` | los títulos de ejemplo usan `kairos-web` |

**Documentos**

| Archivo | Cambio |
|---|---|
| `README.md` | el título queda `# Kairos` |
| `CLAUDE.md` | el título queda `# Kairos` |
| `AGENTS.md` | "Kairos (repo `kairos-web`)" |
| `blueprint/context/project-overview.md` | el título queda `# Kairos - Project Overview`; no cambia nada más, tampoco `blueprint:source-hash` |
| `DESIGN.md` y `.impeccable/design.json` | `name` y título pasan a Kairos en los dos, porque el segundo acompaña al primero |
| `PRODUCT.md` | las dos menciones pasan a Kairos |
| `.impeccable/surfaces/design-mobile-directions.md` | "la app móvil Kairos" |
| `docs/mobile-plan.md` | sale "(hoy daily-blocks / "Depth30")" del alcance, y salen el punto "Nombre", que ya resolvió la 45, y la pregunta "¿Renombrar también este repo?", que resuelve la 51 |

`.impeccable/` no está en la lista del plan. Se incluye porque son dos archivos del repo con el
nombre antiguo, una palabra en cada uno.

**Imagen:** se borra `assets/brand/depth30-official.png`, el logo antiguo. Nada lo usa y queda en el
historial de git.

## Out of scope

- **Lo que conserva el nombre antiguo a propósito:**
  - `blueprint/history/` y las citas de `decisions.md`, que son registro;
  - el texto de la 51 en `blueprint/build-plan.md`, que lo nombra para explicar el cambio;
  - la regla `/(^|· )(Kairos|Depth30)$/` de `src/lib/activitywatch/kairos-rules.ts`, que reconoce
    títulos viejos de ActivityWatch;
  - la cookie `db_session`: renombrarla cierra la sesión de la web.
- **51b:** renombrar el repo en GitHub, `origin`, la carpeta local, la tarea de Windows y la
  carpeta de memoria de Claude Code.
- **El repo `kairos-android`,** que también menciona el nombre antiguo.
- Quitar de los documentos lo que cambian la 52, la 53 y la 54, y cualquier otra corrección de
  `DESIGN.md`, `PRODUCT.md` o `docs/mobile-plan.md`.
- El push a `origin`.

## Build loop

Los pasos se construyen seguidos en `/implement` y se revisan juntos al final
(`stepReview: feature`). Los commits intermedios están desactivados: `/complete` hace el único
commit y el merge local, cada uno con tu aprobación.

## Build steps

1. [x] Cambiar el nombre en el código y los tests.
   **Done when:**
   - `npm pkg get name` da `"kairos-web"`, y el diff de `package-lock.json` son solo sus dos líneas
     de nombre;
   - `public/sw.js` usa `kairos-offline-v2`, `PresetPicker.tsx` usa `kairos:focus-custom` y el link
     de la guía es `https://github.com/ArielBailon/kairos-web/blob/master/docs/activitywatch.md`;
   - `kairos-rules.ts` y la cookie `db_session` no cambian;
   - pasan los tests de `src/lib/activitywatch/` y de `src/lib/focus/`.
2. [x] Cambiar el nombre en los documentos y borrar el logo antiguo.
   **Done when:**
   - este comando solo encuentra la regla de `src/lib/activitywatch/kairos-rules.ts`:

     ```bash
     git grep -niE 'daily[-_ ]?blocks|depth[-_ ]?30' -- . ':!blueprint/history' ':!blueprint/build-plan.md' ':!blueprint/context/decisions.md' ':!blueprint/context/current-feature.md'
     ```

   - `assets/brand/depth30-official.png` ya no existe y nada del repo lo usaba;
   - `.impeccable/design.json` sigue siendo JSON válido;
   - `blueprint/context/project-overview.md` sigue por debajo de 20 000 bytes;
   - `git diff --stat` solo muestra los archivos de esta spec, sin cambios de fin de línea;
   - pasan `npm test`, `npm run lint` y `npm run build`;
   - no hay ningún push: `origin/master` sigue en `c6d4ec8`.

## Files / areas

Los archivos de las dos tablas de "In scope". No se crean ni se renombran archivos; solo
se borra el logo antiguo.

## Data / contracts

- **Base de datos y API:** sin cambios. Android no se ve afectado.
- **`localStorage`:** los minutos guardados del preset Personalizado no se copian a la clave nueva,
  como dice el plan. La primera vez sale 25/5 y desde ahí se recuerda lo que elijas. La clave
  antigua queda en el navegador sin uso.
- **Service worker:** al activarse, ya borra toda caché que no sea la suya, así que la antigua
  desaparece sola. `offline.html` no cambia.
- **Link a la guía:** da 404 hasta que la 51b renombre el repo en GitHub. Producción no lo nota,
  porque nada se publica antes. La 51b tiene que estar hecha antes del push.

## Testing

- No hay lógica nueva, así que no hay tests nuevos. `titles.test.ts` cambia solo sus datos de
  ejemplo y comprueba lo mismo.
- La comprobación principal es la búsqueda del paso 2.
- Punto de partida, con el código actual: `npm test` pasa (1151) y `npm run lint` también.
- A mano, opcional: en Hoy, abrir el foco Personalizado (25/5), poner otros minutos, empezar y ver
  que se recuerdan la próxima vez. Empezar un foco escribe en tus datos reales.

## Notes for the AI

- Conserva el fin de línea de cada archivo: `DESIGN.md`, `PRODUCT.md` y `docs/mobile-plan.md` usan
  CRLF.
- Edita `package-lock.json` a mano; `npm install` podría cambiar más líneas.
- En `titles.test.ts` cambia también los valores esperados, no solo las entradas.
- No corras `/overview` dentro de esta feature.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":6852,"specSha256":"7cb87e2cec3c37e1f2c3fd3aeecb676411c70394a98155aa44ba8e09f3ead585","branch":"refs/heads/feature/nombre-dentro-del-repo","head":"b88d98ca997e627157b196eb1a8ff75bb684ffc7","baseRef":"refs/heads/master","baseCommit":"b88d98ca997e627157b196eb1a8ff75bb684ffc7","sourceTree":"48dbdec5888e08d5d44d5afd01933c62acedce9e","landing":"local-merge","absentOptional":[]} -->
