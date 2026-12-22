# 30 · The gardener

## Outcome

A small robot potters about the island with a watering can. Its card says when the site was last looked after, by what, and exactly what changed. A visitor realises the site keeps itself in good order. Cameron asked for a run that happens on its own and is "somehow cool", with visitors noticing "the fact that it did run automatically".

## Where the facts come from

After Version 1 one automatic job stays: a caretaker session, once a week. It writes its result, so the robot never makes anything up.

```ts
// src/content/upkeep.json, newest first, at most 12
type Upkeep = {
  date: string                 // when the run finished
  result: "changed" | "nothing-needed" | "found-a-problem"
  changes: { commit: string; text: string }[]   // text is the commit's first line, exactly
}
```

- A test checks each commit against git: it exists, its first line matches, and it carries the line `Role: caretaker`.
- The caretaker prompt already says to write this. A run with nothing worth doing still writes an entry, with no changes.
- Before the first weekly run, the file holds the caretaker sessions that ran while Version 1 was being built. Those are real too.

## The design

- One new part and one new place of kind `gardener`, with its shed at `[-7.5, -5.5]` in the meadow. Add it to `world.test.ts` in a commit that names D27. Made from forms WORLD already has: a rounded body, one glowing eye, a watering can. Original, and not like any robot from a film or game.
- It follows a fixed loop of five spots on the meadow, stops, waters a flower, and looks up when you come near. The loop is pure (`src/lib/gardener.ts`: time in, position and pose out), so it looks the same on every visit and costs one small group.
- The explorer walks around it. It never blocks a path, a place or a tap.
- The card's words, chosen only by the data:
  - changed: "Last looked after on Dec 28. 3 things changed." Then the list, each linked to its commit.
  - nothing needed: "Last looked after on Dec 28. Everything was in order, so nothing changed."
  - found a problem: "Checked on Dec 28. Something needs fixing, and it's been written down."
- Under it: "This is done by an AI session that runs on its own once a week. It can tidy, but it can't add features or change words about Cameron."
- **Never promise.** Give the date of the last run and no date for the next. If the last run is over 10 days old, the robot sits by its shed and the card leaves out "once a week". **Work the age out in the visitor's browser, when the card opens.** If the weekly run stops, nothing is built again, so an age worked out at build time would stay fresh for ever.
- In website mode, one line in the footer from the same data, linking to `/history`.

## Must stay true

- Every fact on the card is in git. Nothing says "today" or "just now", because pages are built ahead of time.
- At most 6 more draw calls.

Look changes: landing spot, the meadow views, and the website's footer.

## Checks

- [ ] Unit: the three wordings, the 10-day rule at 9, 10 and 11 days, and the loop never crosses a place's pad.
- [ ] Unit: a made-up commit, or a changed word in an entry, fails the git test.
- [ ] Browser: on one build, set the visitor's clock 11 days on, and "once a week" is gone.
- [ ] Browser: walk to the robot, open its card, follow a link to a real commit. Touch, mouse and keyboard.
- [ ] No 3D and website mode show the same facts.

## Out of scope

Running anything live from the page, and other robots.
