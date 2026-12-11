# Feature: Contrato docs/mobile-api.md

**From build-plan:** feature 44
**Build attempt:** 1
**Branch:** feature/contrato-docs-mobile-api-md
**Status:** verified

## Goal

Dejar en este repo el contrato que el repo `kairos-android` usa como fuente de
tipos: `docs/mobile-api.md`, con cada endpoint que usa la app Android
(request, response, errores y ejemplos), en el estilo de
`docs/fitness-api.md`. Y darle al servidor una forma de rechazar una versión
de la app demasiado vieja: el cliente manda `X-Client: android/<versionCode>`
y el servidor responde 426 con un mensaje cuando la versión queda por debajo
del mínimo. Referencia: `docs/mobile-plan.md` §1, §2 (tabla de módulos) y §4
(44).

## In scope

- `X-Client: android/<versionCode>` y 426 en las rutas `/api/*`, con el mínimo
  en la variable de entorno `MIN_ANDROID_VERSION_CODE` (sin definir = sin
  control).
- `docs/mobile-api.md` con los endpoints de los módulos de la v1 Android:
  Auth, Hoy, Plantillas, Foco, Historial, Winter Arc, Fitness (entreno,
  resumen, historial, progreso, peso, meta, deload) y Ajustes (apariencia,
  Fitness, notificaciones).
- Las reglas transversales: autenticación con Bearer de sesión (41),
  `X-Client` y 426, forma de los errores, fechas y horas, reglas del entreno
  offline (43) y la regla de compatibilidad (cambios aditivos).
- Tests de la regla de versión.

## Out of scope

- La API del agente (`/api/v1/fitness/*`, ya en `docs/fitness-api.md`),
  `/api/push/*` (Web Push no aplica en Android) y ActivityWatch.
- Cambiar la forma de cualquier endpoint: el documento describe lo que hay.
  Si al escribirlo aparece un bug, se anota como hallazgo para un `/fix`
  aparte, no se arregla aquí.
- Generar tipos o un esquema OpenAPI: los DTOs de Kotlin se escriben a mano
  desde el documento, como dice el plan.
- Configurar `MIN_ANDROID_VERSION_CODE` en Vercel: lo hace el usuario cuando
  publique la primera versión que deba forzar.
- Kairos en la web (45).

## Build loop

`workflow.stepReview: "feature"`: pasos seguidos y un solo paquete de revisión
al final. `checkpointCommits: disabled`: `/complete` crea el commit.
`qualityGates.regular` deja audit, revisión independiente, check y guía en
`manual`. Recomendado: `/check` con `curl` contra `npm run dev` para el 426
(con y sin `MIN_ANDROID_VERSION_CODE`) y para comparar las respuestas de los
`GET` con los ejemplos del documento.

## Build steps

- [x] 1. **`X-Client` y 426.** `src/lib/client-version.ts` (pura, sin Next):
      `parseMinVersion(raw)` (entero ≥ 1 o `null`) y
      `isOutdatedClient(header, minVersion)`: `true` solo si `header` es
      exactamente `android/<entero>` y ese entero es menor que `minVersion`.
      `proxy.ts`, antes de la decisión de acceso y solo para rutas
      `/api/*`, responde 426 con el cuerpo de abajo cuando la versión está
      desactualizada.
      **Done when:** tests de `parseMinVersion` (sin valor, vacío, `"12"`,
      `"0"`, `"abc"`, `"1.5"`) y de `isOutdatedClient` (sin header, sin
      mínimo, menor, igual, mayor, `ios/3`, `android/abc`, `android/`,
      espacios) en verde; `npm run build` compila el proxy.
- [x] 2. **Documento: base, Auth y Fitness.** `docs/mobile-api.md` con
      introducción, Convenciones (Bearer, `X-Client`, 426, errores, fechas,
      horas, compatibilidad), Auth (`login` nativo, `logout`) y Fitness:
      `workout`, `sessions` (`GET` lista, `POST`), `sessions/[id]` (`GET`,
      `PATCH`, `DELETE`), `finish`, `discard`, `rest-timer`, `summary`,
      `dashboard`, `progress`, `bodyweight`, `goal`, `deload` y
      `deload/[id]`, más una sección "Entreno offline" con las reglas de 43.
      Cada endpoint sale de leer su `route.ts`, su esquema en
      `src/lib/validation/` y su DTO.
      **Done when:** cada endpoint de la lista tiene método y ruta, cuerpo o
      parámetros con tipos y límites, respuesta de éxito con ejemplo JSON,
      tabla de errores (status y mensaje exactos del código) y un `curl`.
- [x] 3. **Documento: Hoy, Plantillas, Foco, Historial y Winter Arc.**
      `days/[date]` (`GET`), `generate`, `blocks` (`DELETE`),
      `blocks/[id]` (`PATCH`), `days?from&to`, `presets` (`GET`, `POST`),
      `presets/[id]` (`PATCH`, `DELETE`), `focus/active`, `focus/sessions`
      (`POST`), `focus/sessions/[id]` (`PATCH`) y `arc/stats`.
      **Done when:** el mismo criterio del paso 2 para cada uno.
- [x] 4. **Documento: Ajustes.** `appearance`, `fitness/settings` y
      `notifications/settings` (`GET` y `PUT`), marcando qué campos de
      notificaciones no aplican en Android (los de Web Push).
      **Done when:** el mismo criterio del paso 2; el índice del documento
      lista todas las secciones.
- [x] 5. **Verificación.** `npm run lint`, `npm test` y `npm run build` en
      verde; un repaso final de los 39 pares método/ruta de "Files / areas"
      contra el documento (ninguno falta, ninguno sobra).

## Files / areas

- `src/lib/client-version.ts` (+ test) - nuevo, puro.
- `src/proxy.ts` - el 426 antes de `decideAccess`.
- `docs/mobile-api.md` - nuevo.
- Fuente de verdad que se lee (no se cambia), 29 rutas y 39 pares
  método/ruta:
  - `auth/login` POST, `auth/logout` POST
  - `days` GET, `days/[date]` GET, `days/[date]/generate` POST,
    `days/[date]/blocks` DELETE, `days/[date]/blocks/[id]` PATCH
  - `presets` GET POST, `presets/[id]` PATCH DELETE
  - `focus/active` GET, `focus/sessions` POST, `focus/sessions/[id]` PATCH
  - `arc/stats` GET
  - `fitness/workout` GET, `fitness/dashboard` GET, `fitness/progress` GET,
    `fitness/sessions` GET POST, `fitness/sessions/[id]` GET PATCH DELETE,
    `…/finish` POST, `…/discard` POST, `…/rest-timer` POST,
    `…/summary` GET, `fitness/bodyweight` GET PUT, `fitness/goal` GET PATCH,
    `fitness/deload` POST, `fitness/deload/[id]` DELETE,
    `fitness/settings` GET PUT
  - `appearance` GET PUT, `notifications/settings` GET PUT
  - Esquemas en `src/lib/validation/*.ts`; DTOs en `src/lib/**` (por ejemplo
    `SessionDto`, `FocusSessionDto`, `DayDto`, `SessionSummary`).

## Data / contracts

### `X-Client` y 426

- El cliente Android manda `X-Client: android/<versionCode>` en **todas** las
  peticiones (`versionCode` entero, el de `build.gradle`, que solo sube).
- `MIN_ANDROID_VERSION_CODE`: entero ≥ 1. Sin definir, vacío o inválido = sin
  control (la variable es de compatibilidad, no de seguridad; un valor mal
  escrito no debe dejar a la app fuera).
- Se responde 426 solo si el header es exactamente `android/<entero>` y el
  entero es menor que el mínimo. Sin header (la web, `curl`, el agente),
  header de otra forma o versión igual o mayor: la petición sigue normal.
- El control corre antes de la autenticación, así que también aplica a
  `POST /api/auth/login`: una app vieja ve el mensaje sin poder entrar.
- Solo rutas `/api/*`; las páginas no cambian.
- Cuerpo:

```json
{
  "error": "Esta versión de Kairos ya no es compatible. Instala la última versión.",
  "code": "UPGRADE_REQUIRED",
  "minVersion": 12
}
```

### Errores (para el documento)

- Propios de cada ruta: `{ "error": "<mensaje en español>" }` con el status
  del código. El documento copia los mensajes exactos.
- Sin sesión: 401 `{ "error": "No autorizado", "code": "UNAUTHORIZED" }`
  (proxy). El cliente vuelve a login.
- Versión vieja: 426 de arriba.
- Error inesperado: 500 `{ "error": "<mensaje>" }`.

### Convenciones (para el documento)

- Fechas de calendario `YYYY-MM-DD` del día en America/Guayaquil; el
  servidor decide cuál es hoy (`today`, F-05). Instantes ISO 8601 UTC.
- Pesos en kg; `weightKg: 0` = peso corporal.
- Compatibilidad: todo cambio en `/api/*` es aditivo o conserva la forma
  anterior hasta que las dos apps se actualicen; un campo nuevo nunca rompe
  al cliente (el cliente ignora campos desconocidos).

## Testing

- Vitest junto al código: `client-version.test.ts` para la regla de versión.
- `proxy.ts` es orquestación (sin tests hoy): se comprueba en `/check` con
  `curl` y el header.
- El documento no tiene test automático; su revisión es el paso 5 y el
  `/check` contra el servidor.
- Línea base: 725 tests en verde.

## Notes for the AI

- Next.js de este repo cambia: mira `node_modules/next/dist/docs/` antes de
  tocar `proxy.ts` (es el antiguo middleware).
- Lo puro no importa `next/*` ni Prisma (los tests corren sin ellos).
- El documento describe el código actual, no el plan: copia mensajes de
  error, límites (`min`/`max` de zod) y formas de respuesta del código. Donde
  el código y el plan difieran, manda el código y se avisa en el paquete de
  revisión.
- Estilo de `docs/fitness-api.md`: español, secciones por módulo, tablas
  cortas, ejemplos JSON reales de forma (valores de ejemplo plausibles).
- Ejemplos con `https://<tu-app>` y `$TOKEN`, nunca un dominio o token
  reales.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":8860,"specSha256":"84ca15c8d50014a8fa61792b826d30b0db47e7ec8ffb07a38deb83e3d6e0dea5","branch":"refs/heads/feature/contrato-docs-mobile-api-md","head":"1e30468458f9f7fa5211b5cd1fdcf05fdb422f8a","baseRef":"refs/heads/master","baseCommit":"1e30468458f9f7fa5211b5cd1fdcf05fdb422f8a","sourceTree":"fd8d8bbf96ad51ea638cccaf25228edc9c4e6321","absentOptional":[]} -->
