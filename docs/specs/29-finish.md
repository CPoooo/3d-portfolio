# 29 · Finishing touches, and the two checks only people can do

## Outcome

Nothing on the island looks unfinished, it runs well on real phones, and three strangers react the way Cameron hoped.

## Part A · What a session does

Take these in order. Stop when the session's budget is half spent, and move the rest to the backlog.

1. Everything a director or security session marked as breaking a rule.
2. **When a phone drops the 3D.** Phones do this under memory pressure, most likely after a game, and nothing handles it today. Listen for `webglcontextlost`: show "The island nodded off" with one button that brings it back, and the website button beside it. Test it by dropping the context on purpose.
3. **One full pass by keyboard and by screen reader**, over the world, a game, the lever, the Todo API and the website, with an automatic accessibility check on each page. Fix what it finds.
4. Real pictures of the live projects for their pages. `public/projects/` is empty today, so they show drawn covers. Take them from the live sites if you can reach them. Otherwise list them under "Needs Cameron".
5. Footprints in the sand and red dust that fade after 6 s, drawn in one call (left over from spec 07).
6. Raised pads under places and a fuller plaza, using only parts and finishes that WORLD already names (left over from spec 06).
7. Quality steps, only if the phone reading is under 50: shadows off first, then half the grass, then a lower drawing resolution. `src/lib/quality.ts` is pure and picks the step from recent frame times. It steps down after 3 slow seconds and never flips back and forth.
8. Security headers, if the security session left any.

Look changes: named by the session, per item.

## Part B · The phone check (Cameron, five minutes)

Open `/play?stats=1` on your iPhone, with Low Power Mode off. Walk for 30 seconds, through the meadow, over the red rocks, and past the arcade. Then pull the lever once.

| Write down | iPhone (model) | Android (model) |
| --- | --- | --- |
| Milliseconds to ready | | |
| Middle frame rate | | |
| Worst second | | |
| First thing that felt off | | |

The first reading is the starting point, because nobody has measured a real phone yet. F14 needs 50 in the middle and 30 at worst.

## Part C · The stranger check (Cameron, three people)

Automated checks can't tell whether anyone says "who is this guy?". So three developers who have never seen it try it cold. Cameron asks them. No session contacts anyone.

**Say only this:** "Open this on your phone and tell me what you're thinking as you go." Then stay quiet for three minutes, even when they're stuck.

| Watch for | Person 1 | Person 2 | Person 3 |
| --- | --- | --- | --- |
| Did they know within 10 seconds that it was a portfolio? | | | |
| Did they find the lever without help? What did they say when it moved? | | | |
| Did they play something? For how long? | | | |
| Could they find the résumé when asked "how would you hire him?" | | | |
| Did they ask who made it, or how, without being prompted? | | | |
| What did they call it, in their own words, at the end? | | | |

**It passes when** all three find the résumé inside 15 seconds, and at least two ask who made it or how. If the résumé fails, that is the next build, before anything else. If nobody asks how, the lever isn't doing its job, and a director session comes next with these notes.

## Checks

- [ ] Part A's items that were taken have their own tests and pictures.
- [ ] Part B's table is filled in, and F14 is ticked or has a plan.
- [ ] Part C's table is filled in, and F15 is ticked or has a plan.
