# Feature: GitHub y carpeta local

**From build-plan:** feature 51b
**Build attempt:** 1
**Branch:** `feature/github-y-carpeta-local`
**Status:** verified

## Goal

El nombre "daily-blocks" desaparece también de GitHub y de la PC: el repo y la
carpeta local pasan a llamarse `kairos-web`, sin que dejen de funcionar Vercel, la
subida de uso ni la memoria de Claude Code.

## Requirements

Del build plan (51 y 51b), palabra por palabra:

> Kairos como único nombre - "daily-blocks" y "Depth30" desaparecen del
> código, los documentos vivos, GitHub y la carpeta local. El repo pasa a
> llamarse `kairos-web`, la pareja de `kairos-android`.

> 51b. GitHub y carpeta local - renombrar el repo en GitHub (el link
> viejo redirige), su descripción y su web
> (`https://kairos.arielbailon.dev`), la URL de `origin` y la carpeta
> local. Con la carpeta cambian la ruta de la tarea de Windows "Subida
> de uso" y la carpeta de memoria de Claude Code. Comprobar que Vercel
> sigue conectado al repo y que la subida de uso funciona. La carpeta
> se renombra con el editor y las sesiones cerrados.

De `decisions.md`:

- [51, 54] Nombre del repo, nombre de la sección, tipos de Entertainment (Serie, Película, Anime, Manga, Otro) y de Resources (Estudio, Guía, Artículo, Otro), y rating entero de 0 a 10: «kairos-web, Biblioteca, esos tipos y rating en enteros, confirmado» (2026-12-23).
- [51, 52, 53, 54] Sin push hasta terminar: «no haremos ningun push a origin hasta que termine todo este development» (2026-12-23).
- [51b] Propuestas de la spec, aprobadas al ejecutar `/implement` sin cambios: la descripción del repo en GitHub es «Planificador personal por bloques de 30 minutos, con entrenos, foco y biblioteca» y la carpeta local se llama `kairos-web`, igual que el repo (2026-12-24).

## In scope

- En GitHub: nombre del repo, descripción y web.
- En local: la URL de `origin`, el nombre de la carpeta, la ruta de la tarea
  `\Kairos\Subida de uso` y la carpeta de Claude Code de este proyecto.
- Comprobar Vercel, la subida de uso y que el proyecto funciona en su sitio nuevo.

## Out of scope

- El push a `origin`. Se pregunta aparte, al terminar, y antes tiene que estar
  instalada la versión de `kairos-android` sin Winter Arc. Hoy su código todavía
  tiene esa pestaña.
- El nombre del proyecto dentro de Vercel y su dirección
  `daily-blocks-mu.vercel.app`: el plan solo pide que siga conectado.
- Las menciones de `daily-blocks` en el repo `kairos-android` (documentos,
  comentarios y su historial).
- Lo que conserva el nombre antiguo a propósito desde la 51a:
  `blueprint/history/`, las citas de `decisions.md`, el texto de la 51 en el plan y
  la regla de títulos viejos de `src/lib/activitywatch/kairos-rules.ts`.
- La redirección de `depth30.arielbailon.dev`.
- Cambios de código: no hace falta ninguno.

## Build loop

`stepReview: feature`: se hacen los pasos seguidos y se presenta un solo paquete
de revisión al final. Los commits de checkpoint están desactivados. `/complete`
hace el commit final.

Hay dos paradas obligatorias:

- **Paso 1:** cambia un repo público. Se enseña qué cambia y se espera el sí.
- **Paso 3:** lo hace el usuario con el editor y todas las sesiones cerrados. La
  sesión termina ahí. Después se abre la carpeta nueva y se ejecuta `/implement`.

## Build steps

- [x] **1. GitHub y `origin`, con el sí del usuario.**
  - Antes: comprobar que `ArielBailon/kairos-web` sigue libre y crear la rama de
    trabajo.
  - Con el sí: `gh repo rename kairos-web`, `gh repo edit` con la descripción y la web
    de Data / contracts, y `git remote set-url origin` si `gh` no la cambió ya.
  - **Done when:** `gh repo view` da `kairos-web`, la descripción acordada,
    `https://kairos.arielbailon.dev` y el mismo id de repo (1383819441);
    `https://github.com/ArielBailon/daily-blocks` redirige al nombre nuevo; el link a
    la guía de `ActivityWatchStatus.tsx`, que hoy da 404, responde 200;
    `git remote -v` muestra `https://github.com/ArielBailon/kairos-web.git` y
    `git ls-remote origin` responde. `origin/master` sigue en `c6d4ec8`: no hubo push.
- [x] **2. Vercel sigue conectado.**
  - Solo mirar, en el Chrome del usuario y en una pestaña nueva: proyecto de Vercel >
    Settings > Git. Si no hay herramienta conectada a su Chrome, lo mira el usuario.
  - Si aparece desconectado, parar y preguntar. No reconectar ni desplegar sin un sí.
  - **Done when:** Vercel muestra `ArielBailon/kairos-web` como repo conectado y
    `https://kairos.arielbailon.dev` responde. La prueba completa es el despliegue
    del push final, y así se dice.
- [x] **3. Carpeta, tarea y memoria: lo hace el usuario.**
  - Antes de parar: árbol sin cambios fuera de `blueprint/`, los pasos 1 y 2 marcados
    y la actividad guardada con `/implement` como siguiente comando.
  - Dar al usuario, en el chat, la lista de qué cerrar y el bloque de PowerShell de
    Data / contracts. No ejecutarlo desde la sesión: la carpeta está en uso.
  - **Done when:** en la sesión nueva, la carpeta es
    `Desktop\Personal\kairos-web` y `daily-blocks` no existe; `git status` da la misma
    rama y los mismos cambios; la tarea `\Kairos\Subida de uso` está activa, cada 3
    minutos, y apunta a `kairos-web\scripts\usage-upload.cmd`; la carpeta
    `...-Personal-kairos-web` de Claude Code tiene `memory/` con sus 4 archivos y las
    conversaciones, y la vieja no existe.
- [x] **4. Todo funciona en el sitio nuevo.**
  - Lanzar la tarea y leer su log. Pasar `npm test`, `npm run lint` y `npm run build`
    a la vez. Si el build falla por rutas guardadas en `.next`, borrar solo `.next`,
    que se genera sola, y repetir.
  - Buscar `daily-blocks` y `depth30` en los archivos del repo.
  - **Done when:** `%LOCALAPPDATA%\Kairos\usage-upload.log` es posterior al cambio de
    carpeta y dice `subido` o `sin cambios`, sin errores; pasan los tests, el lint y
    el build; la búsqueda solo encuentra las excepciones de Out of scope y esta spec.

## Files / areas

| Área | Qué cambia |
|---|---|
| GitHub | `ArielBailon/daily-blocks` pasa a `ArielBailon/kairos-web`, con descripción y web |
| Git local | URL de `origin` en `.git/config` |
| Windows | Carpeta del repo y acción de la tarea `\Kairos\Subida de uso` |
| Claude Code | `%USERPROFILE%\.claude\projects\c--Users-Ariel-Bail-n-Desktop-Personal-daily-blocks` |
| Repo | Nada, salvo los archivos de `blueprint/` del propio flujo |

## Data / contracts

**GitHub**

| Campo | Hoy | Nuevo |
|---|---|---|
| Nombre | `daily-blocks` | `kairos-web` |
| Descripción | vacía | `Planificador personal por bloques de 30 minutos, con entrenos, foco y biblioteca` |
| Web | `https://daily-blocks-mu.vercel.app` | `https://kairos.arielbailon.dev` |

- El link viejo redirige mientras no se cree otro repo llamado `daily-blocks`.
- El repo es público y no tiene webhooks, workflows, issues ni pull requests
  abiertos que dependan del nombre.

**Qué cerrar antes del paso 3:** VS Code, todas las sesiones de Claude Code y la app
de Claude, `npm run dev` y cualquier terminal abierta dentro de la carpeta.

**Bloque para el usuario**, en una ventana nueva de PowerShell, sin permisos de
administrador:

```powershell
& {
  $ErrorActionPreference = 'Stop'
  Set-Location $env:USERPROFILE
  $personal = "$env:USERPROFILE\Desktop\Personal"
  $claude = "$env:USERPROFILE\.claude\projects"
  $prefix = 'c--Users-Ariel-Bail-n-Desktop-Personal-'
  $task = @{ TaskPath = '\Kairos\'; TaskName = 'Subida de uso' }

  if (Test-Path "$personal\kairos-web") { throw 'Ya existe la carpeta kairos-web' }
  if (Test-Path "$claude\${prefix}kairos-web") { throw 'Ya existe la carpeta de Claude para kairos-web' }

  Disable-ScheduledTask @task | Out-Null
  try {
    for ($i = 0; (Get-ScheduledTask @task).State -eq 'Running'; $i++) {
      if ($i -ge 60) { throw 'La subida de uso no termina' }
      Start-Sleep -Seconds 1
    }
    Rename-Item "$personal\daily-blocks" 'kairos-web'
    $cmd = "$personal\kairos-web\scripts\usage-upload.cmd"
    $action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$cmd`""
    Set-ScheduledTask @task -Action $action | Out-Null
  } finally {
    Enable-ScheduledTask @task | Out-Null
  }
  Rename-Item "$claude\${prefix}daily-blocks" "${prefix}kairos-web"
  Write-Host 'Listo. Abre la carpeta kairos-web y ejecuta /implement.'
}
```

- **La tarea se apaga primero** porque corre cada 3 minutos dentro de la carpeta y
  podría bloquear el cambio. Se vuelve a activar aunque algo falle.
- **`Set-ScheduledTask`** cambia solo la ruta y conserva el horario y las condiciones.
- **Si dice que la carpeta está en uso,** no ha cambiado nada: cerrar lo que falte y
  repetir.
- **La carpeta de Claude Code** guarda la memoria y las conversaciones de este
  proyecto. Tiene que renombrarse antes de abrir la carpeta nueva con Claude, que
  crearía otra vacía. Si falla solo ese paso, no abrir Claude y repetir la línea
  `Rename-Item` de esa carpeta.
- **Para deshacer:** los mismos cambios al revés; en GitHub,
  `gh repo rename daily-blocks`.

**Lo que Claude Code no traslada:** los ajustes de este proyecto en
`~/.claude.json` van por ruta. La primera vez pedirá confiar en la carpeta, y el
servidor MCP `playwright` añadido solo a la ruta vieja no aparecerá. No se edita ese
archivo a mano.

## Testing

- No hay lógica nueva, así que no hay tests nuevos. Las comprobaciones son las de
  cada "Done when".
- Estado de partida (2026-12-24, `master` en `153fc3d`): pasan los 1158 tests, el
  lint y el build, y la última subida de uso terminó bien desde la carpeta vieja.

## Notes for the AI

- No hacer push, ni siquiera para probar Vercel: un push a `master` despliega.
- El "Último resultado" de la tarea siempre es 0. Lo que vale es el log
  (`docs/activitywatch.md`).
- Los archivos sin seguimiento de Git (`.env`, `.env.local`, `node_modules`) se mueven
  con la carpeta. No copiarlos ni mostrar su contenido.
- `npm test` falla entero ("failed to find the runner") si la terminal está en `c:`
  con minúscula. Entrar antes en la carpeta con `C:` en mayúscula.
- Commits sin atribución de IA.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":10178,"specSha256":"6a76f327f8745240b99356a92b814da4893067fec438c828fe84bec2c451786c","branch":"refs/heads/feature/github-y-carpeta-local","head":"153fc3d34784080cb3068c94e939bfe8d1fd8bf7","baseRef":"refs/heads/master","baseCommit":"153fc3d34784080cb3068c94e939bfe8d1fd8bf7","sourceTree":"6edce21bf4b80dba4086638a1dad40775f3f0759","landing":"local-merge","absentOptional":[]} -->
