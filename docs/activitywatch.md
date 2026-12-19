# ActivityWatch en Kairos

Kairos puede mostrar qué hiciste en la PC durante cada bloque leyendo
[ActivityWatch](https://activitywatch.net/), que corre en tu PC en
`http://localhost:5600`.

La integración es 100% del navegador: la app en Vercel no puede llegar a tu PC,
así que es el navegador de la PC el que consulta ActivityWatch directamente.
Desde la feature 46 se guardan en la base de datos los totales diarios por app
y categoría (ver "Tiempo de uso" en `docs/mobile-api.md`); los títulos de
ventana y las URLs siguen sin salir de la PC.

El panel "Tiempo de uso" tiene dos pestañas: "PC" lee ActivityWatch y "Celular"
muestra lo que subió la app Android (hoy y los 7 días anteriores), también con
ActivityWatch apagado.

Por ahora es solo para escritorio: en pantallas angostas (el celular) no se
muestra nada ni se hace ninguna consulta.

## Estado en la barra de navegación

- Un punto discreto: ActivityWatch está conectado.
- "ActivityWatch no disponible": ActivityWatch está apagado o el navegador lo
  bloquea por CORS. Desde la app no se puede distinguir entre los dos casos.
  Revisa que ActivityWatch esté corriendo y que la configuración de abajo esté
  aplicada.

## Configurar CORS (Windows, aw-server en Python)

ActivityWatch solo acepta pedidos del navegador desde los orígenes que tenga
permitidos. Esta configuración es para el servidor en Python (`aw-server`), el
que viene en el instalador de ActivityWatch v0.13. Puedes confirmar la versión
en `http://localhost:5600/api/0/info`.

1. Cierra ActivityWatch desde el ícono de la bandeja del sistema (Quit).
2. Abre este archivo (cambia `<usuario>` por tu usuario de Windows):

   ```text
   C:\Users\<usuario>\AppData\Local\activitywatch\activitywatch\aw-server\aw-server.toml
   ```

3. En la sección `[server]`, quita el `#` de `cors_origins` y deja los dos
   orígenes separados por coma:

   ```toml
   [server]
   cors_origins = "https://kairos.arielbailon.dev,http://localhost:3000"
   ```

   No cambies la sección `[server-testing]`.

4. Abre ActivityWatch de nuevo.

Para comprobarlo, este comando debe responder con
`Access-Control-Allow-Origin: http://localhost:3000`:

```bash
curl -s -o /dev/null -D - -H "Origin: http://localhost:3000" http://localhost:5600/api/0/info
```

> Si usas el servidor en Rust (`aw-server-rust`), el archivo es
> `C:\Users\<usuario>\AppData\Local\activitywatch\aw-server-rust\config.toml`
> y la clave es `cors`, una lista, en el nivel superior del archivo. Esta app
> se probó con el servidor en Python.

## Permiso de red local en Chrome

La primera vez que abras `https://kairos.arielbailon.dev` con
ActivityWatch corriendo, Chrome puede preguntar si el sitio puede acceder a
dispositivos de tu red local. Acepta para que la integración funcione. Si lo
rechazaste, puedes cambiarlo en la configuración del sitio (el ícono a la
izquierda de la URL).

## Otra dirección de ActivityWatch

Si ActivityWatch no corre en `http://localhost:5600`, define
`NEXT_PUBLIC_AW_URL` con su dirección (por ejemplo en `.env.local`, o en las
variables de entorno de Vercel). Se incorpora al compilar, así que hay que
volver a desplegar después de cambiarla.

## Categorías

Cada ventana se clasifica así, y gana lo primero que coincida:

1. **Sitio, en Chrome.** Por el dominio que vio la extensión web de
   ActivityWatch para ese título de página o, si no lo vio, por el título.
2. **App.** Juegos, terminales y similares, por el nombre del programa.
3. **ActivityWatch.** Las categorías que tengas en Settings > Categorization.
   Si no se pueden leer, se usan las que trae por defecto.

Los pasos 1 y 2 salen de `src/lib/activitywatch/kairos-rules.ts`. Para cambiar
la categoría de un sitio o una app, edita ese archivo y haz push.

- **Nombres:** el panel muestra `Media` como "Games / Distract" y
  `Uncategorized` como "Sin categoría". Los nombres guardados no cambian.
- **YouTube:** cuenta como Work (`Work > Learning`) si el título parece de
  aprendizaje (cursos, programación, IA); si no, como distracción. Si el título
  no dice de qué trata el video, cuenta como distracción.
- **Dominio por título, no por hora:** la extensión solo ve el perfil de Chrome
  donde está instalada, y mientras usas otro sigue reportando su última
  pestaña.
- **Distracción:** todo lo que está en `Media`, con sus subcategorías.

## Subida del uso a Kairos

Para ver el uso de la PC en el celular, un script en la PC lee ActivityWatch
cada 3 minutos y sube a Kairos los totales de hoy y de ayer por app y
categoría, y las reglas de categorías (las tuyas de ActivityWatch y las de apps
de Kairos). Lee los títulos de ventana y los dominios dentro de la PC para
clasificar igual que la web, pero nunca los sube. Cada día y las reglas se suben
solo si cambiaron desde la última subida con éxito.

### Configuración

1. En Vercel, define `USAGE_PC_TOKEN` (32 caracteres o más) y vuelve a
   desplegar. Ese token solo puede subir el uso de la PC. Para generarlo:

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

2. En la PC, crea `.env.local` en la raíz del repo (no se sube a git) con la
   dirección de Kairos y el mismo token:

   ```
   KAIROS_URL=https://tu-kairos.example
   USAGE_PC_TOKEN=<el mismo token>
   ```

3. Prueba sin subir nada:

   ```
   npm run usage:upload -- --dry-run
   ```

   Muestra lo que subiría para hoy, ayer y las reglas. Después,
   `npm run usage:upload` sube de verdad y escribe una línea por cada cosa:
   `subido`, `sin cambios` o el error.

### Tarea programada (Windows)

La tarea corre `scripts\usage-upload.cmd` cada 3 minutos mientras tengas la
sesión iniciada. `conhost.exe --headless` evita que se abra una ventana.
Desde el Símbolo del sistema (`cmd`), cambiando la ruta por la de tu repo:

```
schtasks /Create /TN "Kairos\Subida de uso" /SC MINUTE /MO 3 /TR "conhost.exe --headless \"C:\ruta\al\repo\scripts\usage-upload.cmd\"" /F
```

Ver, correr ahora y borrar:

```
schtasks /Query /TN "Kairos\Subida de uso" /V /FO LIST
schtasks /Run /TN "Kairos\Subida de uso"
schtasks /Delete /TN "Kairos\Subida de uso" /F
```

- **Log:** `%LOCALAPPDATA%\Kairos\usage-upload.log` tiene la salida de la
  última corrida. El "Último resultado" de la tarea siempre es 0, porque
  `conhost --headless` no pasa el código de salida; los errores se ven en el
  log.
- **Estado:** `%LOCALAPPDATA%\Kairos\usage-upload.json` guarda las huellas
  de lo último que se subió con éxito, nunca el token. Si lo borras, la
  siguiente corrida vuelve a subir todo.
- Si ActivityWatch está apagado, la corrida no hace nada. Si Kairos no
  responde, la siguiente corrida reintenta.
- En una laptop, Windows puede no iniciar la tarea con batería: revisa
  Programador de tareas > la tarea > Condiciones.
