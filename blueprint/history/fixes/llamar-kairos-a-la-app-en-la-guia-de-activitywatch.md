# Fix: Llamar Kairos a la app en la guia de ActivityWatch

**Type:** Fix
**Status:** verified
**Branch:** fix/llamar-kairos-a-la-app-en-la-guia-de-activitywatch
**Fixes:** F-23

## The problem

La web se llama Kairos desde la feature 45, y el README enlaza
`docs/activitywatch.md`. Pero esa guía aún dice "Depth30" en su título
(`docs/activitywatch.md:1`) y en su primera frase (`docs/activitywatch.md:3`).
El resto de la guía ya dice Kairos (por ejemplo, la sección "Subida del uso a
Kairos" y `https://kairos.arielbailon.dev`).

## The fix

Cambiar "Depth30" por "Kairos" en esas dos líneas y nada más.

- No toco `docs/mobile-plan.md`, que también dice Depth30: es un plan histórico
  que habla del nombre de la app cuando se escribió.

## Build steps

- [x] **1. Kairos en la guía.** El título pasa a "ActivityWatch en Kairos" y la
  primera frase empieza por "Kairos puede mostrar".
  **Done when:** `rg -n -i "depth30" docs/activitywatch.md` no da resultados, y
  `git diff --stat` solo muestra `docs/activitywatch.md` (más los archivos de
  Blueprint).

## Verify

- `rg -n -i "depth30" docs/activitywatch.md` no da resultados.
- Leer el diff: solo cambian esas dos líneas. No hay código ni nada que probar en
  la app.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":1242,"specSha256":"7ef4dddd5c722795068474387c177f2aefd25ccda26e71f0b668bd95371d36a5","branch":"refs/heads/fix/llamar-kairos-a-la-app-en-la-guia-de-activitywatch","head":"57e08837211957e650f7a9acc35cefaa1b95631c","baseRef":"refs/heads/master","baseCommit":"57e08837211957e650f7a9acc35cefaa1b95631c","sourceTree":"3eb87cf2196eff22008ebc0360ee3e1a302abbf1","landing":"local-merge","absentOptional":[]} -->

## Findings

### llamar-kairos-a-la-app-en-la-guia-de-activitywatch/F-23 [P3] closed - The ActivityWatch guide still calls the app Depth30

**File:** docs/activitywatch.md:1
**Found:** 2026-12-17 by /audit (scope: current; lens: quality)
**Why it matters:** The web app is named Kairos since 45, and the new README links to this guide,
but its title and first line still say Depth30.
**Suggested fix:** Say Kairos in those two lines. Current requirement lost: None.
**Resolution:** Fixed in fix/llamar-kairos-a-la-app-en-la-guia-de-activitywatch: the title and first
sentence say Kairos. Closed 2026-12-17 by /audit (scope: current): the diff changes only those two
lines, no Depth30 is left in the guide or the README, and the rest of the guide already said Kairos.
