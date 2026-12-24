# Kairos

Planificador personal de un solo usuario. Divide el día en bloques de 30
minutos, cada uno con una actividad, una etiqueta opcional y una casilla de
hecho, y guarda un historial de cada día que ya no se puede editar. Encima
añade el registro de entrenos con un motor de progresión, sesiones de foco
Pomodoro, notificaciones y el tiempo de uso de ActivityWatch. La sección
Biblioteca guarda tres listas: Libros, Entertainment (series, películas, anime y
manga) y Resources (links).

Una contraseña protege todo. El mismo backend sirve esta web y la app Android
nativa (repo aparte `kairos-android`); el contrato entre los dos está en
[`docs/mobile-api.md`](docs/mobile-api.md).

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Prisma 7 con
PostgreSQL, Zod y Vitest. Se despliega en Vercel; los avisos diferidos usan
Upstash QStash y las notificaciones, Web Push.

## Arrancar en local

1. Copia `.env.example` a `.env` y rellena las variables. Cada una explica
   para qué sirve y cómo generarla; sin `APP_PASSWORD_HASH` y `SESSION_SECRET`
   no se puede entrar.
2. `npm install` (también genera el cliente de Prisma).
3. Aplica las migraciones: `npx prisma migrate deploy --config prisma7.config.ts`.
4. `npm run dev` y abre http://localhost:3000.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm test` | Tests (Vitest, una pasada) |
| `npm run test:watch` | Tests en modo watch |
| `npm run vercel-build` | `prisma migrate deploy` y luego `next build` (lo usa Vercel) |
| `npm run auth:hash` | Imprime un `APP_PASSWORD_HASH` para una contraseña leída de stdin |
| `npm run push:vapid` | Imprime un par `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` |

## Documentación

- [`docs/mobile-api.md`](docs/mobile-api.md): la API que usa la app Android.
- [`docs/fitness-api.md`](docs/fitness-api.md): la API de lectura de fitness.
- [`docs/activitywatch.md`](docs/activitywatch.md): el tiempo de uso del PC.
- [`blueprint/`](blueprint/): planes, contexto e historial del proyecto.
