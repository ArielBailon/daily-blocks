# Decisions

- [46a] **Por dispositivo.** El celular y la PC se guardan y se muestran por separado, sin una suma combinada.
- [46a, 46b] **Rango.** Hoy y los 7 días anteriores.
- [46a, 46b] **Fecha.** El que mide manda la fecha del día que midió (`YYYY-MM-DD` en America/Guayaquil). El servidor la acepta solo si está entre hoy − 7 y hoy, con su propio reloj (`resolveToday`/`toDateKey`). Fuera de eso responde 400. Es una excepción a la regla "el cliente nunca manda hoy". Aquí la fecha no dice qué día es hoy, sino a qué día pertenecen unos totales ya medidos. Por qué: si el servidor pusiera la fecha, una subida cerca de la medianoche caería en el día equivocado.
- [46a, 46b] **Reemplazo completo.** Cada subida trae el día completo y reemplaza lo guardado de ese dispositivo y ese día, sin sumar.
- [46a, 46b] **`measuredAt`.** Cada subida trae el instante en que se midió. Si lo guardado ya es más nuevo, la subida no lo pisa: responde 200 con `stored: false`. Así una subida atrasada, por ejemplo de la cola sin red del celular, no deja totales viejos.
- [46a, 46b] **Cambios.** Los clientes suben solo si el día cambió desde la última subida, con una huella local. El servidor no necesita detectarlo.
- [46a, 46b] **Token de la PC.** Es la variable de entorno nueva `USAGE_PC_TOKEN`, al estilo de `API_READ_TOKEN`: mínimo 32 caracteres; si no existe, el token queda apagado. Solo abre dos rutas: `PUT /api/usage/days/<fecha>/pc` y `PUT /api/usage/rules`. Cualquier otra ruta o método con ese token responde 401. La sesión (cookie o Bearer) abre todas las rutas de uso.
- [46a] **Historial.** Sin trabajo de borrado: son 2 filas por día. El GET solo sirve la ventana de 8 días.
- [46] **Fuera de alcance.** Mostrar el uso del celular en la web. Sumar los dos dispositivos. Detalle por título, sitio o URL. Alertas de uso. Borrar días viejos. Lo del repo Android (25b y 25c se hacen allá).
- [36] cancela la feature 36 por ahora
- [all] el tema de las mancuernas déjalo en kg, usaremos todo en kg
- [all] Mancuernas: opción «b»: los números que anoté se tratan como kg y no se convierte el historial.
- [all] Peso muerto rumano con barra: «usa la que ya existe» (`peso-muerto-rumano`). «pullthrough ya no haremos, haremos peso muerto».
- [all] Progresión solo tras 2 sesiones (regla global): «si».
- [all] Descarga sugerida también por dolor de codo mayor a 3/10 en 14 días y por 6 semanas de entrenamiento sin descarga: «si».
- [all] «la elevacion la hago en la maquina de sentadillas».
- [all] Jalón al pecho, prensa, extensión y curl femoral pasan de `FAST` a `NORMAL`; elevaciones de piernas 8–12 y pullover 10–12: «sí, aplica los ajustes».
- [all] Fotos de las máquinas fuera de git: «añade las fotos al gitignore».
