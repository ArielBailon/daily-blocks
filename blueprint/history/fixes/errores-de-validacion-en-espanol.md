# Fix: Errores de validación en español

**Type:** Fix
**Status:** verified
**Branch:** fix/errores-de-validacion-en-espanol
**Fixes:** F-26

## El problema

`docs/mobile-api.md` promete: «Los mensajes están en español y se pueden mostrar
tal cual.» No siempre se cumple: un campo sin mensaje propio responde con el
texto en inglés de Zod.

- `presetId: 0` al generar un día: «Too small: expected number to be >0».
- También `confirmRemoval`, `copyFromId`, los ids de ejercicio al guardar un
  entreno, un campo desconocido en los ajustes y un cuerpo que no es un objeto.

La petición se rechaza bien; solo falla el idioma. La web y la app mandan valores
válidos ahí, así que hoy no debería verse en pantalla.

## El arreglo

Zod trae su traducción al español. Se activa una sola vez, al arrancar el
servidor, en un archivo nuevo `src/instrumentation.ts`: su función `register()`
llama a `z.config(z.locales.es())`. Next.js la ejecuta antes de atender
peticiones.

- Vale para todos los validadores, también los futuros, sin tocar ninguno.
- Los mensajes escritos a mano tienen prioridad y no cambian.
- El navegador no descarga nada más: ese archivo solo corre en el servidor.

**Suposición:** basta con el texto de Zod, que es correcto pero técnico
(«Demasiado pequeño: se esperaba que número fuera >0»). Escribir a mano cada
mensaje tocaría varios validadores por errores que nadie debería ver.

No cambia: los validadores, los códigos de respuesta, las rutas ni la app Android.

## Pasos

1. [x] Activar el español de Zod al arrancar.
   **Hecho cuando:** `src/instrumentation.test.ts` llama a `register()` y
   comprueba que `presetId: 0` y un cuerpo `null` en `generateDayInput` dan un
   mensaje en español, y que una hora `06:15` sigue dando «Las horas deben
   terminar en :00 o :30»; sin la línea de `z.config` la prueba falla; y pasan
   `npm test`, `npm run lint` y `npm run build`.

## Verificar

- Con la app corriendo, abrir `/docs` y probar
  `POST /api/days/{date}/generate` con la fecha de hoy y el cuerpo
  `{ "startTime": "06:30", "endTime": "23:30", "presetId": 0 }`. Responde `400`
  con el error en español. Se rechaza antes de tocar la base de datos, así que no
  cambia el día.
- Tras `/audit current`, F-26 queda cerrado.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":2286,"specSha256":"95fcc52706c598e67f3d2168c7c5b5f95f3c4d7b50404e1f028d0f02b45f0b45","branch":"refs/heads/fix/errores-de-validacion-en-espanol","head":"efa3630cfbe76898a8b6b06f0d70fde8eed5d26b","baseRef":"refs/heads/master","baseCommit":"efa3630cfbe76898a8b6b06f0d70fde8eed5d26b","sourceTree":"34d879685dda2c4d7030bda289ee6170b6e76821","landing":"local-merge","absentOptional":[]} -->

## Findings

### errores-de-validacion-en-espanol/F-26 [P3] closed - Some rejected bodies answer in English

**File:** src/lib/validation/day.ts:14
**Found:** 2026-12-23 by /audit (scope: current; lens: quality)
**Why it matters:** `docs/mobile-api.md:82` says the messages are in Spanish and
can be shown as they are. Fields without their own message use Zod's English
text: `presetId: 0` answers "Too small: expected number to be >0". The same
happens with `confirmRemoval`, `copyFromId` (`preset.ts:32`), the exercise ids
of `sessionUpdateInput` (`fitness.ts`) and any body that is not an object. The
request is still rejected, and the web only sends valid values there, so only a
bug in a client would show it.
**Suggested fix:** Set Zod's built-in Spanish locale once
(`z.config(z.locales.es())`) where every validator loads it. The messages
written by hand keep priority. Add one test with a `presetId` of 0.
**Resolution:** Fixed 2026-12-23: `src/instrumentation.ts` sets the Spanish locale when the server starts, with a test.
Closed 2026-12-23 by /audit: on a production build, six rejected requests (day, presets, workout, Fitness settings and
appearance) answered 400 in Spanish, and the message written by hand did not change. The repair adds no new defect.
