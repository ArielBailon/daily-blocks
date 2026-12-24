- [x] 1. Layout base y navegación — shell de la app con secciones "Hoy",
      "Plantillas" e "Historial" navegables.
- [x] 2. Esquema de datos en Prisma — modelos Template, TemplateTask,
      TemplateRecurrence, DailyPlan y DailyTask migrados a PostgreSQL
      (Prisma Postgres, vía Vercel Storage).
- [x] 3. CRUD de plantillas — crear, editar y eliminar una plantilla con su
      lista ordenada de tareas (título + hora sugerida).
- [x] 4. Recurrencia por día de semana — asignar una plantilla a uno o más
      días de la semana desde la UI de plantillas.
- [x] 5. Plantilla predeterminada — marcar una plantilla como default, usada
      cuando el día no tiene recurrencia asignada.
- [x] 6. Generación automática del plan diario — al abrir "Hoy" sin plan
      existente para la fecha, se crea a partir de la plantilla que
      corresponde (recurrente o default).
- [x] 7. Vista "Hoy" con checkboxes — listar las tareas del día con checkbox,
      marcar completada/pendiente con guardado automático inmediato.
- [x] 8. Cierre de día — snapshot del estado final de las tareas del día
      cuando termina (o al detectar el cambio de fecha), sin permitir editar
      un día ya cerrado.
- [x] 9. Edición manual del día actual — agregar o quitar una tarea puntual
      del plan de hoy sin modificar la plantilla original.
- [x] 10. Vista de historial — lista de días pasados con % de tareas
      completadas por día.
- [x] 11. Tema oscuro global — paleta oscura (fondo casi negro, tarjetas con
      borde sutil, acento terracota), títulos serif y texto sans en toda la app.
- [x] 12. Modelo del día por bloques — el plan del día guarda hora de inicio y
      fin (por defecto 07:30–18:00) y un registro de "tareas varias" (lista de
      texto); nuevo modelo de bloque (hora de inicio, actividad, completado).
      Migración aditiva, sin tocar lo existente.
- [x] 13. Planificación por bloques en "Hoy" — elegir fecha (hoy o futura),
      inicio y fin (solo :00/:30); "Generar día" crea los bloques de 30 min
      conservando lo ya escrito (pide confirmación antes de borrar bloques
      con texto que quedan fuera del rango); "Vaciar" limpia el día con
      confirmación; cada bloque tiene actividad de texto libre y checkbox de
      completado con guardado automático; en días futuros el checkbox está
      deshabilitado.
    - [x] 13a. Pantalla de bloques para hoy — "Hoy" pasa al diseño de la
          referencia para el día de hoy: inicio y fin + "Generar día" (crea
          los bloques conservando lo escrito; confirma antes de borrar
          bloques con texto fuera del rango) y la grilla con horas en 24 h.
          Se quita la lista de tareas anterior de Hoy.
    - [x] 13b. Editar bloques — escribir la actividad de cada bloque y marcar
          su checkbox, con guardado automático.
    - [x] 13c. Fecha y Vaciar — elegir hoy o un día futuro (fecha en la URL,
          `/` siempre abre hoy), checkbox deshabilitado en días futuros y
          "Vaciar" con confirmación.
- [x] 14. Tareas varias — panel lateral para anotar tareas del día como lista
      de texto (añadir y quitar), con guardado automático.
      *Retirada el 2026-11-25 por el fix "Panel de tiempo en la PC": sin panel
      ni ruta de guardado en Hoy e Historial; la columna `miscTasks` y su
      campo en `GET /api/days` se conservan.*
- [x] 15. Historial por fecha — elegir una fecha pasada y ver sus bloques,
      checks y tareas varias en solo lectura.
- [x] 16. Retirar plantillas y el modelo viejo — quitar la sección Plantillas,
      sus rutas y la generación por plantilla, y eliminar las tablas
      Template, TemplateTask, TemplateRecurrence y DailyTask con sus datos.
- [x] 17. App instalable (PWA) — manifest con nombre, colores del tema oscuro e
      íconos, para poder instalar la app en el celular y abrirla a pantalla
      completa (sin barra del navegador); sin conexión muestra una pantalla
      simple de "Sin conexión" (no hay lectura ni edición offline).
- [x] 18. Etiquetas de bloque — cada bloque puede llevar una etiqueta opcional
      (DEEP, LINKEDIN, GYM, WALK, PROTEIN, APPLY, INTERVIEW, SCREENS_OFF, BED),
      elegida en "Hoy" con un selector compacto que se guarda solo; Historial
      la muestra en solo lectura. Migración aditiva, sin tocar lo existente.
- [x] 19. Bloques por defecto al generar el día — "Generar día" precarga una
      rutina fija según el día de la semana (normal de lunes, martes,
      miércoles, viernes y sábado; jueves; domingo) solo en bloques vacíos que
      caen dentro del rango. Rango por defecto 06:30–23:30 todos los días. Es
      una constante en código: no vuelven las plantillas.
- [x] 20. Motor de reglas y vista Winter Arc — ajustar etiquetas y rutina,
      evaluar las reglas con funciones puras y mostrarlas en una sección nueva.
      Se construye en tres pasos (20a–20c).
    - [x] 20a. Etiquetas y rutina del Winter Arc — la etiqueta APPLY pasa a
          JOB_HUNTING ("Job Hunting") y se quitan INTERVIEW, LINKEDIN y BED
          (migración que conserva los datos: los bloques con una etiqueta
          quitada quedan sin etiqueta).
          La rutina por defecto suma "Job Applying" (etiqueta Job Hunting) a
          las 17:00 y 17:30 de los días normales, "Protein shake" (etiqueta
          PROTEIN) a las 18:00 el jueves y el domingo, y la etiqueta
          SCREENS_OFF en la lectura nocturna (22:00–23:00, todos los días).
    - [x] 20b. Motor de reglas — funciones puras con tests, sin interfaz.
          Diarias: DEEP (lunes a sábado: 8 bloques DEEP con check, solo
          cuentan tramos de 2 bloques seguidos o más; un bloque sin check
          corta el tramo) y SCREENS_OFF (todos los días: al menos 2 bloques
          con check). Semanales (lunes a domingo, solo semanas completas):
          GYM (5 días con todos sus bloques GYM con check; el domingo sirve
          para recuperar), WALK (2 días con todos sus bloques WALK con
          check) y JOB_HUNTING (al menos 4 bloques con check). Estado del
          día: verde si cumple todas las diarias que le aplican, amarillo si
          cumple algunas, rojo si ninguna; gris para hoy, días futuros y días
          antes del reto; un día pasado del reto sin plan es rojo. Racha
          "nunca fallar dos veces seguidas": cuentan verdes y amarillos, un
          rojo aislado no suma ni corta, dos rojos seguidos la reinician y
          hoy pendiente no la corta. Inicio del reto 2026-10-03, 90 días.
    - [x] 20c. Vista Winter Arc — nueva sección con "Día X de 90", rachas,
          semana actual con el ritmo de gym, paseos y postulaciones, grilla de
          90 días con detalle por regla y % por regla.
- [x] 21. API de lectura — `GET /api/days?from&to` (días con bloques,
      etiquetas y tareas varias, máximo 120 días) y `GET /api/arc/stats` (el
      mismo cálculo de la vista Winter Arc). Solo lectura.
- [x] 22. Módulo Fitness - seguimiento de entrenamiento en `/fitness` (Dashboard,
      Workout, History, Progress) y API de lectura `/api/v1/fitness/*`. Una
      persona, sin auth ni `userId`. Fechas de calendario en America/Guayaquil.
    - [x] 22a. Esquema y seed - modelos Prisma (catálogo, rutina, sesiones,
          series, peso, meta), migración con índice único parcial para una sola
          sesión IN_PROGRESS, y seed idempotente (`npm run db:seed`).
    - [x] 22b. Lógica pura con tests - e1RM, PR, volumen semanal, racha,
          proyección y semana lunes-domingo.
    - [x] 22c. Shell del módulo - link en el NavBar, tabs superiores en desktop,
          barra inferior en móvil, indicador de sesión en curso, token PR.
    - [x] 22d. API interna - sesiones, peso corporal y meta, con zod.
    - [x] 22e. Dashboard.
    - [x] 22f. Workout - acordeón de rutina y sesión activa con auto-guardado.
    - [x] 22g. History y Progress.
    - [x] 22h. API de lectura `/api/v1/fitness/*` y `docs/fitness-api.md`.
- [x] 23. Sesiones de foco: modelo y API - modelo `FocusSession` (migración
      aditiva) y rutas `POST /api/focus/sessions`, `GET /api/focus/active` y
      `PATCH /api/focus/sessions/[id]` (pause, resume, finish, abandon,
      skipBreak). Una sola sesión activa, timestamps decididos por el servidor,
      solo bloques de hoy de un día abierto. Presets (Clásico 25/5, Deep 2
      bloques 50/10, Deep 3 bloques 80/10, Personalizado) como constantes en
      `src/lib/focus/config.ts`. Lógica pura con tests en `src/lib/focus/`
      (estado efectivo dado `now`, tiempo restante, cobertura, regla del 80%).
      Al pasar a descanso o terminar con al menos 80% del trabajo, los bloques
      cubiertos se marcan completados en la misma transacción.
- [x] 24. Timer de foco en Hoy - botón ▶ en cada bloque de hoy con selector de
      preset (sugerido según etiqueta DEEP o bloques seguidos con la misma
      actividad), barra fija del timer activo (Pausar/Reanudar, Terminar,
      Abandonar), tiempo restante calculado como `workEndsAt - now` y sesión
      recuperada desde el servidor al cargar. Descanso obligatorio a pantalla
      completa con "Saltar descanso" confirmado, sonido y vibración solo con la
      app abierta, y bloques auto-marcados visibles sin recargar.
- [x] 25. Modo "Ahora" - ruta `/ahora` con entrada en el NavBar: bloque actual
      según la hora (America/Guayaquil), sesión activa con tiempo restante
      grande, siguiente bloque y ▶ para iniciar el actual. Screen Wake Lock
      mientras hay sesión activa, si el navegador lo soporta.
      *Retirada el 2026-11-25 por el fix "Panel de tiempo en la PC": sin
      `/ahora`, sin entrada en el NavBar y sin Wake Lock.*
- [x] 26. Métricas de foco - en Historial, por día: minutos de foco reales,
      sesiones completadas/abandonadas y descansos saltados; en `/winter-arc`,
      minutos de foco por día y total de la semana actual; `GET /api/days`
      incluye las sesiones de cada día. Sin cambiar las reglas del arco.
- [x] 27. Cliente de ActivityWatch y estado de conexión - integración 100% en
      el navegador con ActivityWatch (aw-server en Python, v0.13, en
      `http://localhost:5600`): sin cambios en el backend, sin tablas ni
      endpoints nuevos y sin guardar nada de ActivityWatch en la base de datos.
      Configuración en `src/lib/activitywatch/config.ts` (`AW_URL` desde
      `NEXT_PUBLIC_AW_URL`, categorías de distracción `Media > Games`,
      `Media > Video`, `Media > Social Media` y `Media > Music` por ruta
      completa, alerta a los 5 minutos). Cliente con `fetch` y timeout de 2 s:
      `/api/0/info`, buckets por prefijo (`aw-watcher-window_`,
      `aw-watcher-afk_`, `aw-watcher-web-` opcional), último evento y
      `POST /api/0/query/` con un periodo por bloque, cruzando ventana con
      `not-afk` y aplicando las categorías de `/api/0/settings` (o un respaldo
      en código). Lógica pura con tests (periodo ISO de un bloque, agregado por
      categoría y app con % e inactivo, minutos de distracción, decisión de
      alerta). Estado `connected | unavailable | checking` con polling de 10 s
      (actividad actual) y 60 s (resúmenes), pausado con la pestaña oculta y
      bloques terminados en caché de memoria. Guía `docs/activitywatch.md` para
      configurar CORS. Solo escritorio: en pantallas angostas (celular) no se
      renderiza nada y la versión móvil queda en espera; sin respuesta, solo un
      aviso discreto "No disponible" con link a la guía.
- [x] 28. Plan vs. realidad en Hoy e Historial - cada bloque pasado o en curso
      muestra una barra apilada compacta por categoría más el tiempo inactivo
      y, al expandirlo, el top 3 de apps con sus minutos; los bloques futuros
      no muestran nada. Historial hace lo mismo para la fecha elegida. Un
      bloque DEEP con más del 20% del tiempo activo en categorías de
      distracción resalta su barra de forma sutil. Sin conexión no se
      renderiza nada.
      *Reemplazada el 2026-11-25 por el fix "Panel de tiempo en la PC": sin
      barras por bloque; Hoy e Historial muestran un panel "Actividad en la PC"
      del día completo (tiempo activo, barra por categoría y top apps con
      detalle), solo escritorio.*
- [x] 29. En vivo en Ahora y alerta de distracción - `/ahora` muestra la app
      actual, el tiempo que llevo en ella, si estoy activo o inactivo y el
      título de la ventana solo con el toggle "mostrar título" (preferencia en
      `localStorage`). Con una sesión de foco en WORKING, los minutos de
      distracción desde su inicio. Si la sesión activa o el bloque DEEP en
      curso pasa de 5 minutos de distracción, un banner descartable en Hoy y
      en Ahora que no vuelve hasta cruzar de nuevo el umbral. Sin push,
      Notification API ni cambios al service worker; sin tocar `FocusSession`,
      el Pomodoro ni el motor del Winter Arc.
      *Parcialmente retirada el 2026-11-25 por el fix "Panel de tiempo en la
      PC": la mitad de Ahora (app en vivo, título, minutos de distracción)
      desaparece; el banner de distracción en Hoy se conserva.*
- [x] 30. Base técnica: auth, push y scheduler - prerrequisito de las fases
      siguientes. Un solo usuario; nada fijo en código que deba ser ajuste.
    - [x] 30a. Auth de un solo usuario - contraseña única con hash en
          `APP_PASSWORD_HASH` (script para generarlo), `/login` y cookie de
          sesión firmada con `SESSION_SECRET` (httpOnly, secure, sameSite=lax,
          ~30 días), y cerrar sesión. `proxy.ts` protege todas las páginas y
          API routes, excepto `/login`, `/api/push/deliver`,
          `/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/icon/*` y
          `/apple-icon`. Comparación en tiempo constante y bloqueo temporal
          tras 5 intentos fallidos, guardado en la base. La API de lectura
          (`/api/v1/fitness/*`, `/api/days`, `/api/arc/stats`) acepta
          `Authorization: Bearer <API_READ_TOKEN>` para el agente de fitness.
          Diseño que permita sumar Auth.js después sin reescribir.
    - [x] 30b. Web Push - handlers `push` y `notificationclick` en `sw.js`
          (abre o enfoca la URL del payload), modelo `PushSubscription`,
          `POST`/`DELETE /api/push/subscribe`, página `/ajustes` con
          "Activar notificaciones" (el permiso se pide tras un toque) y
          servicio `sendPush` con `web-push` y VAPID (`urgency: high`, TTL
          configurable; borra la suscripción si el endpoint responde 404 o 410).
          Script para generar las claves VAPID. Sin SDK ni cuenta de Firebase.
    - [x] 30c. Scheduler de pushes diferidos - interfaz `PushScheduler`
          (`schedule`, `cancel`) con implementación en Upstash QStash
          (`Upstash-Not-Before`) y otra para desarrollo local. Tabla
          `ScheduledPush` (key, sendAt, payload, providerMessageId, status
          SCHEDULED/SENT/CANCELLED, version). `POST /api/push/deliver`
          verifica la firma de QStash y solo envía si el registro sigue
          SCHEDULED con la misma versión. Contador diario con aviso en el log
          al pasar de 500. Botón "Notificación de prueba en 60 s" en `/ajustes`.
- [x] 31. Eficiencia en el gym - una sesión completa se registra solo con taps,
      y el timer suena o vibra con la pantalla bloqueada (PWA en Android).
    - [x] 31a. Catálogo y rutina con parámetros - migración aditiva: en
          Exercise, categoría, equipo, `restSec`, `loadStep`, `notes`,
          `progressionSpeed`, `primaryMuscle` y sustitutos; en la rutina del
          día, `repMin`, `repMax`, `targetRir` y grupo de superserie, con una
          copia en `SessionExercise` para que las sugerencias sean
          reproducibles; `FitnessSettings` con descansos por categoría y
          escalones de carga por equipo. Seed idempotente con categorías,
          equipos, velocidades y sustitutos de la rutina (un solo número N se
          siembra como N a N+2).
    - [x] 31b. Timer de descanso automático - arranca al marcar ✓ una serie
          (en superserie, después de A2), con `restTimerEndsAt` y
          `restTimerVersion` en la sesión. Barra flotante con +30 s, −30 s y
          Saltar; push programado con la key `rest-timer:<sessionId>`, que se
          cancela y reprograma con cada cambio. Con la app abierta, vibración y
          `showNotification` con el mismo `tag`. Sin permiso de push, aviso en
          la app que explica la limitación. Guarda `restSecActual` en la serie
          siguiente.
    - [x] 31c. Steppers y notas fijas - ±`loadStep` en kg y ±1 en reps, más el
          input, con áreas táctiles de 48 px o más; notas del ejercicio
          visibles y editables inline con el auto-guardado existente.
    - [x] 31d. Wake Lock en Workout - pantalla encendida mientras haya una
          sesión IN_PROGRESS; se reactiva con `visibilitychange` y falla en
          silencio si el navegador no lo soporta.
- [x] 32. Motor de progresión (doble progresión) - mismas entradas, misma
      sugerencia.
    - [x] 32a. Reglas puras con tests - UP_WEIGHT, ADD_REP, HOLD, DELOAD_LOAD
          y STALLED (e1RM con Epley); modificadores FAST/NORMAL/SLOW/PROTECTED;
          redondeo al `loadStep`. Casos sin historial y sesiones viejas sin RIR.
          Usa el rango y el RIR de la rutina del día.
    - [x] 32b. RIR y sugerencias en Workout - chips 0 · 1 · 2 · 3+ tras la
          última serie de cada ejercicio (`SetLog.rir`), chip de estado con una
          línea que explica la sugerencia, inputs prellenados con la sugerencia
          y la columna "Anterior" sin cambios.
- [x] 33. Retorno, estado y codo - precedencia retorno > protegido > estado >
      progresión normal, cubierta con tests.
    - [x] 33a. Lógica pura con tests - modo retorno (80–85 %, 90 % y 100 % del
          último peso; targetRir +1), ajustes por estado y regla PROTECTED con
          el dolor de codo, y la precedencia entre ellos.
    - [x] 33b. Interfaz en Workout - check de estado opcional al iniciar
          (sueño, energía, dolor, de 1 a 5), retorno automático tras N días
          (default 10, en ajustes) o manual, chip "Retorno 1/3" y pregunta de
          dolor de codo (0–10) al terminar una sesión con ejercicios PROTECTED.
- [x] 34. Resumen, control y datos
    - [x] 34a. Máquina ocupada - sustitutos con el mismo músculo principal que
          reemplazan el ejercicio en la sesión (`replacedFromExerciseId`).
    - [x] 34b. Calculadora de discos y hora de salida - desglose por lado para
          BARBELL con barra y discos configurables; hora estimada de salida
          según los promedios reales, con aviso suave por encima de 75 min
          (configurable).
    - [x] 34c. Resumen post-sesión - duración, series, PRs, volumen frente a
          la última sesión del mismo día, descanso promedio frente al objetivo
          y objetivos de la próxima sesión.
    - [x] 34d. Detector de deload - sugiere una semana de descarga (3 o más
          ejercicios STALLED, o estado medio de 2 o menos durante 2 semanas),
          con un botón para aplicarla a la semana siguiente.
    - [x] 34e. API v1 ampliada - campos nuevos en las respuestas,
          `GET /api/v1/fitness/progression-status` y `docs/fitness-api.md`
          actualizado.
- [x] 35. Notificaciones de bloques del día - reutiliza `PushScheduler` y
      `sendPush`, sin cron externo.
    - [x] 35a. Transiciones puras con tests - un aviso solo cuando cambia la
          actividad entre bloques seguidos: compara la etiqueta si el bloque la
          tiene y el texto si no. Cubre días vacíos, la misma actividad seguida,
          cambios de inicio y fin, e idempotencia.
    - [x] 35b. Programación y ajustes - al generar o editar el día, cancela y
          reprograma los avisos pendientes (key `block:<fecha>:<hora de
          inicio>`). Antelación configurable (default 5 min, 0 = al empezar),
          silenciar etiquetas y zona horaria de las notificaciones (default
          America/Guayaquil; el resto de la app no cambia).
- [x] 37. Métricas de la caminata post-sesión - en Workout, el bloque "Cardio
      post-sesión" mantiene el check de terminado y suma cuatro campos
      opcionales: inclinación (0–30 %, paso 0.5), velocidad (0.5–20 km/h, paso
      0.1), distancia (0–50 km, paso 0.01) y duración (min). Al crear una
      sesión se precargan con los valores de la última caminata hecha. Se
      guardan solos con el auto-guardado (migración aditiva: columnas nullable
      en WorkoutSession), se ven en el detalle de History y salen en la API v1.
- [x] 38. Rediseño Esencial (opción A) - la app más rápida de leer y marcar:
      sin tarjetas, sombras ni adornos; filas de 44 px, líneas finas, números
      tabulares y fuente del sistema. Referencia: `DESIGN.md` (mundo A) y el
      lienzo de direcciones. Un paso revisado por sub-feature.
    - [x] 38a. Tokens y paleta libre - el usuario elige fondo, texto y acento
          sin restricciones; superficies, líneas, texto secundario y color
          sobre el acento se derivan de esos tres (texto
          secundario siempre ≥ 4,5:1). Se guarda en la base de datos (migración
          aditiva: ajustes de apariencia, una fila) y el servidor la aplica al
          cargar, sin parpadeo. En Ajustes: tres selectores de color, paletas
          rápidas (Grafito, Papel, Bosque, Ámbar, Rosa) y medidor de contraste
          que avisa (AA, solo grande, falla) sin bloquear. Fuente del sistema
          en toda la app.
    - [x] 38b. Estructura - barra inferior fija de cinco pestañas (Hoy,
          Historial, Winter Arc, Fitness, Más; Más agrupa Plantillas y
          Ajustes) y cabeceras de una línea con título y estado.
    - [x] 38c. Hoy - lista densa de filas de 44 px con hora, actividad,
          etiqueta y check a la derecha; los bloques ya hechos se agrupan en
          una fila "N bloques hechos · Mostrar" y la vista abre en el bloque
          actual.
    - [x] 38d. Historial, Winter Arc y Plantillas - mismas reglas: líneas
          finas en lugar de tarjetas; los estados del reto como intensidades
          del acento.
    - [x] 38e. Vistas de Fitness - control segmentado arriba (Resumen,
          Rutina, Historial, Progreso) y Resumen, Historial, detalle de sesión
          y Progreso con filas de 44 px y líneas finas.
    - [x] 38f. Login y Ajustes - pantalla de entrada mínima y Ajustes en
          secciones de filas.
    - [x] 38g. Entreno - Rutina (lista de días) y entreno activo con filas de
          44 px, tabla de series táctil y timer de descanso flotante. Se
          construye antes que 38f (`/feature 38g`).
- [x] 40. Transiciones y movimiento ligero - continuidad visual sin perder la
      rapidez de la app (`DESIGN.md`, mundo A). Al cambiar de pestaña (barra
      inferior y segmentado de Fitness) el contenido entra con un fundido y un
      desplazamiento corto (150–200 ms) en la dirección de la pestaña elegida,
      mientras las barras fijas no se mueven; el esqueleto de carga cede al
      contenido sin saltos. Las hojas (añadir ejercicio, sustituir, presets de
      foco) suben desde abajo y bajan al cerrarse, y las barras flotantes
      (FocusBar, timer de descanso) entran y salen deslizándose. Solo CSS y
      `<ViewTransition>` de React, sin dependencias nuevas; solo se animan
      `transform` y `opacity`. Con "reducir movimiento" activado no hay
      animación. Nada retrasa un toque: la acción ocurre al instante y el
      movimiento solo la acompaña.
- [x] 41. Token de sesión para clientes nativos - `POST /api/auth/login` con
      `{ password, client: "native" }` responde `{ token, expiresAt }` en vez
      de poner la cookie (mismo formato firmado con `SESSION_SECRET`, mismo
      bloqueo tras 5 intentos, misma vida de ~30 días). `proxy.ts` acepta
      `Authorization: Bearer <token de sesión>` en todas las rutas protegidas,
      además de la cookie; `API_READ_TOKEN` sigue igual (solo lectura). Un
      `SESSION_VERSION` en el payload revoca los tokens perdidos, sin tabla de
      sesiones. Referencia: `docs/mobile-plan.md` §4.
- [x] 42. Endpoints de lectura para el móvil - `GET /api/days/[date]`,
      `/api/presets`, `/api/fitness/workout`, `/api/fitness/dashboard`,
      `/api/fitness/sessions/[id]/summary` y `/api/fitness/progress?semana=`,
      todos sobre los loaders existentes, sin lógica nueva; las páginas web
      usan las mismas funciones para que no se separen.
- [x] 43. Soporte para el entreno offline - `completedAt` por serie y
      `finishedAt` en `…/finish` opcionales, aceptados solo entre el inicio de
      la sesión y ahora (+ un margen pequeño); `…/finish` idempotente
      (devuelve el resumen en vez de 409); `POST …/rest-timer` con
      `notify: false` registra el descanso sin programar Web Push.
- [x] 44. Contrato `docs/mobile-api.md` - cada endpoint del móvil con request,
      response, errores y ejemplos, al estilo de `docs/fitness-api.md`; header
      `X-Client: android/<versionCode>` y 426 con mensaje si la versión es
      demasiado vieja. Es la fuente de tipos del repo Android.
- [x] 45. Kairos en la web - nombre "Kairos" en `manifest.ts`, `layout.tsx` y
      el título por defecto de `sw.js`; íconos de la PWA (`icon.tsx`,
      `apple-icon`) desde `docs/brand/`; preset de paleta "Kairos" (`#0A0A0C`
      / `#F8FAFC` / `#38BDF8`) en Ajustes. Independiente de 41–44.
- [x] 46. Tiempo de uso celular + PC - el servidor guarda y sirve los totales
      diarios por dispositivo, app y categoría (hoy y los 7 días
      anteriores), sin títulos ni URLs.
    - [x] 46a. API de uso - tablas `UsageDay` y `UsageRules`;
          `PUT /api/usage/days/[date]/[device]`, `GET /api/usage/days/[date]`,
          `PUT` y `GET /api/usage/rules`; token `USAGE_PC_TOKEN` que solo
          sube; sección "Tiempo de uso" en `docs/mobile-api.md`.
    - [x] 46b. Subida desde la PC - `scripts/usage-upload.ts` lee
          ActivityWatch sin títulos y sube hoy y ayer, y las reglas, solo si
          cambiaron; tarea de Windows cada 3 min sin ventana; documentado en
          `docs/activitywatch.md`.
- [x] 47. Checklist de entrada y salida en el gym - por tipo de sesión, una
      lista "Entrada" y otra "Salida" con ítems de id estable, título y
      descripción, editables sin migrar; se marcan en Workout y el historial
      muestra el cumplimiento. Prueba de 1 semana.
    - [x] 47a. Contenido y guardado - definición en un archivo de
          configuración (5 tipos de sesión con el contenido de la prueba);
          las marcas pasan de índices a ids (migración); sale
          `RoutineDayMobility`; `SessionDto` y `PATCH` siguen aceptando los
          campos actuales para no romper Android.
    - [x] 47b. API de la checklist - `GET` y `PUT
          /api/fitness/sessions/[id]/checklist` (definición + marcado, marcar
          o desmarcar un ítem); contrato en `docs/mobile-api.md`.
    - [x] 47c. Bloques en Workout - "Entrada" al inicio y "Salida" después
          de la caminata; checkbox con título y descripción secundaria,
          contador 2/2 y 3/3, móvil y paleta de la app.
    - [x] 47d. Historial - el detalle de una sesión muestra si entrada y
          salida se completaron; indicador semanal "X/Y checks esta semana".
- [x] 48. Categorías de uso - reglas propias de Kairos, en un archivo del repo,
      sobre las de ActivityWatch: juegos, YouTube, X, Twitch y similares en
      "Games / Distract"; Code, Claude y sus artefactos, Warp y los sitios de
      trabajo y estudio en Work; los videos de aprendizaje de YouTube, en Work
      según su título. En el panel cada sitio lleva su color y "Otros" se
      abre. La subida desde la PC usa las mismas reglas y sigue mandando solo
      totales.
- [x] 49. Uso del celular en la web - el panel de Hoy e Historial pasa a tener
      pestañas "PC" y "Celular". Celular muestra total, desbloqueos,
      "actualizado hace N min", categorías y apps desde
      `GET /api/usage/days/[date]` (hoy y los 7 días anteriores), se actualiza
      cada minuto y funciona aunque ActivityWatch esté apagado.
- [x] 50. Documentación de la API - página interactiva en `/docs`, como la de
      FastAPI, detrás del login: OpenAPI 3.1 generado con `zod-openapi` desde
      los esquemas Zod y mostrado con Scalar.
    - [x] 50a. Base y API de lectura de Fitness - `/docs`,
          `/api/openapi.json`, los 7 endpoints de `/api/v1/fitness/*` y un
          test que falla si una ruta no está documentada ni en la lista de
          pendientes.
    - [x] 50b. Auth, días, plantillas, foco y Winter Arc - 15 endpoints en
          `/docs`; los que escriben avisan que cambian datos reales.
    - [x] 50c. Fitness - los 22 endpoints de `/api/fitness/*`.
    - [x] 50d. Ajustes, uso y push - 13 endpoints; la lista de pendientes
          queda vacía.

> **Reestructuración de Kairos (51–54), pedida el 2026-12-23.** Ningún push a
> origin hasta que las cuatro estén terminadas y el usuario lo apruebe: cada
> feature se cierra con merge local a `master`.
> El entorno local usa la misma base de datos que producción: las migraciones
> de 54 solo añaden tablas y cada una se aplica con un sí del usuario.

- [ ] 51. Kairos como único nombre - "daily-blocks" y "Depth30" desaparecen del
      código, los documentos vivos, GitHub y la carpeta local. El repo pasa a
      llamarse `kairos-web`, la pareja de `kairos-android`.
    - [x] 51a. Nombre dentro del repo - `package.json` y su lock, README,
          AGENTS.md, CLAUDE.md, `project-overview.md`, DESIGN.md, PRODUCT.md,
          `docs/`, la caché de `sw.js`, la clave de `localStorage` del preset
          de foco Personalizado (vuelve una vez a 25/5), el link a la guía de
          ActivityWatch, comentarios y tests. No cambian: `blueprint/history/`
          y las citas de `decisions.md` (son registro), la regla que reconoce
          "Depth30" en títulos viejos de ActivityWatch, ni la cookie
          `db_session` (renombrarla cierra la sesión de la web).
    - [ ] 51b. GitHub y carpeta local - renombrar el repo en GitHub (el link
          viejo redirige), su descripción y su web
          (`https://kairos.arielbailon.dev`), la URL de `origin` y la carpeta
          local. Con la carpeta cambian la ruta de la tarea de Windows "Subida
          de uso" y la carpeta de memoria de Claude Code. Comprobar que Vercel
          sigue conectado al repo y que la subida de uso funciona. La carpeta
          se renombra con el editor y las sesiones cerrados.
- [x] 52. Quitar Historial de la web - salen `/historial`, su pestaña y los
      componentes que solo usa esa página. Se conservan `GET /api/days`,
      `GET /api/days/[date]`, las métricas de foco que sirven y todos los
      datos; Android los sigue usando. Los días pasados se siguen cerrando
      solos al abrir Hoy. El Historial de entrenos dentro de Fitness no cambia.
- [x] 53. Quitar Winter Arc por completo - salen `/winter-arc`, su pestaña, sus
      componentes, `src/lib/arc/`, `GET /api/arc/stats` con su permiso para
      `API_READ_TOKEN`, sus tests, su parte de `/docs` y `docs/mobile-api.md`,
      y las métricas de foco y los colores que solo usaba esa vista. No tiene
      tablas propias, así que no hay migración ni se borran datos. Las
      etiquetas de bloque (Deep, Gym, Walk, Job Hunting, Pantallas) se quedan:
      las usan Hoy, el foco y los avisos. Android tiene una pestaña Winter Arc
      que lee ese endpoint: se quita en `kairos-android` y se instala esa
      versión antes del push de este repo.
- [x] 54. Biblioteca - sección nueva en la barra inferior, que queda en Hoy ·
      Fitness · Biblioteca · Más. Base de conocimiento con tres pestañas
      arriba, como Fitness: Libros, Entertainment y Resources. Cada una es una
      lista con CRUD completo: fila para añadir al final, edición en la misma
      fila con guardado automático y eliminar con confirmación. Filas y líneas
      de `DESIGN.md` (mundo A), cómoda en el celular. Cada lista tiene su
      tabla (migración aditiva) y sus endpoints, documentados en `/docs`.
    - [x] 54a. Sección y Libros - `/biblioteca` con sus pestañas y la primera
          lista: título, autor, leído (checkbox) y rating (entero de 0 a 10,
          puede quedar vacío). Solo el título es obligatorio.
    - [x] 54b. Entertainment - título, tipo (Serie, Película, Anime, Manga,
          Otro), vista (checkbox), rating (como en Libros) y opinión (texto
          libre). Título y tipo son obligatorios.
    - [x] 54c. Resources - link y tipo (Estudio, Guía, Artículo, Otro), los dos
          obligatorios. Pensada para guardar rápido: pegar el link, elegir
          tipo y listo. Solo acepta links `http` y `https`, y se abren en una
          pestaña nueva.
