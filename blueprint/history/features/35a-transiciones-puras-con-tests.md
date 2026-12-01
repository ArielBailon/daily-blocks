# Feature: Transiciones puras con tests

**From build-plan:** feature 35a
**Build attempt:** 1
**Status:** verified
**Branch:** `feature/transiciones-puras-con-tests`

## Goal

A pure function that, given a day's blocks, returns the moments that deserve a
notification: one per change of activity between consecutive non-empty
blocks, comparing the tag when the block has one and the text otherwise.
Nothing is scheduled or sent yet; 35b wires it to `PushScheduler`, the lead
time, muted tags and the notification time zone.

## In scope

- **Module** `src/lib/notifications/block-transitions.ts`: no Prisma, no
  clock, no I/O.
- **Input**: the day's date key and its blocks `{ startTime: "HH:MM",
  activity: string, tag: BlockTag | null }`, in any order (sorted by
  `startTime` inside).
- **Identity of a block**:
  - With a tag → the tag (`DEEP`, `GYM`, …); the text is ignored for the
    comparison, so "DEEP · Proyecto A" then "DEEP · Proyecto B" is the same
    activity.
  - Without a tag → the text, trimmed, whitespace runs collapsed and compared
    case-insensitively ("Leer" = " leer ").
  - **Empty** (no tag and blank text) → ignored (user decision 2026-12-01): it
    never notifies and does not break a run, so `Gym, (empty), Gym` gives one
    transition, and an activity followed by empty blocks gives none.
- **Transitions**: the first non-empty block of the day always produces one
  (start of the day, user decision: no "end of day" notification); every
  later non-empty block whose identity differs from the previous non-empty
  block produces one.
- **Output**: `{ key, startTime, activity, tag }[]` in time order, where `key`
  is `block:<date>:<startTime>` (`blockNotificationKey(date, startTime)`),
  `activity` is the block's trimmed text and `tag` its tag. A tagged block
  with blank text keeps `activity: ""` (35b builds the message from the tag
  label). Same input → deeply equal output; keys are unique.

## Out of scope

- Scheduling, cancelling, sending, message text, lead time, muted tags, the
  notification time zone and the `/ajustes` fields (35b).
- Any change to blocks, presets or the day editor.

## Build loop

`workflow.stepReview: feature`: build all steps, then one review packet.
Checkpoint commits are disabled; `/complete` makes the single feature commit.

## Build steps

1. [x] **Transitions and tests** - `blockTransitions`, `blockNotificationKey`.
   **Done when:** `npm test` covers: an empty day (no blocks, or all blank) →
   none; one activity → one transition at its first block; the same activity in
   a row → one; A, B, A → three; same tag with different text → one; tag vs
   untagged same text → two; text compare ignores case and extra spaces; empty
   blocks between the same activity → one, between different ones → two; the
   first non-empty block after empty morning blocks is the start; unsorted
   input gives the same result as sorted; calling twice gives equal output and
   unique keys; the key format `block:2026-12-01:07:30`.

## Files / areas

- New `src/lib/notifications/block-transitions.ts` (+ test).
- Reuse `BlockTag` from `src/lib/block-tags.ts` and `toMinutes` from
  `src/lib/blocks.ts` for sorting.

## Data / contracts

```ts
type TransitionBlock = { startTime: string; activity: string; tag: BlockTag | null };
type BlockTransition = { key: string; startTime: string; activity: string; tag: BlockTag | null };

function blockNotificationKey(date: string, startTime: string): string; // "block:2026-12-01:07:30"
function blockTransitions(date: string, blocks: TransitionBlock[]): BlockTransition[];
```

## Testing

Vitest (`npm test`) for every case in the step. No UI and no I/O, so nothing
else to check.

## Notes for the AI

- User decisions (2026-12-01): empty blocks are ignored and don't break a run;
  only the start of the day notifies, never the end. Earlier decisions
  (2026-11-30, master plan): notify only on a change between consecutive
  blocks, compare by tag when present and by text otherwise, key
  `block:<date>:<startTime>`.
- Keep the module free of the notification time zone: times stay "HH:MM" of
  the plan; 35b converts them.
- Verify baseline: no `Verify` command is declared; `npm test` (514),
  `npm run lint` and `npm run build` passed on this tree during 34e's
  `/complete` in this session.


<!-- blueprint:completion {"schemaVersion":1,"specBytes":4348,"specSha256":"47f74d7bd6321fd8bb5f6b5eabd1c4dd288728fe9274c1b25c05882a0777b5ab","branch":"refs/heads/feature/transiciones-puras-con-tests","head":"7a8ed20223b3c5b0db5c2eb91c0901985bee2014","baseRef":"refs/heads/master","baseCommit":"7a8ed20223b3c5b0db5c2eb91c0901985bee2014","sourceTree":"9d44a8dad0edf68653c67c08c58f8a5e0aab307d","absentOptional":[]} -->
