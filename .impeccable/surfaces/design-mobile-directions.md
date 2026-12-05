---
version: 1
slug: "design-mobile-directions"
primary_target: "design/mobile-directions"
related_targets: []
---

Scope: exploración de 5 direcciones visuales para toda la app móvil Depth30 (12 vistas), modo Operate. Uso: un usuario, móvil, marcar bloques en segundos y registrar series entre descansos con una mano. Salida: canvas de diseño, no código de producción.

## Direction contract

### A · Esencial (pinned by the user)
THESIS: la app más rápida de leer y marcar; rechaza tarjetas, sombras y adornos del dashboard por defecto.
OWN-WORLD: paleta totalmente libre (fondo, texto, acento) con aviso de contraste; superficies y estados derivados de esas tres; tipografía del sistema; densidad japonesa de módulos con líneas finas.
STORY: ves el bloque actual y lo marcas con el pulgar; ajustas la app a tus colores sin romper la lectura.
FIRST VIEWPORT: cabecera de una línea con progreso, lista densa de bloques de 44 px, check a la derecha, barra inferior.
FORM: seed: none (pinned) — "minimalista orientada a eficiencia… dejar al usuario que utilice una paleta de colores", "Totalmente libre".
RAISES: Japanese high-density (densidad de módulos con líneas finas); variable-font specimen (jerarquía solo por tamaño).

### B · Partitura
THESIS: el día como partitura: los bloques son compases, el ahora es un cabezal de lectura; rechaza la lista de tareas plana.
OWN-WORLD: laca negra de piano, marfil, rojo del fieltro y latón para récords; títulos en Bodoni Moda, cuerpo de sistema; pentagrama de 5 líneas.
STORY: lees de un vistazo qué voz (etiqueta) suena ahora y qué compases ya tocaste.
FIRST VIEWPORT: pentagrama del día arriba (un compás por hora, notas llenas = hecho), lista estándar debajo, barra inferior.
FORM: candidato 5 de 7; seed:a6434890910eaef2.
RAISES: botanical folio (todas las partituras a la misma escala exacta); type specimen (contraste de tamaño).

### C · Aeropuerto amarillo
THESIS: solo la próxima decisión, a escala monumental; rechaza mostrar todo a la vez.
OWN-WORLD: banda amarilla de señalética sobre negro, pictogramas blancos en cuadro negro, sans humanista (Hind); amarillo reservado a ahora/siguiente y acción principal.
STORY: en el gym o caminando sabes qué toca y en cuánto, en un segundo.
FIRST VIEWPORT: banda fija con el bloque actual y el siguiente con su hora; lista debajo; barra inferior.
FORM: retador del catálogo wayfinding-cartography-signage-terminal-yellow-wayfinding; seed:a6434890910eaef2.

### D · Cuaderno Deep Work
THESIS: la planificación en papel cuadriculado, con tramos a lápiz y tachado al cumplir; rechaza la UI de calendario genérica.
OWN-WORLD: papel blanco con cuadrícula de 5 mm azul claro, grafito, marcador fluorescente para el ahora, bolígrafo rojo que encierra récords; Patrick Hand para lo escrito, sistema para la UI.
STORY: planificas como en tu cuaderno y lo hecho queda tachado, honesto.
FIRST VIEWPORT: hoja cuadriculada con tramos y corchetes, banda de marcador en el ahora, barra inferior.
FORM: candidato 1 de 7 (elección de Impeccable); seed:a6434890910eaef2.
RAISES: doujin catalog (el estado marcado se encierra a mano).

### E · Mixtape
THESIS: el día como cara A y cara B de un casete, con tiempos que deben caber; rechaza el reloj de 24 h.
OWN-WORLD: cartulina blanca rayada, tinta de bolígrafo azul, lápiz para lo pendiente, franja roja de marca; Kalam a mano, sistema para la UI.
STORY: ves qué tema suena, cuánto dura cada cara y si te pasas.
FIRST VIEWPORT: selector Cara A / Cara B con su duración total, lista de temas con tiempos a la derecha, barra inferior.
FORM: retador del catálogo vernacular-ephemera-cassette-j-card; seed:a6434890910eaef2.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
