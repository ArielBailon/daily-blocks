# Fix: Cambio de rutina Lunes · Push

**Type:** Fix
**Status:** verified
**Branch:** fix/cambio-de-rutina-lunes-push

## The problem

The "Lun · Push" routine changes two slots:

- Slot 2: "Press plano con barra" becomes "Press de pecho horizontal en
  máquina de palancas", 3×8–10, RIR 2.
- Slot 4: "Press de hombro en máquina" becomes "Press militar con barra de
  pie", 3×6–8, RIR 2.

The routine lives in `src/lib/fitness/seed-data.ts` and `prisma/seed.ts`
upserts it. Past sessions reference `Exercise` rows by id, so the two
outgoing exercises must stay in the catalog, marked inactive. That keeps
History, Progress and PRs working. Progress does not filter by `active`, and
the routine is replaced wholesale on each seed. Sessions already started keep
their own snapshot, so they do not change.

## The fix

Data only. No schema change, no migration and no engine change.

**Catalog (`EXERCISES` / `EXERCISE_PARAMS`):**

| Slug | Name | Muscles | Category · equipment · speed | Substitutes | Active |
|---|---|---|---|---|---|
| `press-pecho-maquina-palancas` (new) | Press de pecho horizontal en máquina de palancas | pecho 1, deltFront ½, tríceps ½ | COMPOUND_MAIN · MACHINE · NORMAL | `press-plano-mancuernas` | yes |
| `press-militar-barra-pie` (new) | Press militar con barra de pie | deltFront 1, deltLat ½, tríceps ½ | COMPOUND_SECONDARY · BARBELL · PROTECTED | `landmine-press-una-mano` | yes |
| `landmine-press-una-mano` (new, alternative) | Landmine press de pie a una mano | deltFront 1, pecho ½, tríceps ½ | COMPOUND_SECONDARY · BARBELL · NORMAL | — | yes |
| `press-plano-mancuernas` | (unchanged) | (unchanged) | (unchanged) | — | **reactivated** (a substitute must be active) |
| `press-plano-barra` | (unchanged) | (unchanged) | (unchanged) | — | **no** (retired) |
| `press-hombro-maquina` | (unchanged) | (unchanged) | (unchanged) | — | **no** (retired) |

- The muscle maps of the two new routine exercises equal the ones they
  replace, so weekly volume does not change.
- New slugs give new ids, so PRs and history for the new exercises start
  from zero.
- PROTECTED uses the existing global elbow rule (decided 2026-12-02): it
  holds the weight at elbow ≥ 4 in the last completed session with a
  PROTECTED exercise, and deloads at ≥ 7. The rule stays as it is.

**Fixed notes (`Exercise.notes`, user-owned):** `ExerciseSeed` gains an
optional `notes`. The seed writes it when it creates the row, or for an
existing row only when `notes` is null. A note you already set is never
overwritten.

- `press-pecho-maquina-palancas`: "Asiento: agarres a la altura de los
  pezones; empujar recto al frente; codos a 45–60°; no bloquear de golpe.
  Altura del asiento: __"
- `press-militar-barra-pie`: "Glúteos y abdomen apretados, sin arquear la
  zona lumbar; barra en línea recta junto a la cara; no bloquear el codo de
  golpe; parar si el codo pasa de 3/10"
- `press-plano-mancuernas`: "Agarre semineutro"

**Routine "Lun · Push":** order, sets, reps and RIR match the requested
table. The alternative's rep range goes in the slot note, following the
existing `pull-through-polea` precedent, because a substitution keeps the
slot's target:

- Slot 2: `press-pecho-maquina-palancas` 3×"8–10" RIR 2, note
  "Alternativa: press plano con mancuernas, agarre semineutro, 3×8–10"
- Slot 4: `press-militar-barra-pie` 3×"6–8" RIR 2, note
  "Alternativa: landmine press de pie a una mano, 3×10, RIR 2"

The other days, and lateral raises at 4×12 RIR 1, do not change.

**Workout Engine plan:** the phases prompt is not in the repo. The plans say
"la rutina se edita en el seed", so `seed-data.ts` is the only place to
update.

## Build steps

1. [x] **Seed data, seed script and tests.** Apply the catalog, notes and
   routine changes in `seed-data.ts`. Write `notes` in `prisma/seed.ts`
   (create, or `updateMany` where `notes` is null). In `seed-data.test.ts`,
   add a test that pins the Push day (slugs, sets, reps, RIR in order) and
   checks that the two retired slugs are inactive. Adjust the comment in
   `volume.test.ts` that names "flat".
   **Done when:** `npm test`, `npm run lint` and `npx tsc --noEmit` pass.
2. [x] **Apply and verify the seed.** Run `npm run db:seed` twice against the
   configured database (ask first: it writes the real catalog) and confirm
   the second run changes nothing. `npx prisma migrate status` reports no
   pending migrations.
   **Done when:** Workout shows "Lun · Push" with the nine exercises in
   order. Slot 2 offers press plano con mancuernas as a busy-machine
   substitute and slot 4 offers landmine press. Past sessions with press
   plano con barra still open in History and appear in Progress.

## Verify

- `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- In the app, on `/fitness/workout`, expand Lun · Push and check the table.
  In a session, check the fixed notes on slots 2 and 4. Open an old Monday
  session in History.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":4985,"specSha256":"2598a5a37125e611f09bcc6b7c925b2ad96b5475515f729deb98037eb188f903","branch":"refs/heads/fix/cambio-de-rutina-lunes-push","head":"8b1d4c15a261f1060f15cf817c45b4192c53cc0f","baseRef":"refs/heads/master","baseCommit":"8b1d4c15a261f1060f15cf817c45b4192c53cc0f","sourceTree":"1318e6095dcaac2281d349f1d3733725cf495937","absentOptional":[]} -->
