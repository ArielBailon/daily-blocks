# Fix: Poner al día el contrato de la API móvil

**Type:** Fix
**Status:** verified
**Branch:** fix/poner-al-dia-el-contrato-de-la-api-movil

## El problema

`docs/mobile-api.md` es el contrato entre este backend y la app Android, pero no describe lo que usa
la versión 1.5:

- **Falta Biblioteca:** la 1.5 usa 12 endpoints de `/api/library/*` (`LibraryApi.kt` en
  `kairos-android`) y el documento no tiene ninguno. Solo están en `/docs`.
- **`GET /api/days` tiene un uso que ya no existe:** la línea 970 dice «Días pasados (y cualquier
  rango) para Historial», pero la 1.5 quitó esa pantalla y no llama a la ruta. La ruta sigue viva: la
  usa el foco de la web (`src/components/focus/FocusProvider.tsx:93`) y la abre `API_READ_TOKEN`.
- **`/docs` repite el error:** `src/lib/openapi/days.ts:92` dice «Lo usa el Historial de la app
  Android.».

## Requisitos

De `blueprint/context/decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [54b] Opinión de Entertainment: hasta 2000 caracteres y siempre visible completa en la lista. Propuesta de la spec, aprobada al ejecutar `/implement` sin cambios (2026-12-23).
- [54c] Resources, propuestas de la spec, aprobadas al ejecutar `/implement` sin cambios: se guarda con el botón «Añadir», no al elegir el tipo; un link sin `http://` o `https://` se rechaza, no se completa; hasta 2048 caracteres; se permiten links repetidos (2026-12-24).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).

## El arreglo

**Suposiciones, corrígelas si no es así:**

- `GET /api/days` se queda en el documento como referencia, marcada como no usada por Android. No se
  borra, porque la ruta y su respuesta no cambian.
- La frase de `/docs` entra en este fix: es la misma afirmación falsa.

**`docs/mobile-api.md`:**

- Sección nueva `## Biblioteca`, después de Foco, y su línea en el índice. Mismo formato que las
  demás: ejemplo JSON, campos con sus límites, status y mensajes exactos.
- Lo común a las tres listas se escribe una vez: orden del más antiguo al más nuevo; `POST` responde
  `201` con la fila; `PATCH` acepta cualquier subconjunto con al menos un campo y responde `200` con
  la fila; `DELETE` responde `200 { "ok": true }`; repetir un `POST` crea otra fila.
- Una tabla relaciona cada clave de tipo con su nombre en pantalla.
- `## Historial` pasa a `## Días pasados`, también en el índice. El texto de `GET /api/days` dice que
  Android no la usa desde la 1.5 y quién la usa ahora. Parámetros, respuesta y errores no cambian.

**`src/lib/openapi/days.ts`:** la descripción de `GET /api/days` queda en «Los días con plan de
cualquier rango, pasados o no.».

**No debe romper:** ninguna ruta, validación ni respuesta. Solo cambian textos.

**Fuera de alcance:**

- `docs/mobile-plan.md`: es el plan del 2026-12-10, un registro de lo que se decidió entonces.
- El repo `kairos-android`, el push a `origin`, F-14 y F-46.

## Pasos

1. [x] Añadir Biblioteca y corregir `GET /api/days` en `docs/mobile-api.md` y en `/docs`.
   **Hecho cuando:**
   - los 12 pares de método y ruta de `LibraryApi.kt` tienen su encabezado en el documento;
   - las claves son `SERIES`, `MOVIE`, `ANIME`, `MANGA`, `OTHER` (Serie, Película, Anime, Manga,
     Otro) y `STUDY`, `GUIDE`, `ARTICLE`, `OTHER` (Estudio, Guía, Artículo, Otro);
   - los límites son rating entero de 0 a 10 o `null`, título y autor hasta 200 caracteres, opinión
     hasta 2000 y link hasta 2048;
   - el documento dice que un link sin `http://` o `https://` se rechaza, no se completa, y que se
     permiten links repetidos;
   - cada mensaje de error de las rutas y validaciones de Biblioteca aparece tal cual;
   - ni el documento ni `src/lib/openapi/days.ts` dicen que Android usa `GET /api/days`, y los
     enlaces del índice llevan a secciones que existen.

## Verificar

- Un script temporal, fuera del repo, compara el documento con `LibraryApi.kt`, con los mensajes de
  `src/app/api/library/**`, `src/lib/validation/library.ts` y `src/lib/library/link.ts`, y revisa los
  enlaces del índice. Falla con el documento actual y pasa con el nuevo.
- `npm test` y `npm run lint` en verde. No hace falta un test nuevo: no cambia ninguna lógica.
- Tú: lee la sección Biblioteca del documento y la descripción de `GET /api/days` en `/docs`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4619,"specSha256":"1245d91247a03fc317f4e32353ed787dfe083d821305daf9a997ad5eb636ea42","branch":"refs/heads/fix/poner-al-dia-el-contrato-de-la-api-movil","head":"792f2d7c74329f970f393f95e24cf5b29ea14578","baseRef":"refs/heads/master","baseCommit":"792f2d7c74329f970f393f95e24cf5b29ea14578","sourceTree":"2d5bed7354db294ddaf753e4cc73d0163a4fde06","landing":"local-merge","absentOptional":[]} -->
