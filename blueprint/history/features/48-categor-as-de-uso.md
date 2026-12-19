# Feature: Categorías de uso

**From build-plan:** feature 48
**Build attempt:** 1
**Branch:** feature/categor-as-de-uso
**Status:** verified

## Goal

"Actividad en la PC" classifies the day the way the user sees it. Kairos' own
rules, in one repo file, run on top of the ActivityWatch categories and decide
by app, by site and, for YouTube, by video title. The upload script uses the
same rules, so the phone shows the same PC totals as the web.

## Requirements

Copied from `blueprint/context/decisions.md`.

- «cosas de steam, riot que estan sin categoría deberian ser games / distract, y cosas como youtube y x tambien van en games / distract, la categoría work esta muy bien solo que toca añadir o mejor dicho saber como identificar que es work si estoy en la web... code y claude work perfecto, warp.exe debe ser work»
- «w3schools fue una cosa de trabajo»
- LinkedIn and Get on Board in Work: «Sí»
- «youtube no siempre es distract... puedes leer el título e inferirlo [...] porque puede ser video de distract o puede ser video de aprendizaje»
- The PC script may read titles and domains from ActivityWatch inside the PC; only totals are uploaded: «para el 3 sí»

## Evidence (measured 2026-12-18, read-only)

- The web watcher sees only part of Chrome: for most of the time, the window's
  page title is one it never saw. It keeps reporting its last tab meanwhile, so
  joining by time would count a social site as GitHub. **Join by page title,
  never by time.**
- The title join finds what titles alone cannot name: exercise pages and Claude
  artifacts opened in Chrome (`claude.ai`).
- A prototype of these rules cut the Uncategorized time to a small fraction on
  each day tried.
- A keyword test over one month of YouTube titles caught the programming and AI
  videos. "Explained" matched a game video and is left out; piano tutorials need
  an exclusion.
- The new query takes about 0.3 s for a full day; the limit is 2 s.

## In scope

- `src/lib/activitywatch/kairos-rules.ts`: the editable lists below and a pure
  classifier.
- Query and summary changes so the category comes from the classifier, with
  ActivityWatch's category as fallback.
- `PcTimePanel`: visible names, a color per site, "Otros" that opens.
- Upload script: same query and classifier; app rules added to the uploaded
  rules.
- `docs/activitywatch.md` and the usage section of `docs/mobile-api.md`.

## Out of scope

- The phone's usage on the web (a separate feature).
- The Android app. It shows the stored names ("Media"), and renaming them there
  is a change in its own repo.
- Changing the user's ActivityWatch settings, or editing rules from the UI.
- Any AI service: titles never leave the PC.
- Recomputing days uploaded before yesterday.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then stop for one review.
Checkpoint commits are disabled. `/complete` creates the final commit.

## Build steps

- [x] 1. **Rules and classifier.** Add `kairos-rules.ts` with the lists under
      Data / contracts and `classifyWindow({ app, title, domain })`, which
      returns `{ path, site } | null`.
      Done when tests prove: `TFTClient-Win64-Shipping.exe`, `steam.exe` and
      `Riot Client.exe` are `Media > Games`; `warp.exe` is Work;
      `Ejercicio 1 - Variables - Google Chrome` with domain
      `w3schools.com` and `Mi artefacto · Tablero - Google Chrome` with
      `claude.ai` are Work; `Inicio / X - Google Chrome` with no domain is
      `Media > Social Media`; an X post that mentions Claude stays Media;
      `FastAPI Full Course for Beginners - YouTube - Google Chrome`
      is `Work > Learning`; a TFT video, `A Strange Game Ending: Explained` and a piano tutorial stay `Media > Video`; LinkedIn is Work;
      an unknown page returns null; `notgithub.com` does not match `github.com`.
- [x] 2. **Query and summary.** `buildQuery` returns the active time merged by
      `app`, `title`, `$category`, plus the web bucket merged by `title` and
      `$domain` (an empty list when there is no web bucket).
      `summarizePeriod` joins them by page title, classifies each entry, and
      derives `categories`, `apps`, `appDetails` and `appCategory` from that one
      list. `DISTRACTION_CATEGORIES` becomes all of `Media`.
      Done when tests prove: categories and apps add up to the same active
      total; the scaling of a too-long total still holds; a title with a
      "(3) " counter still joins; a title seen on two domains takes the one
      with more time; malformed events are skipped; learning video time is not
      distraction and game time is.
- [x] 3. **Panel.** Show `Media` as "Games / Distract" and `Uncategorized` as
      "Sin categoría". Each detail row has its category's dot, with the name
      for screen readers. Known sites group under their name, and YouTube can
      appear twice (Work and Games / Distract). "Otros (N)" opens like
      "Otras (N)" already does.
      Done when, on the user's real 2026-12-18 data, W3Schools is one green
      row, X and Twitch are red, "Otros" lists its pages, and Sin categoría is small. Checked in the user's Chrome.
- [x] 4. **Upload and docs.** The script uses `buildQuery`; `buildTotalsQuery`
      and its tests go away. `buildRulesBody` appends the Kairos app rules, so
      the phone classifies X, games and similar apps the same way. Update the
      script header and both docs.
      Done when tests prove that no title, site or domain reaches a body and
      every uploaded regex is 500 characters or less; `npm run usage:upload --
      --dry-run` shows the same category totals as the panel; `npm test`,
      `npm run lint` and `npm run build` pass.

## Files / areas

- `src/lib/activitywatch/kairos-rules.ts` (new, with tests)
- `src/lib/activitywatch/{query,summary,titles,config,client}.ts` and tests
- `src/components/activitywatch/PcTimePanel.tsx`
- `src/lib/usage/pc-upload.ts` and test, `scripts/usage-upload.ts`
- `docs/activitywatch.md`, `docs/mobile-api.md`

## Data / contracts

Stored paths keep the `Work`, `Media` and `Comms` roots, so the API and Android
do not change. No migration.

**Order, first match wins:**

1. Browser (`chrome.exe`): the site, by joined domain or, without one, by title.
   YouTube goes to `Work > Learning` when the title matches the learning
   pattern and not its exclusions.
2. The app rules.
3. ActivityWatch's own category.

**Domain match:** the domain itself or a subdomain of it. **Title join:** equal
after dropping " - Google Chrome" and a leading "(N) ".

| Path | Sites |
|---|---|
| `Work > Programming` | github.com, stackoverflow.com, vercel.com, vercel.app, console.aws.amazon.com, signin.aws.amazon.com, warp.dev, claude.ai, claude.com, claude.dev, chatgpt.com, arielbailon.dev, taskdesk.dev, localhost, 127.0.0.1 |
| `Work > Learning` | w3schools.com, freecodecamp.org, neetcode.io, roadmap.sh, tutorialspoint.com, fastapi.tiangolo.com, docs.astral.sh, readthedocs.io, python.org, datatalks.club, datacamp.com |
| `Work > Jobs` | linkedin.com, getonbrd.com |
| `Media > Video` | youtube.com (unless learning), twitch.tv, kick.com, AnimeFLV, Pelota Libre |
| `Media > Social Media` | x.com |
| `Media > Comics` | ManhwaWeb |
| `Media > Games` | TFT guides, by title |

| Path | Apps (start of the name, any case) |
|---|---|
| `Media > Games` | TFTClient, League of Legends, LeagueClient, Riot Client, SlayTheSpire, Hollow Knight, steam |
| `Work > Programming` | warp, WindowsTerminal, mintty, qemu-system, Docker Desktop, PonyMux |

For the phone, the uploaded app rules also cover X, Twitch, Kick, TFT and
LinkedIn by exact app name. Code and Claude already match the user's
ActivityWatch rules.

**Learning pattern:** whole words, any case. Courses and formats (course, curso,
lecture, bootcamp, zoomcamp, tutorial, leetcode); software topics (programming,
software, engineering, backend, system design, python, fastapi, typescript, sql,
databases, ci/cd, docker, aws, api); AI (llm, ai agents, claude, openai,
anthropic); channels (3Blue1Brown, ByteByteGo, Fireship, DataTalks).
**Exclusions:** piano, synthesia, gameplay, reacciona, reacts, music, lyrics,
letra, playlist, TFT.

## Testing

- Vitest next to the source for steps 1, 2 and 4, with titles from the evidence.
- Manual check of the panel in the user's Chrome against real data.
- `npm run usage:upload -- --dry-run` before any real upload.

## Notes for the AI

- The scheduled task runs the script from this checkout every 3 minutes and
  uploads to production. While building, a half-done step would upload wrong
  totals. Agree with the user on pausing the task before step 2, or build in a
  separate worktree.
- The regexes also run on Android (Kotlin). Keep the app rules to plain syntax.
- ActivityWatch rejects `//` in a query.
- Domains and titles stay in browser or script memory: never logged or stored.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":8887,"specSha256":"57d4c9f57850c0491abbbe7cd0d23c0406c26e345f263f47942401f865707558","branch":"refs/heads/feature/categor-as-de-uso","head":"095675f7f812bf1ec3ae7ec8f8c6775ef523420e","baseRef":"refs/heads/master","baseCommit":"095675f7f812bf1ec3ae7ec8f8c6775ef523420e","sourceTree":"36f2e294c31ba50d014411112027d550c5ea5174","landing":"local-merge","absentOptional":[]} -->
