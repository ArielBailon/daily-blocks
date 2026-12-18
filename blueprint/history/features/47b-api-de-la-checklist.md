# Feature: API de la checklist

**From build-plan:** feature 47b
**Build attempt:** 1
**Branch:** feature/api-de-la-checklist
**Status:** verified

## Goal

Dar a la web y a Android dos rutas para la checklist de entrada y salida de
una sesión: una que devuelve la definición del tipo de sesión con lo marcado,
y otra que marca o desmarca un ítem por su id. Así los clientes dejan de
depender de posiciones (base de 47c y de la migración de Android) y el
contrato queda escrito en `docs/mobile-api.md`.

## Requirements

Del build-plan (47b): «API de la checklist - `GET` y `PUT
/api/fitness/sessions/[id]/checklist` (definición + marcado, marcar o
desmarcar un ítem); contrato en `docs/mobile-api.md`.»

Decisiones registradas que aplican (copiadas de `decisions.md`):

- [47] «API: endpoints para obtener la checklist de una sesión (definición + estado marcado) y para marcar/desmarcar un ítem. Documenta el contrato (rutas, payloads, respuestas) en un archivo del repo, porque lo consumirá la app móvil.»
- [47] «Contenido como datos, no hardcodeado en componentes: una definición por tipo de sesión con dos listas (entrada y salida). Cada ítem tiene id estable, título corto y una descripción con los ejercicios que lo componen. Usa un seed o archivo de configuración para poder editarlo sin migrar.»
- [47] La checklist solo se marca en sesiones en curso, igual que el resto del autoguardado: «sí».
- [47] Compatibilidad con Android: `warmup`/`cooldown` y `warmupChecked`/`cooldownChecked` de `SessionDto` y `PATCH` se siguen sirviendo, calculados desde los ids, para no romper la app actual mientras migra a los endpoints nuevos: «sí».

## In scope

- `GET /api/fitness/sessions/[id]/checklist`: la checklist del tipo de sesión
  (desde `gym-checklist.ts`) con `checked` por ítem, en cualquier estado de
  la sesión.
- `PUT /api/fitness/sessions/[id]/checklist`: marca o desmarca un ítem por
  id, solo en sesiones `IN_PROGRESS`; responde la checklist completa.
- Funciones de servicio y validación del cuerpo, con tests.
- Sección nueva en `docs/mobile-api.md` (índice incluido) y la nota de
  `SessionDto` que hoy dice que estos endpoints "llegan en 47b".

## Out of scope

- Cambiar la UI de Workout o el autoguardado web para usar estas rutas (47c).
- Historial e indicador semanal (47d).
- Quitar o cambiar `warmupChecked`/`cooldownChecked` del `PATCH` o de
  `SessionDto`: siguen igual (decisión de compatibilidad).
- Marcar varios ítems de una vez o reemplazar una lista entera por ids.
- Cerrar F-24: estas rutas son su arreglo, pero el finding sigue abierto
  hasta que la web (47c) y Android dejen de mandar posiciones.

## Build loop

`workflow.stepReview` es `feature`: los pasos se encadenan sin parar y al
final hay un único paquete de revisión. `workflow.checkpointCommits` está
`disabled`: no hay commits por paso. `/complete` hace el commit final. No hay
migración.

## Build steps

- [x] **1. Servicio y validación.**
      - `src/lib/validation/fitness.ts`: `checklistItemInput`, un objeto
        estricto `{ list, itemId, checked }`:
        - `list`: `"entrada" | "salida"`, mensaje
          `La lista debe ser entrada o salida`.
        - `itemId`: texto de 1 a 100 caracteres, mensaje
          `El ítem debe ser un texto`.
        - `checked`: boolean, mensaje `Marcado debe ser verdadero o falso`.
      - `src/lib/fitness/sessions.ts`:
        - `type ChecklistDto` (forma en Data / contracts) y
          `loadChecklist(id): Promise<ChecklistDto | null>` (`null` si la
          sesión no existe).
        - `setChecklistItem(id, input)`: en una transacción con
          `lockSession` y `TX_OPTIONS`, lee estado, tipo y marcas; rechaza
          `not-found`, `closed` (no `IN_PROGRESS`) o `invalid` (el id no está
          en esa lista del tipo de sesión, incluida una sesión sin día de
          rutina); guarda la lista nueva y devuelve
          `{ ok: true, checklist }`.
        - Lista nueva = ítems de la lista actual, en su orden, que quedan
          marcados (el pedido con `checked`, el resto según lo guardado). Los
          ids guardados que ya no están en la lista se descartan. Marcar lo
          ya marcado o desmarcar lo ya desmarcado deja lo mismo
          (idempotente).
      - Tests del servicio en `src/lib/fitness/sessions.test.ts` (ampliando
        el mock con `entryChecked`/`exitChecked`) y del esquema en
        `src/lib/validation/fitness.test.ts`.

      *Done when:* `npx vitest run src/lib/fitness src/lib/validation` pasa
      y comprueba:
      - `loadChecklist` de una sesión push con `entryChecked:
        ["tijeras-brazos"]` devuelve `entrada` con 4 ítems y solo
        `tijeras-brazos` en `checked: true`, y `salida` con 3 sin marcar;
        `null` cuando no existe.
      - `setChecklistItem` marca `rotacion-interna` y guarda
        `entryChecked: ["tijeras-brazos", "rotacion-interna"]` (orden de la
        lista); desmarcar `tijeras-brazos` guarda `["rotacion-interna"]`;
        repetir una marca no cambia nada; un id viejo guardado (`hombro`)
        desaparece al guardar.
      - Rechaza `closed` en una sesión `COMPLETED` sin escribir, `not-found`
        sin sesión e `invalid` con un id de la otra lista o inexistente.
      - El esquema rechaza `list: "otra"`, `itemId: ""`, `checked: "sí"` y
        campos extra.

- [x] **2. Rutas y contrato.**
      - `src/app/api/fitness/sessions/[id]/checklist/route.ts` con `GET` y
        `PUT`, siguiendo `sessions/[id]/route.ts` (`parseId`, `parseBody`,
        `jsonError`, `force-dynamic`). Errores en Data / contracts.
      - `docs/mobile-api.md`: secciones
        `### GET /api/fitness/sessions/[id]/checklist` y
        `### PUT /api/fitness/sessions/[id]/checklist` después del `PATCH`,
        con ejemplo de respuesta y tabla de errores; la nota de
        `warmupChecked`/`cooldownChecked` en `SessionDto` y en el `PATCH`
        apunta a estas rutas en vez de "llegan en 47b".

      *Done when:* `npm run build` pasa y lista la ruta
      `/api/fitness/sessions/[id]/checklist`; `npm run lint` y `npm test`
      pasan; el documento describe rutas, cuerpo, respuesta y errores
      idénticos a los del código.

## Files / areas

- `src/lib/validation/fitness.ts` y su test - esquema del cuerpo.
- `src/lib/fitness/sessions.ts` - `ChecklistDto`, `loadChecklist`,
  `setChecklistItem`; reutiliza `lockSession`, `TX_OPTIONS` y
  `checklistFor` de `gym-checklist.ts`.
- `src/app/api/fitness/sessions/[id]/checklist/route.ts` - nuevo.
- `src/lib/fitness/sessions.test.ts` - tests del servicio.
- `docs/mobile-api.md` - contrato.

## Data / contracts

Auth: la del proxy, igual que el resto de `/api/fitness/*` (cookie o Bearer de
sesión; sin sesión, 401). No hay tenancy: app de un solo usuario.

`ChecklistDto` (respuesta `200` de `GET` y de `PUT`):

```json
{
  "sessionId": 12,
  "routineDayKey": "push",
  "entrada": [
    { "id": "munecas-codos-antebrazos", "title": "Muñecas + codos + antebrazos", "description": "Rotación de muñeca …", "checked": true },
    { "id": "tijeras-brazos", "title": "Tijeras de brazos", "description": "2×10.", "checked": false }
  ],
  "salida": [
    { "id": "pectoral", "title": "Pectoral en marco de puerta", "description": "1×30 s por lado.", "checked": false }
  ]
}
```

- `routineDayKey`: `null` en una sesión sin día de rutina; entonces
  `entrada` y `salida` son `[]`.
- El orden de los ítems es el del archivo de contenido.

`PUT` cuerpo: `{ "list": "entrada" | "salida", "itemId": "<id>", "checked": true | false }`.

| Ruta | Status | `error` |
|---|---|---|
| GET | 404 | `Sesión no encontrada` (id inválido o inexistente) |
| GET | 500 | `Error al leer la checklist` |
| PUT | 400 | `JSON inválido`, mensajes del esquema, `Ítem inválido para esta sesión` |
| PUT | 404 | `Sesión no encontrada` |
| PUT | 409 | `Esta sesión ya no está en curso.` |
| PUT | 500 | `Error al guardar la checklist` |

Concurrencia: cada `PUT` cambia un solo ítem dentro de una transacción con el
bloqueo de la sesión, así dos toques seguidos no se pisan. Un `PATCH` con
`warmupChecked`/`cooldownChecked` sigue reemplazando la lista entera; la
última escritura gana, como hoy.

## Testing

- Vitest (`npm test`), tests junto al código. El mock de Prisma de
  `sessions.test.ts` ya simula transacción y `$executeRaw`; se amplía con
  las marcas.
- Las rutas no tienen tests en el repo; se cubren por el servicio y por el
  build. No hay comando de tests de navegador.

## Notes for the AI

- No hay comando `Verify` declarado; la alternativa es `npm run build` +
  `npm test` (+ `npm run lint`).
- No tocar `updateDraft` ni el esquema `sessionUpdateInput`.
- Nombres de listas en la API: `entrada`/`salida`, como en
  `gym-checklist.ts`. En la base de datos siguen `entryChecked`/`exitChecked`.
- Mensajes en español; el 409 lleva el punto final igual que en el `PATCH`.
- Leer en `node_modules/next/dist/docs/` lo de route handlers si hace falta
  (`RouteContext<"/api/fitness/sessions/[id]/checklist">`).


<!-- blueprint:completion {"schemaVersion":2,"specBytes":9076,"specSha256":"1af5486670d12a60dfbe4b65d1ad2cce177c50c1ac247a5386f37eb77e4f7e96","branch":"refs/heads/feature/api-de-la-checklist","head":"d50f06817fe3bbf367555738a925aeec14d1c6cc","baseRef":"refs/heads/master","baseCommit":"d50f06817fe3bbf367555738a925aeec14d1c6cc","sourceTree":"fbeef6fc870d1a3eee46ec5089ea4055bb3fca9a","landing":"local-merge","absentOptional":[]} -->
