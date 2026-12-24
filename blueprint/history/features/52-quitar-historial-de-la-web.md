# Feature: Quitar Historial de la web

**From build-plan:** feature 52
**Build attempt:** 1
**Branch:** `feature/quitar-historial-de-la-web`
**Status:** verified

## Goal

La web deja de tener la pantalla Historial: salen `/historial`, su pestaña y el
código que solo existía para ella. Los datos, la API y la app Android quedan
igual.

## Requirements

Del build plan (52), palabra por palabra:

> Quitar Historial de la web - salen `/historial`, su pestaña y los
> componentes que solo usa esa página. Se conservan `GET /api/days`,
> `GET /api/days/[date]`, las métricas de foco que sirven y todos los
> datos; Android los sigue usando. Los días pasados se siguen cerrando
> solos al abrir Hoy. El Historial de entrenos dentro de Fitness no cambia.

De `decisions.md`:

- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).

## In scope

- Borrar `src/app/historial/` y `src/components/historial/` (`FocusCard`,
  `HistoryDatePicker`).
- Quitar la pestaña: la barra queda en Hoy · Winter Arc · Fitness · Más, con
  cuatro columnas.
- Quitar lo que solo servía para ver un día pasado en el panel "Tiempo de uso".
  Hoy solo muestra ese panel para el día de hoy, así que esas ramas quedan
  inalcanzables.
- Poner al día los textos vivos que describen la barra o la página: `DESIGN.md`,
  `.impeccable/design.json`, la descripción de `GET /api/days` en `/docs` y los
  comentarios del código tocado.

## Out of scope

- Cualquier cambio en `src/app/api/`, `prisma/` o los datos.
- `/fitness/history`, `/fitness/history/[id]` y la pestaña "Historial" de
  Fitness.
- Winter Arc (53) y Biblioteca (54), incluida la barra final.
- Una redirección desde `/historial`: el plan pide quitarla, así que la ruta
  responde el 404 normal de Next.
- `docs/mobile-api.md` y `docs/mobile-plan.md`: su "Historial" es la pantalla de
  Android, que sigue.
- `blueprint/project-plan.md` (es del usuario) y `project-overview.md` (lo genera
  `/overview`).
- El push a `origin`.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

## Build steps

- [x] **1. Quitar la página y su pestaña.**
  - En `src/lib/navigation.ts`, quitar `"historial"` de `TabKey`, de `TABS` y de
    `activeTab`; el ejemplo `"/historialx"` del comentario pasa a `"/fitnessx"`.
  - En `src/components/layout/NavBar.tsx`, quitar el ícono y pasar `grid-cols-5`
    a `grid-cols-4`.
  - Borrar `src/app/historial/` y `src/components/historial/`.
  - En `src/lib/daily-plan.ts`, `getDayPlan` pierde el `export`: solo la usa ese
    archivo. `closePastPlans` y `loadDay` no cambian.
  - En `src/app/page.tsx`, corregir el comentario "past days belong to history":
    un día pasado sigue redirigiendo a `/`.
  - Actualizar `src/lib/navigation.test.ts` primero y verlo fallar.
  - **Done when:** los tests prueban que `TABS` es exactamente `Hoy`,
    `Winter Arc`, `Fitness`, `Más`, que `activeTab("/historial")` es `null` y que
    `/fitness/history/12` sigue en `fitness`; la salida de `npm run build` no
    lista `/historial` y sí `/fitness/history` y `/fitness/history/[id]`; y
    `loadDay`, que usan Hoy y `GET /api/days/[date]`, sigue llamando a
    `closePastPlans(today)`.
- [x] **2. Quitar del panel "Tiempo de uso" lo que era de días pasados.**
  - `UsagePanel` pierde `todayKey`, `inRange` y el mensaje "El uso del celular
    solo se ve de hoy y los 7 días anteriores."; `src/app/page.tsx` deja de
    pasar `todayKey`.
  - `usePhoneDay` pierde `isToday`: lee cada minuto mientras está `enabled`, como
    ya hace hoy. Ajustar su comentario.
  - Quitar `isUsageDay` y sus tests de `src/lib/usage/phone.ts` y
    `phone.test.ts`, con `DAY_MS` si queda sin uso. `USAGE_WINDOW_DAYS` se queda:
    la usa la validación de la API.
  - `useDaySummary` no cambia: su rama de día terminado aún sirve si Hoy queda
    abierto al pasar la medianoche.
  - **Done when:** `git grep -nE "isUsageDay|inRange" -- src` no encuentra nada,
    `npm run build` pasa los tipos y las pestañas PC y Celular de Hoy conservan
    sus estados de carga, error con "Reintentar", sin datos y con datos.
- [x] **3. Poner al día los textos vivos.**
  - `DESIGN.md` › Navigation: cuatro pestañas (Hoy, Winter Arc, Fitness, Más).
  - `.impeccable/design.json`: quitar esa pestaña del ejemplo de la barra, su
    descripción pasa a cuatro y el CSS a `repeat(4,…)`. El control de Fitness no
    cambia.
  - `src/lib/openapi/days.ts`: "Lo usa Historial." pasa a "Lo usa el Historial de
    la app Android."
  - **Done when:** `.impeccable/design.json` sigue siendo JSON válido; una
    búsqueda de "historial" en `src`, `DESIGN.md` y `.impeccable` solo da el
    Historial de Fitness, el texto de `/docs` sobre Android y el test de
    `activeTab("/historial")`; y pasan `npm test`, `npm run lint` y
    `npm run build`.

## Files / areas

| Archivo | Cambio |
|---|---|
| `src/app/historial/page.tsx`, `src/components/historial/*` | se borran |
| `src/lib/navigation.ts`, `navigation.test.ts` | sin la pestaña |
| `src/components/layout/NavBar.tsx` | sin el ícono, cuatro columnas |
| `src/lib/daily-plan.ts` | `getDayPlan` sin `export` |
| `src/app/page.tsx` | comentario y prop de `UsagePanel` |
| `src/components/usage/UsagePanel.tsx`, `usePhoneDay.ts` | solo el día de hoy |
| `src/lib/usage/phone.ts`, `phone.test.ts` | sin `isUsageDay` |
| `src/lib/openapi/days.ts`, `DESIGN.md`, `.impeccable/design.json` | textos |

## Data / contracts

- Sin migración y sin borrar datos.
- `GET /api/days`, `GET /api/days/[date]` y sus respuestas no cambian, tampoco
  `focusSessions`. `git diff` sobre `src/app/api` y `prisma` queda vacío.
- `src/lib/focus/metrics.ts` no cambia: `summarizeFocus` la usa
  `summarizeByDay` y las demás las usa Winter Arc. La 53 decide qué sobra.
- `GET /api/usage/days/[date]` sigue sirviendo hoy y los 7 días anteriores.
- `/historial` sin sesión sigue yendo a `/login`, como cualquier ruta; con sesión
  da 404.

## Testing

- `src/lib/navigation.test.ts`: las cuatro pestañas en orden, `/historial` sin
  pestaña y las direcciones de `navDirection` con pestañas que quedan.
- `src/lib/usage/phone.test.ts`: solo sale el bloque de `isUsageDay`.
- Al final, `npm test`, `npm run lint` y `npm run build`.
- No hay comando de tests de navegador. A mano, en Hoy: la barra con cuatro
  pestañas en el celular y en la PC, y el panel "Tiempo de uso" en la PC.

## Notes for the AI

- Varios archivos tocados son CRLF (`navigation.ts`, `NavBar.tsx`,
  `UsagePanel.tsx`, `page.tsx`, `days.ts`, `DESIGN.md`): conservar el fin de
  línea de cada uno.
- Los tests nunca tocan la base: es la de producción.
- No dejar una redirección, una página de aviso ni código comentado.
- Commits y PR sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":6956,"specSha256":"72262ce87a2c8fbc423ca9c4a2aa5fe0c810226292c2bdedb54a7ed3ad2c2017","branch":"refs/heads/feature/quitar-historial-de-la-web","head":"0db67c2d3cd1d916494b4f7f542f5986c82ad5a2","baseRef":"refs/heads/master","baseCommit":"0db67c2d3cd1d916494b4f7f542f5986c82ad5a2","sourceTree":"745230619ae694cf5f4eefec7ac6b801d59fdfc1","landing":"local-merge","absentOptional":[]} -->
