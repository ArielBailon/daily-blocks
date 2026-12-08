# Fix: Respuesta rápida en móvil

**Type:** Fix
**Status:** verified
**Branch:** fix/respuesta-rapida-en-movil

## The problem

En la PWA del móvil, cambiar de pestaña y tocar controles se siente lento. La causa
no es el bundle (las dependencias son mínimas), sino la red, el servidor y algunos
re-renders:

1. **Sin prefetch ni feedback al navegar.** Todas las páginas son `force-dynamic`
   y no existe ningún `loading.tsx`. Sin un loading boundary, Next 16 no hace
   prefetch de las rutas dinámicas
   (`node_modules/next/dist/docs/01-app/02-guides/prefetching.md`). Al tocar una
   pestaña, la vista anterior se queda congelada hasta que el servidor genera la
   página completa. Además, `src/app/fitness/layout.tsx` espera una consulta
   (sesión en curso) antes de pintar las pestañas de Fitness.
2. **Consultas en serie en el servidor.**
   - `src/app/layout.tsx` lee `getAppearance()` dos veces por documento
     (`generateViewport` y `RootLayout`).
   - `closePastPlans()` hace un UPDATE antes de cualquier lectura en `/`,
     `/historial` y `/winter-arc`, aunque solo cambia algo una vez al día.
   - `/winter-arc` encadena cierre → planes del reto → sesiones de foco.
     `/historial` encadena cierre → plan → foco. `/fitness/workout` encadena
     sesión activa → catálogo o rutina.
3. **La pantalla de entreno se repinta entera por segundo.** El reloj de la sesión
   (`useElapsed`, 1 s) y el timer de descanso (`useRestTimer`, intervalo de 250 ms)
   viven en `ActiveWorkout`. Cada tic vuelve a renderizar toda la pantalla y todas
   las `ExerciseCard`, justo mientras se escriben series.
4. **Botones de foco desactivados al abrir Hoy.** `FocusProvider` pide
   `/api/focus/active` después de hidratar. Hasta que responde, todos los ▶ de
   `BlockRow` están desactivados (`disabled={!loaded …}`).
5. **Conexiones a la base que se cierran enseguida.** El pool de `pg` que usa
   `src/lib/prisma.ts` cierra cada conexión tras 10 s sin uso (valor por
   defecto). Medido en local contra Prisma Postgres, Hoy tarda unos 310 ms con
   el pool caliente y entre 820 y 1400 ms tras 12 s de inactividad, igual en
   `master` que en esta rama. En el uso real la app se abre tras minutos sin
   actividad, así que casi siempre se paga la reconexión.
6. **El toque no se siente nativo.**
   - La barra inferior y el segmentado de Fitness solo marcan la pestaña cuando
     cambia `usePathname`, es decir, cuando el servidor ya respondió.
   - Los botones tienen `hover:` pero no `active:`.
   - En iOS, el input de actividad de `BlockRow` (`text-[15px]`) y su selector de
     etiqueta (`text-[11px]`) provocan zoom automático al enfocarlos, porque Safari
     amplía cualquier campo de menos de 16 px.

## The fix

Repara cada causa en su sitio, sin dependencias nuevas, sin configuración nueva y
sin cambiar contratos de API ni el esquema.

- **Loading boundaries.** Un esqueleto compartido (`ScreenSkeleton`: cabecera de
  una línea más filas de 44 px y líneas finas, mismas medidas que las pantallas
  Esencial, sin animaciones) usado por `src/app/loading.tsx` y
  `src/app/fitness/loading.tsx`. En el layout de Fitness, la consulta de sesión en
  curso pasa a un componente asíncrono dentro de `<Suspense>`, con fallback
  `FitnessTabs sessionActive={false}`, para que las pestañas se pinten sin
  esperar.
- **Servidor.**
  - `getAppearance` envuelto en `cache()` de React: una sola consulta por petición.
  - `closePastPlans` recuerda en memoria del proceso el último día cerrado. Solo
    lo marca después de un UPDATE exitoso, así que un fallo se reintenta en la
    siguiente petición.
  - `closePastPlans` corre en paralelo con las lecturas. Es seguro porque ninguna
    página lee `closed`: solo lo leen las rutas de escritura.
  - Winter Arc carga el foco desde el lunes de la semana de `ARC_START` (un rango
    fijo), así que no depende del resumen y va en el mismo `Promise.all`.
  - Historial y Rutina leen en paralelo.
- **Entreno.** El bloque de reloj, series y hora estimada de salida pasa a un
  componente hoja con su propio tic. El conteo de series sigue llegando por props.
  `useRestTimer` deja de repintar cada 250 ms:
  - Detecta el final con un `setTimeout` hasta `endsAtMs`.
  - Expone `endsAtMs` y `offsetMs`.
  - `RestTimerBar` hace su propio tic visual.
  - Se conservan intactos los avisos (`notifyPhaseEnd`, `showRestNotification`)
    y el límite `MAX_LATE_ALERT_MS`.
- **Foco en Hoy.** La página lee la sesión activa en el servidor (mismo
  `getActiveSession()` que usa `/api/focus/active`) dentro de su `Promise.all` y
  se la pasa a `FocusProvider` como estado inicial, con `loaded` en `true`. La
  recarga al montar se mantiene, porque corrige el desfase de reloj (`offsetMs`)
  con una medición fresca.
- **Pool de conexiones.** `PrismaPg` recibe `idleTimeoutMillis` de 5 minutos,
  para que una instancia caliente reutilice sus conexiones entre usos
  espaciados, y `allowExitOnIdle`, para que un script que importe el cliente
  pueda terminar sin esperar ese tiempo. Si el servidor de la base cierra
  antes una conexión inactiva, `pg` la descarta y abre otra, igual que hoy.
- **Toque.**
  - Pestaña marcada al instante en `NavBar` y `FitnessTabs`: estado `tapped` que
    se descarta cuando cambia la ruta (mismo patrón que `seenMark` en `BlockRow`).
  - Estados `active:` en las clases compartidas de botón y en las pestañas.
  - `-webkit-tap-highlight-color: transparent` y `touch-action: manipulation` en
    `globals.css`.
  - Input de actividad a 16 px.
  - Selector de etiqueta: un texto visible de 11 px con un `<select>`
    transparente de 16 px encima. Mantiene su `aria-label` y el foco visible
    actual.

**No debe romper:**
- El guardado en cola y la reversión de `BlockRow`.
- El cierre de días pasados (las rutas de escritura siguen rechazando planes
  cerrados).
- Las alertas de foco y de descanso.
- La sincronización de marcas de foco.
- El redirect de `/login` del proxy.
- El layout sin saltos: el esqueleto tiene las mismas medidas que el contenido.

**Fuera de alcance:**
- Animaciones y transiciones (feature 40).
- Cache Components y Partial Prefetching.
- `staleTimes`: con el estado inicial que usa `BlockRow` mostraría bloques
  desactualizados.
- Optimizar `loadTopPRs`.
- Service worker.
- Pooler de conexiones: para un solo usuario no reduce latencia y añadiría una
  segunda URL de base.

## Build steps

1. [x] **Loading boundaries y layout de Fitness.** `ScreenSkeleton` en
   `src/components/layout/`, `src/app/loading.tsx`, `src/app/fitness/loading.tsx`
   y el layout de Fitness con la consulta de sesión dentro de `<Suspense>`.
   - Done when: con `npm run build && npm run start`, al tocar cualquier pestaña el
     esqueleto aparece al instante.
   - Done when: en Fitness, las pestañas superiores se pintan antes que el
     contenido y el punto verde aparece cuando hay una sesión en curso.
   - Done when: `npm run lint` pasa.
2. [x] **Menos viajes al servidor.** `cache()` en `getAppearance`, memo diario en
   `closePastPlans` y `Promise.all` en `/`, `/historial`, `/winter-arc` y
   `/fitness/workout`. El rango de foco del reto es un helper puro en
   `src/lib/arc/view.ts` con test en `view.test.ts`.
   - Done when: `npm test` pasa, incluido el test del rango.
   - Done when: Winter Arc muestra el mismo foco semanal que antes en la primera
     semana del reto.
   - Done when: un día pasado sigue rechazando la edición de sus bloques, con la
     misma respuesta que la API da hoy.
3. [x] **Relojes del entreno aislados.** Componente hoja para el reloj y la hora
   de salida. `useRestTimer` con fin por timeout. Tic visual dentro de
   `RestTimerBar`.
   - Done when: en una sesión en curso, React DevTools (Highlight updates)
     muestra que el tic solo repinta el reloj y la barra de descanso, no las
     `ExerciseCard`.
   - Done when: el descanso termina, suena y notifica igual que antes, y +30 s y
     Saltar siguen funcionando.
4. [x] **Foco precargado en Hoy.** `getActiveSession()` en el `Promise.all` de la
   página y `initialSession` en `FocusProvider`.
   - Done when: al abrir Hoy, los ▶ están activos desde el primer pintado si no
     hay sesión. Con una sesión en curso, la FocusBar aparece sin parpadeo y la
     cuenta atrás es correcta tras la recarga de montaje.
5. [x] **Toque nativo.** Pestaña tocada marcada al instante en `NavBar` y
   `FitnessTabs`, estados `active:`, reglas táctiles en `globals.css`, input a
   16 px y selector de etiqueta superpuesto.
   - Done when: en el móvil, tocar una pestaña la ilumina en el mismo frame.
   - Done when: en iPhone, tocar la actividad o la etiqueta de un bloque no hace
     zoom.
   - Done when: el selector se sigue abriendo con su lista nativa y se puede
     manejar con teclado en el escritorio.
6. [x] **Pool de conexiones.** `idleTimeoutMillis` (5 min) y `allowExitOnIdle`
   en `src/lib/prisma.ts`.
   - Done when: una medición local de la misma consulta, con el pool caliente
     y tras 12 s de inactividad, ya no muestra el salto de reconexión.
   - Done when: `npm test` y `npm run build` pasan.

## Verify

- `npm run lint`, `npm test` y `npm run build` pasan.
- Con `npm run build && npm run start` (el prefetch solo ocurre en producción),
  en el móvil o con la emulación móvil de DevTools:
  - Cada pestaña responde al toque con la pestaña marcada y el esqueleto al
    instante.
  - El contenido llega sin saltos de layout.
  - Editar, marcar y etiquetar bloques sigue guardando.
  - Una sesión de foco y un entreno con descanso se comportan igual que antes.
- **Tú, fuera del código:** en Vercel → Settings → Functions, la región debe
  coincidir con la de tu base de Prisma Postgres (por ejemplo, `iad1` con
  `us-east-1`, o `fra1` con `eu-central-1`). Si no coinciden, cada consulta suma
  la distancia entre ambas.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":10097,"specSha256":"10176ef84b4b00168d0591a57a380cae1740f064ef049eb69a87a8c21bc41987","branch":"refs/heads/fix/respuesta-rapida-en-movil","head":"952ff27ad2f0b45f883782a18e8420d4b326fdc5","baseRef":"refs/heads/master","baseCommit":"952ff27ad2f0b45f883782a18e8420d4b326fdc5","sourceTree":"2c1e0b084092f56c474a91d267ecee0fbf7e8a99","absentOptional":[]} -->
