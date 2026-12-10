# Kairos para Android: plan

> Estado: decisiones tomadas, features 41–45 en el build-plan · 2026-12-10
> Alcance: la app Android nativa de Kairos (hoy daily-blocks / "Depth30"), los
> cambios que necesita el backend de este repo y la identidad visual nueva.

## 1. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Plataforma | **Android nativo en Kotlin + Jetpack Compose.** iOS queda fuera por ahora |
| Web | La app Next.js actual sigue como versión web/escritorio (PWA). Nada se retira |
| Backend | **Se reutiliza el backend de este repo** (Route Handlers + Prisma + Postgres en Vercel), con cambios aditivos |
| Repo | **Repo separado** para el Android. El contrato entre los dos repos es `docs/mobile-api.md` en este repo |
| Notificaciones | **Locales en el teléfono** (alarmas exactas y un foreground service). Sin Firebase ni FCM |
| Offline | **Solo el entreno funciona offline** (cola en Room). El resto es online, con caché de lectura |
| Alcance v1 | **Todos los módulos**: Fitness, Hoy + Foco, Historial, Winter Arc, Ajustes y Plantillas. ActivityWatch sigue solo en la PC |
| Orden | Esqueleto → **Fitness** → Hoy + Foco → Historial + Winter Arc → Ajustes + Plantillas |
| Distribución | **APK firmado**, publicado en GitHub Releases e instalado a mano. Sin Play Store |
| Flujo | **AI Blueprint en los dos repos.** En Android, `stepReview: "every"` (pasos chicos y explicados: poca experiencia con Kotlin y Compose) |
| Nombre | **Kairos**, en Android y en la web |
| Ícono | **Variante afilada** (`docs/brand/kairos-icon.svg`) |
| `applicationId` | **`com.arielbailon.kairos`**; repo `kairos-android` |
| Ambiente | **Android Studio** para el repo Android (sección 6); VS Code sigue para este repo |

## 2. Review de la app actual

Corte al 2026-12-10, rama `master` (`4e56ea8`): features 1–40 construidas,
sin contar la 36 (open source). Hay 55 archivos de test con 613 tests, todos
en verde, y 26 migraciones. No hay nada en curso.

### Módulos y qué significan para el móvil

| Módulo | Features | API para escribir | API para leer | Notas para Android |
|---|---|---|---|---|
| Hoy (bloques, etiquetas, generar, vaciar) | 13, 18, 19 | `POST /api/days/[date]/generate`, `PATCH /api/days/[date]/blocks/[id]`, `DELETE /api/days/[date]/blocks` | `GET /api/days?from&to` (rango) | Falta leer un solo día con su estado (`closed`, sesión activa) |
| Plantillas (presets de Generar día) | — | `POST /api/presets`, `PATCH`/`DELETE /api/presets/[id]` | **falta** | Falta `GET /api/presets` |
| Foco / Pomodoro | 23, 24, 26 | `POST /api/focus/sessions`, `PATCH /api/focus/sessions/[id]` | `GET /api/focus/active` | Completo. El servidor decide los tiempos y el teléfono solo cuenta hacia atrás |
| Historial | 15, 26 | — | `GET /api/days?from&to` | Completo |
| Winter Arc | 20, 21 | — | `GET /api/arc/stats` | Completo |
| Fitness: entreno | 22, 31–34, 37 | `POST /api/fitness/sessions`, `PATCH`/`DELETE …/[id]`, `…/finish`, `…/discard`, `…/rest-timer`, `POST /api/fitness/deload` | `GET /api/fitness/sessions/[id]` | Falta la pantalla Rutina (días y catálogo) y la sesión activa sin conocer su id |
| Fitness: resumen, historial, progreso | 22, 34 | `PUT /api/fitness/bodyweight`, `PATCH /api/fitness/goal` | `GET /api/fitness/sessions` (historial); `/api/v1/fitness/*` (agente) | Faltan el Dashboard, el resumen post-sesión y Progreso como JSON |
| Ajustes | 30b, 35b, 38a | `PUT` en `appearance`, `fitness/settings`, `notifications/settings` | `GET` de los tres | Completo. La parte de Web Push no aplica en Android |
| Auth | 30a | `POST /api/auth/login`, `/logout` | — | Solo cookie; **hay que agregar un token para clientes nativos** |
| Push | 30b, 30c, 35 | `/api/push/*` | — | Web Push con VAPID **no sirve en nativo**; se reemplaza con notificaciones locales |
| ActivityWatch | 27–29 | — | (el navegador lee `localhost:5600`) | **No va al móvil** |

### Qué tan reutilizable es el backend

Bastante. La lógica de negocio vive en funciones puras con tests (`src/lib/`) y
las rutas solo orquestan. Hay tres huecos:

1. **Auth.** `proxy.ts` acepta la cookie de sesión, o el Bearer `API_READ_TOKEN`
   pero solo para `GET` en la API de lectura. El móvil necesita un token de
   sesión propio que sirva en todas las rutas.
2. **Lecturas.** Varias pantallas leen Prisma directo desde el Server Component,
   sin endpoint JSON: Hoy, Rutina/Workout, Dashboard de Fitness, el resumen de
   sesión, Progreso, el estado de deload y Plantillas. Los loaders ya existen;
   falta exponerlos.
3. **Notificaciones.** El servidor programa Web Push con QStash para el
   descanso y los bloques. En Android eso pasa a ser local.

### Hallazgos que afectan al plan

- **F-05 (P2, abierto):** `@db.Date` se guarda como medianoche UTC. Regla para
  el móvil: **el servidor decide la fecha del día**; el teléfono nunca calcula
  ni manda una fecha "de hoy" que el servidor no haya validado.
- **Overview desactualizado:** la navegación todavía no menciona Más y siguen
  las preguntas abiertas sobre Plantillas. Correr `/overview` después de sumar
  las features de este plan.
- **Doble aviso:** el timer de descanso y los bloques hoy mandan Web Push a
  todas las suscripciones. Con la app Android, el PWA del teléfono se
  desinstala (o se desactivan sus notificaciones) para no recibir dos veces
  cada aviso. La PC puede seguir con Web Push.
- **Nombre:** "Depth30" aparece en `src/app/manifest.ts`, `src/app/layout.tsx`
  y en el título por defecto de las notificaciones (`public/sw.js`).

## 3. Arquitectura

```
┌───────────────────────┐        ┌────────────────────────────────┐
│ Kairos web (PWA)      │ cookie │ Backend: Next.js Route Handlers │
│ Next.js, PC y navegador├──────►│ proxy.ts · src/lib (lógica pura)│
│ + ActivityWatch local │        │ Prisma → Postgres (Vercel)      │
└───────────────────────┘        │ QStash → Web Push (solo web)    │
                                 └───────────────▲────────────────┘
┌───────────────────────┐  Bearer de sesión      │
│ Kairos Android        ├────────────────────────┘
│ Kotlin + Compose      │
│ Room (entreno offline)│  Notificaciones locales: AlarmManager +
│                       │  foreground service (sin servidor)
└───────────────────────┘
```

Reglas:

- **El servidor calcula, el teléfono muestra.** Progresión, reglas del arco,
  resumen, deload y cobertura del foco ya se calculan en el servidor y no se
  portan. Las únicas excepciones son lo que tiene que funcionar sin red o sin
  servidor: transiciones de bloque (35a), cuenta regresiva del descanso y del
  foco, y la cola offline del entreno. Esas piezas se portan a Kotlin con tests
  copiados de los casos de TypeScript.
- **Compatibilidad:** las rutas `/api/*` pasan a tener dos clientes. Todo
  cambio tiene que ser aditivo o mantener la forma anterior hasta que las dos
  apps se actualicen.

## 4. Cambios en este repo (backend y web)

Se proponen como features 41–45 del `build-plan.md`, a construir con
`/feature`. Van **antes** de empezar el Android, salvo la 45, que es
independiente.

### 41. Token de sesión para clientes nativos

- `POST /api/auth/login` acepta `{ password, client: "native" }`. Con
  `client: "native"` responde `{ token, expiresAt }` en vez de poner la cookie.
  Usa el mismo formato firmado con `SESSION_SECRET`, el mismo bloqueo tras 5
  intentos y el mismo tiempo de vida (~30 días).
- `proxy.ts` acepta `Authorization: Bearer <token de sesión>` en **todas** las
  rutas protegidas, además de la cookie. `API_READ_TOKEN` sigue igual (solo
  lectura, para el agente).
- Revocar todo: un `SESSION_VERSION` en el payload (o rotar `SESSION_SECRET`)
  invalida tokens perdidos. No hace falta una tabla de sesiones.
- Sin CSRF extra: un Bearer no se envía solo como pasa con la cookie.

### 42. Endpoints de lectura para el móvil

Reutilizan los loaders existentes, sin lógica nueva:

| Endpoint | Reutiliza | Pantalla |
|---|---|---|
| `GET /api/days/[date]` | `closePastPlans`, `getDayPlan`, `getActiveSession` | Hoy |
| `GET /api/presets` | `listPresets` | Hoy (Generar día) y Plantillas |
| `GET /api/fitness/workout` | `loadActiveSessionDto` + catálogo activo + `RoutineDay` con ejercicios | Rutina y entreno activo |
| `GET /api/fitness/dashboard` | `loadDashboard`, `loadDeloadState` | Fitness · Resumen |
| `GET /api/fitness/sessions/[id]/summary` | `loadSessionSummary` | Detalle de sesión y resumen post-sesión |
| `GET /api/fitness/progress?semana=` | `loadExerciseProgress`, `loadWeekVolume`, `plannedVolume` | Fitness · Progreso |

Ideal: que las páginas web llamen a las mismas funciones que estos endpoints,
para que no se separen con el tiempo.

### 43. Soporte para el entreno offline

El autoguardado manda el **estado completo de las series de cada ejercicio**
(`PATCH /api/fitness/sessions/[id]`), no cambios sueltos. Reenviar el último
estado da el mismo resultado, así que la cola offline es "último estado por
ejercicio". Hace falta:

- **Horas del cliente acotadas:** `completedAt` opcional por serie y
  `finishedAt` opcional en `…/finish`. El servidor las acepta solo si caen
  entre el inicio de la sesión y ahora (+ un margen pequeño); si no, usa su
  propia hora. Sin esto, una sesión sincronizada una hora tarde tendría mal la
  duración, el descanso promedio y la hora de fin.
- **`…/finish` idempotente:** si la sesión ya está COMPLETED por el mismo
  envío, devuelve el resumen en vez de un 409.
- **Descanso sin push del servidor:** `POST …/rest-timer` acepta
  `notify: false`, que registra `restTimerEndsAt` y `restSecActual` sin
  programar Web Push. El aviso lo da el teléfono.
- Siguen requiriendo conexión: **iniciar sesión, añadir ejercicio y
  sustituirlo** (necesitan ids, series anteriores y sugerencias del servidor).

### 44. Contrato `docs/mobile-api.md`

- Cada endpoint que usa el móvil, con request, response, errores y ejemplos,
  en el estilo de `docs/fitness-api.md`.
- Los clientes nativos mandan el header `X-Client: android/<versionCode>`; el
  servidor puede responder 426 con un mensaje si la versión es demasiado
  vieja.
- Es la "fuente de tipos" del repo Android: los DTOs de Kotlin se escriben
  desde aquí.

### 45. Kairos en la web

- Nombre "Kairos" en `manifest.ts`, `layout.tsx` y el título por defecto de
  `sw.js`.
- Íconos de la PWA (`src/app/icon.tsx`, `apple-icon`) generados desde
  `docs/brand/`.
- Preset de paleta **"Kairos"** en Ajustes (fondo `#0A0A0C`, texto `#F8FAFC`,
  acento `#38BDF8`), quizás como predeterminado. Los demás presets y la paleta
  libre siguen igual.

## 5. La app Android

### Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Lenguaje y UI | Kotlin, Jetpack Compose, Material 3 | Estándar actual de Android |
| Arquitectura | `Screen` + `ViewModel` (`StateFlow<UiState>`) + `Repository` | Flujo en una dirección, fácil de testear |
| Red | Retrofit + OkHttp + kotlinx.serialization | Lo más documentado; un interceptor agrega el Bearer y `X-Client` |
| Persistencia | Room (cola offline y caché) + DataStore (preferencias) | Room solo donde hace falta |
| Token | DataStore cifrado con una clave en Android Keystore | El token nunca queda en texto plano |
| Navegación | Navigation Compose con rutas tipadas | Barra inferior: Hoy · Historial · Winter Arc · Fitness · Más |
| Trabajo de fondo | WorkManager | Sincroniza la cola del entreno y reprograma los avisos de bloque |
| Notificaciones | `AlarmManager.setExactAndAllowWhileIdle` + foreground service | Precisas con la pantalla bloqueada, sin servidor |
| Inyección de dependencias | Manual (un `AppContainer` en `Application`) | Hilt es overhead para una app de una persona; se puede sumar después |
| Tests | JUnit + Turbine (flows) + tests de Compose donde valga la pena | Igual que la web: lógica con tests y UI delgada |
| Mínimo / objetivo | `minSdk 26` (Android 8) / último `targetSdk` estable | Cubre cualquier teléfono razonable |

### Estructura del repo

Un solo módulo Gradle (`app`), organizado **por feature**. Si los builds se
ponen lentos, cada carpeta de `feature/` ya puede pasar a ser su propio módulo.

```
kairos-android/
├─ app/src/main/java/<paquete>/
│  ├─ KairosApp.kt             Application: arma AppContainer
│  ├─ MainActivity.kt
│  ├─ navigation/              NavHost, rutas, barra inferior
│  ├─ core/
│  │  ├─ network/              Retrofit, AuthInterceptor, ApiError, DTOs comunes
│  │  ├─ auth/                 SessionStore (token cifrado), login/logout, 401 → login
│  │  ├─ designsystem/         KairosTheme (paleta desde /api/appearance), Row44,
│  │  │                        CheckMark, ScreenHeader, SegmentedControl, Sheet
│  │  ├─ database/             Room: PendingWorkoutOp, caché de lecturas
│  │  ├─ notifications/        canales, ExactAlarmScheduler, BlockTransitions (port 35a)
│  │  └─ time/                 America/Guayaquil, formatos 24 h, tabulares
│  └─ feature/
│     ├─ login/
│     ├─ hoy/                  HoyScreen · HoyViewModel · HoyRepository · components/
│     ├─ focus/                FocusBar, BreakScreen, cuenta regresiva
│     ├─ historial/
│     ├─ winterarc/
│     ├─ fitness/
│     │  ├─ dashboard/  workout/  history/  progress/
│     │  ├─ data/              FitnessRepository, WorkoutSyncWorker
│     │  └─ rest/              RestTimerService (foreground) + alarma de fin
│     ├─ plantillas/
│     └─ ajustes/
├─ app/src/test/               tests JVM (lógica portada, ViewModels, cola offline)
├─ app/src/androidTest/        tests de Compose y de Room
├─ blueprint/                  AI Blueprint del repo Android
└─ docs/                       build, firma, release
```

Convenciones: cada feature tiene `Screen` (sin lógica), `ViewModel`,
`Repository` y `model/`. Los componentes visuales compartidos viven solo en
`core/designsystem`. Ninguna feature importa a otra; lo común baja a `core/`.

### Equivalencias web → Android

| En la web | En Android |
|---|---|
| Cookie de sesión | Bearer de sesión (41) en almacenamiento cifrado |
| Server Components con Prisma | Endpoints JSON (42) + `Repository` |
| Timer de descanso + Web Push por QStash | `RestTimerService` (foreground, notificación con cuenta regresiva y botones +30 s / −30 s / Saltar) + alarma exacta al terminar |
| Avisos de bloque por QStash (35) | `BlockTransitions` portado; alarmas exactas programadas al abrir la app, al editar el día y cada ~15 min con WorkManager |
| Wake Lock en Workout (31d) | `FLAG_KEEP_SCREEN_ON` mientras hay sesión IN_PROGRESS |
| `navigator.vibrate` y sonido | `Vibrator` / `VibrationEffect` y el sonido del canal de notificación |
| Paleta libre (38a) | `KairosTheme` arma el `ColorScheme` desde `/api/appearance` (fondo, texto, acento) con las mismas derivaciones |
| `<ViewTransition>` (40) | Transiciones de Navigation Compose (fade + slide de 150–200 ms) y respeto a "quitar animaciones" del sistema |
| ActivityWatch (27–29) | No aplica |

### Notificaciones locales: detalles

- Permisos: `POST_NOTIFICATIONS` (Android 13+), `USE_EXACT_ALARM` o
  `SCHEDULE_EXACT_ALARM` (sin Play Store no hay revisión de políticas),
  `FOREGROUND_SERVICE` con su tipo (Android 14+) y `RECEIVE_BOOT_COMPLETED`
  para reprogramar al reiniciar.
- Canales: "Descanso" (alta prioridad, vibración), "Bloques" y "Foco". Cada
  uno se puede silenciar desde el sistema.
- Ajustes que ya existen en el servidor (antelación, etiquetas silenciadas,
  zona horaria de 35b) se leen de `/api/notifications/settings`.
- Limitación aceptada: si editas el día desde la PC, el teléfono lo nota al
  abrir la app o en la siguiente sincronización periódica (~15 min).

### Entreno offline: detalles

- Al iniciar la sesión (con red) se guarda en Room la sesión completa
  (`SessionDto`), la rutina y el catálogo.
- Cada cambio actualiza Room primero (la UI nunca espera a la red) y deja una
  operación pendiente: `sets(ejercicio)` (último estado, reemplaza al
  anterior), `checks`, `walk`, `notes` o `finish`.
- `WorkoutSyncWorker` envía en orden cuando hay red, con reintentos.
  `finish` va al final y con `finishedAt` del teléfono (43).
- Indicador discreto en la cabecera: "Guardado", "Sin conexión · N cambios
  pendientes" o "Error".

### Distribución

- Firma con un keystore propio. **Guardarlo con respaldo** (gestor de
  contraseñas o un lugar fuera del repo): sin él no se puede actualizar la app
  instalada.
- `versionCode` que solo sube; APK publicado en GitHub Releases del repo
  Android, más tarde automatizado con GitHub Actions.
- Instalación: permitir "orígenes desconocidos" una vez y actualizar
  instalando encima.

## 6. Ambiente de desarrollo

**Android Studio para el repo Android; VS Code se queda para este repo.**
Programar Android solo desde VS Code es posible (Gradle por terminal, `adb` y
el Kotlin LSP de JetBrains), pero hoy se pierde lo que más ayuda al aprender
Compose: las vistas previas de `@Preview`, el autocompletado completo de
Android, el emulador integrado, el Layout Inspector, el depurador y el
asistente de firma. Claude Code funciona igual dentro de Android Studio (en su
terminal o con el plugin para IDEs de JetBrains).

### Qué instalar

1. **Android Studio** (estable). Trae el JDK que usa Gradle (JetBrains Runtime
   17+), el SDK, `adb` y el emulador. El Java 8 del sistema no sirve para
   Android y no hace falta tocarlo.
2. En el asistente de la primera ejecución: Android SDK Platform (último
   estable), Build-Tools, Platform-Tools y Android Emulator.
3. **Un teléfono Android real** con *Depuración USB* o *Depuración
   inalámbrica* activada. Es lo principal para probar notificaciones, alarmas
   exactas, el foreground service y la pantalla bloqueada. El emulador queda
   para lo rápido.
4. Emulador: Windows ya tiene el hipervisor activo; falta revisar que la
   característica *Windows Hypervisor Platform* esté encendida.

### Cuidado con la "ó" de la carpeta del usuario

El usuario de Windows es `Ariel Bailón`. Las herramientas de Android (el
emulador sobre todo, y a veces Gradle) fallan con rutas que tienen caracteres
fuera de ASCII. Para evitarlo:

| Qué | Ruta sugerida | Cómo |
|---|---|---|
| Android SDK | `C:\Android\Sdk` | Elegirla en el asistente de instalación |
| Datos del emulador (AVD) | `C:\Android\.android` | Variable de entorno `ANDROID_USER_HOME` |
| Caché de Gradle | `C:\Gradle` | Variable de entorno `GRADLE_USER_HOME` |
| Repo Android | `C:\dev\kairos-android` | Ya creado; en `Desktop\Personal` solo hay un acceso directo |

### Crear el proyecto

El repo Android vive en **`C:\dev\kairos-android`**, porque el Android Gradle
Plugin rechaza rutas que no son ASCII y la carpeta del usuario tiene una "ó".
`Desktop\Personal\kairos-android.lnk` es solo un acceso directo. La carpeta
ya trae `docs/reference/` (este plan, `DESIGN.md`, `fitness-api.md`, la imagen
de referencia y `brand/`) y `docs/handoff/PROMPT.md`. Ese prompt le indica a
Claude Code que cree la estructura de la plantilla *Empty Activity* (Compose),
instale el AI Blueprint, escriba los planes y corra `/onboard` y `/overview`.

Ambiente configurado el 2026-12-10: SDK en `C:\Android\Sdk` (API 37) y las
variables de usuario `ANDROID_USER_HOME=C:\Android\.android`,
`GRADLE_USER_HOME=C:\Gradle` y `JAVA_HOME` apuntando al JDK de Android Studio.

## 7. Fases

| Fase | Repo | Contenido | Listo cuando |
|---|---|---|---|
| 0 | este | Features 41–44 (y 45 cuando convenga) | La API completa del móvil está desplegada y documentada; la web sigue igual |
| 1 | Android | Proyecto, Blueprint, `KairosTheme`, login, navegación con pantallas vacías, APK firmado | Instalas el APK, entras con tu contraseña y ves tu paleta |
| 2 | Android | **Fitness**: Rutina, entreno activo (series, steppers, RIR, sugerencias, superseries, sustitutos, discos, caminata), descanso con foreground service, offline, resumen, Dashboard, Historial, Progreso, peso y meta | Haces un entreno completo en el gym sin señal y con el teléfono bloqueado |
| 3 | Android | **Hoy + Foco**: bloques, etiquetas, checks, Generar/Vaciar con presets, timer Pomodoro, pantalla de descanso, avisos de bloque | Planificas y sigues un día entero desde el teléfono |
| 4 | Android | **Historial + Winter Arc**: día pasado con métricas de foco; rachas, semana, grilla de 90 días, % por regla | Lectura completa sin abrir la web |
| 5 | Android | **Ajustes + Plantillas**: apariencia, entreno, avisos, cerrar sesión, editor de presets | Ya no hace falta abrir la web desde el teléfono |

Cada fase se divide en features chicas del build-plan del Android
(`/feature` → `/implement` → `/check` → `/complete`) y se usa en el día a día
antes de empezar la siguiente.

## 8. Identidad: Kairos

Del griego *kairós*, el momento oportuno: trabajo profundo en bloques,
disciplina diaria y progreso físico. Estética: minimalismo técnico en modo
oscuro, coherente con el diseño Esencial (`DESIGN.md`, mundo A).

Archivos en `docs/brand/`:

| Archivo | Qué es |
|---|---|
| `kairos-icon.svg` | **Ícono elegido.** 512×512 con fondo `#0A0A0C` redondeado. K geométrica: tallo sólido `#F8FAFC` (la base, la disciplina), brazo superior en dos bloques inclinados `#38BDF8` (los bloques de tiempo, la energía) y brazo inferior sólido `#F8FAFC`. Legible de 16 px a 1024 px |
| `kairos-logo-mark.svg` | Isotipo con la misma geometría, sin fondo y en `currentColor`. Dentro de la UI (cabeceras, splash, widgets) toma el acento elegido en Ajustes, y es la capa monocroma del ícono temático de Android 13+ |
| `alternativas/` | Variantes descartadas: bloques en escalera (`kairos-icon-blocks.svg` y su isotipo) y cuadrícula de 5×5 (`kairos-icon-grid.svg`). Se guardan como referencia |

Para Android, el ícono elegido se exporta como **ícono adaptativo**: fondo
`#0A0A0C`, el glifo en primer plano dentro de la zona segura (66 de 108 dp) y
la capa monocroma del isotipo. Así respeta el ícono temático y la
personalización del sistema sin configuración extra.

## 9. Preguntas abiertas

- **¿Renombrar también este repo?** (`daily-blocks` → `kairos`). Es opcional y
  no bloquea nada.
- **¿Preset "Kairos" como paleta predeterminada** en la web, o solo como un
  preset más?
- **Feature 36 (open source)** queda después de esto. Su capa de repositorio
  (36c) se puede alinear con los endpoints de 42.

## 10. Próximos pasos

1. Instalar el ambiente (sección 6) y responder las preguntas abiertas.
2. Agregar las features 41–45 al `build-plan.md` y correr `/overview`.
3. Construir 41 → 42 → 43 → 44 con el flujo normal y desplegar.
4. Crear el repo Android `kairos-android` (sección 6), con el AI Blueprint
   encima y su `build-plan.md` desde las fases 1–5.
