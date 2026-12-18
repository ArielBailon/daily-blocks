## 1. Problema
Mantener un sistema manual de planificación por bloques de tiempo (estilo *Deep
Work*) requiere reescribir a mano la estructura del día todos los días. No hay
forma de registrar qué bloques se cumplieron ni de consultar después cómo fue
cada día.

## 2. Usuarios
Uso personal (Ariel). Un solo usuario, sin multi-tenancy ni roles por ahora.
Desde la feature 30 la app pide login con una contraseña única (sesión por
cookie). La API de lectura la consumirá un agente personal de fitness con un
token Bearer (`API_READ_TOKEN`). Desde la feature 41 hay un segundo cliente:
la app Android nativa **Kairos** (repo aparte `kairos-android`, Kotlin +
Compose), que usa este mismo backend con un token Bearer de sesión obtenido
con la misma contraseña (mismo formato firmado, misma vida de ~30 días,
revocable con `SESSION_VERSION`). El contrato entre los dos repos es
`docs/mobile-api.md`. Todo cambio en `/api/*` debe ser aditivo mientras las
dos apps lo usen. El proyecto será open source, con una instancia por usuario.

## 3. Funcionalidades (MVP)
- Vista "Hoy" como planificación por bloques: elegir la fecha (hoy o una
  futura, por defecto hoy) y el rango del día (inicio y fin, solo :00 o :30,
  por defecto 06:30 a 23:30). "Generar día" crea bloques de 30 minutos
  desde el inicio hasta el fin, ambos incluidos (el último bloque empieza a
  la hora fin), conservando lo ya escrito; pide confirmación antes de borrar bloques con
  texto que quedan fuera del rango. "Vaciar" limpia el día tras confirmar.
- Cada bloque tiene una actividad de texto libre y un checkbox para marcar si
  se completó, con guardado automático. En días futuros el checkbox está
  deshabilitado hasta que llegue el día.
- "Tareas varias" se retiró el 2026-11-25 (ya no está en Hoy ni en
  Historial); sus datos se conservan en la base.
- Cierre de día: al terminar el día (o al entrar al día siguiente), el día
  queda como snapshot inmutable; los días pasados no se pueden editar.
- Historial: elegir una fecha pasada y ver sus bloques y checks en solo
  lectura.
- Se retiran las plantillas (con su recurrencia y predeterminada) y la lista
  de tareas anterior de Hoy.

### Workout Engine y notificaciones (features 30-35)
- Notificaciones push (Web Push estándar con VAPID) con la PWA instalada,
  programadas con un scheduler de mensajes diferidos; nunca se entrega un push
  obsoleto.
- Gym: timer de descanso automático que suena con la pantalla bloqueada,
  steppers para registrar una sesión solo con taps, notas fijas por ejercicio
  y Wake Lock.
- Motor de doble progresión con sugerencias reproducibles, modo retorno,
  check de estado, regla de codo (PROTECTED), sustitutos, calculadora de
  discos, resumen post-sesión y detector de deload.
- Avisos de bloques del día solo cuando cambia la actividad.
- Todo valor por defecto es configurable (por ejercicio o en `/ajustes`).

### Cliente Android (features 41-46)
- Token de sesión para clientes nativos (Bearer), aceptado en todas las rutas
  protegidas además de la cookie.
- Endpoints de lectura para el móvil sobre los loaders existentes; la web usa
  las mismas funciones.
- Soporte para el entreno offline del teléfono: horas del cliente acotadas,
  `finish` idempotente y descanso sin Web Push.
- Contrato `docs/mobile-api.md`, con header `X-Client` y 426 para versiones
  viejas.
- Nombre e íconos "Kairos" en la web y un preset de paleta "Kairos".
- Tiempo de uso: totales diarios del celular y de la PC (ActivityWatch) por
  app y categoría, subidos cada 3 min; la PC con un token que solo sube. Sin
  títulos ni URLs.
- La app Android se planifica y construye en su propio repo; este repo solo
  aporta el backend.

### Checklist de entrada y salida (feature 47)
- Orden de cada sesión de gym: calentamiento de entrada, series de
  aproximación (en el logger), fuerza, caminata inclinada de 20 min y
  estiramiento de salida.
- Por tipo de sesión (Push, Pull, Legs A, Upper, Legs B), una lista "Entrada"
  y otra "Salida"; cada ítem tiene id estable, título y descripción. El
  contenido vive en un archivo del repo y se cambia sin migrar.
- Las marcas se guardan por sesión (fecha y tipo de sesión) y se consultan y
  marcan por API para la app móvil.
- El historial muestra si entrada y salida se completaron y un indicador
  semanal de cumplimiento. Es una prueba de 1 semana.

### Fuera de alcance
iOS, series de aproximación automáticas, SDK o cuenta de Firebase, multi-tenancy,
versión local-first con Capacitor y, por ahora, un editor de rutina en la app
(la rutina se edita en el seed).

## 4. Datos
- **DailyPlan**: id, fecha (única por día), cerrado (bool), hora de inicio y
  hora de fin (HH:MM; por defecto 06:30 y 23:30), tareas varias (lista
  ordenada de textos, vacía por defecto; sin uso en la interfaz desde
  2026-11-25, solo se expone en la API de lectura).
- **Block**: id, dailyPlanId, hora de inicio (HH:MM, única dentro de su día),
  actividad (texto, puede estar vacía), completado (bool).
- **AppearanceSettings** (feature 38a): una sola fila con fondo, texto y acento
  (hex #rrggbb); sin fila se usa la paleta Grafito.
- **UsageDay** (feature 46): dispositivo (celular o PC), fecha, segundos
  totales, desbloqueos (solo celular), apps y categorías con sus segundos,
  instante de la medición. Uno por dispositivo y día.
- **UsageRules** (feature 46): una sola fila con las reglas de categorías de
  ActivityWatch de la PC; sin fila se usan las reglas por defecto.
- Se eliminan Template, TemplateTask, TemplateRecurrence y DailyTask, con sus
  datos.

## 5. Stack
- Next.js (App Router, TypeScript, Tailwind, carpeta `src/`).
- Backend: Next.js Route Handlers (`src/app/api/**`) dentro del mismo proyecto.
- ORM: Prisma.
- Base de datos: PostgreSQL gestionado en Prisma Postgres, provisionado desde
  el dashboard de Vercel (Storage), plan gratuito — accesible desde PC y
  celular una vez deployado, sin servidor propio que mantener.
- Push: librería `web-push` con claves VAPID (sin Firebase).
- Scheduler: Upstash QStash (plan gratuito, 1.000 mensajes al día) con
  mensajes diferidos, detrás de una interfaz reemplazable.
- Hash de la contraseña con bcrypt o argon2 (se decide en la spec de 30a).

## 6. Monetización
No aplica — herramienta de uso personal.

## 7. UI/UX
Minimalista, sin componentes ni pantallas de más. Tema oscuro en toda la app
(fondo casi negro, tarjetas con borde sutil, acento terracota), títulos serif
y texto sans. Navegación: Hoy e Historial. Hoy replica la referencia
`blueprint/reference/planificacion-por-bloques.png`: formulario de fecha,
inicio y fin con "Generar día" y "Vaciar"; grilla de bloques con la hora en
24 h (las en punto en negrita, las medias atenuadas), la actividad y un
checkbox por fila; panel lateral "Actividad en la PC" (solo escritorio); pie "Se guarda
automáticamente". Debe verse bien en móvil (viewport angosto) — es el uso
principal desde el celular.
**Rediseño Esencial (feature 38, decidido 2026-12-04):** reemplaza el tema
oscuro terracota y los títulos serif. Fuente del sistema, sin tarjetas ni
sombras, filas de 44 px con líneas finas, barra inferior Hoy · Historial ·
Winter Arc · Fitness · Más. El usuario elige libremente fondo, texto y acento
(paleta guardada en la base de datos); el resto de colores se deriva y la app
solo avisa si el contraste falla. Fuente de verdad visual: `DESIGN.md`, mundo A.
Instalable como PWA en el celular (ícono en la pantalla de inicio, se abre a
pantalla completa sin barra del navegador). Sin conexión muestra una pantalla
simple de "Sin conexión"; no hay lectura ni edición offline. Desde la feature
45 la app se llama **Kairos**, con íconos desde `docs/brand/`.

## 8. Despliegue
Vercel, con Prisma Postgres (provisionado desde el dashboard de Vercel) como
base de datos — accesible desde PC y celular vía la URL pública una vez
deployado. La instalación como PWA requiere HTTPS, que la URL de Vercel ya
provee. Plan Hobby de Vercel: su cron (una vez al día) no sirve para avisos
puntuales, de ahí QStash.

Variables de entorno nuevas (features 30+): `APP_PASSWORD_HASH`,
`SESSION_SECRET`, `API_READ_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
`VAPID_SUBJECT`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`,
`QSTASH_NEXT_SIGNING_KEY` y `APP_BASE_URL`.
