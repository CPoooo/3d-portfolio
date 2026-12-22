# 25 · The safety net

## Outcome

Any change that breaks behaviour, looks or size is caught by a script, for a known reason, before a visitor meets it. Tests of the world take milliseconds and give the same answer every time.

## What is already true

- The first run on GitHub (Dec 22): every test passed on Safari's engine, for the first time ever. Two big-map tests timed out on desktop, because those machines have no graphics card either. They are skipped there until part A, which is the real fix. The browser jobs took from 2 to over 12 minutes, nearly all of it waiting for drawing.
- GitHub runs lint, types, unit tests, known vulnerabilities and the browser tests (Safari's engine, Android, desktop) on every push, and checks the live site after each release (`check.yml`, `live.yml`, `scripts/live.mjs`).
- The planning session built a throwaway version of part A to see whether it would work. It did, and it found a real bug. The numbers are below.

## Part A · A clock that tests can step

**The problem.** Without a graphics card the world draws about once a second. Tests wait for real walking, need 40-second limits, and are skipped on desktop. That is where flaky tests come from.

**The design.** One small component, `src/components/world/probe.tsx`, mounted only when the address has `?probe=1`. It stops the automatic loop and puts this on `window.__world`:

```ts
type Probe = {
  /** Advance the world by this many seconds in 1/60 s steps. Draws only the last step, and only if asked. */
  step(seconds: number, draw?: boolean): void
  /** A copy of what a test needs to see. Never the live objects. */
  read(): { pos: [number, number]; heading: number; speed: number; near: string | null; open: string | null
            landed: boolean; stage: ArrivalStage; camera: { yaw: number; pitch: number; distance: number } }
  walkTo(target: [number, number]): void
  draws(): { calls: number; triangles: number }
}
```

How, as proven in the experiment:

- `setFrameloop("never")`, then call `advance(t, false)` once per step.
- Start `t` from `clock.elapsedTime`, **not from 0**. Starting at 0 makes the first step hundreds of seconds negative and throws the explorer to the edge of the island. The experiment hit exactly this.
- A `useFrame` with priority 1 takes over drawing, so steps that don't draw cost nothing.
- Moments use `performance.now()` today (`store.ts`: `arrive`, `openIfDue`). Give the store one `now()` that reads the stepped clock when the probe is on, and use it everywhere. Otherwise cards open on real time while walking runs on test time.

**Measured in the experiment:** ten seconds of the world took 41 ms, against about ten seconds of real waiting. Two separate runs ended at the same position to the last digit.

**Then use it:**

- Rewrite the walking tests in `play.spec.ts` and the big-map tests in `minimap.spec.ts` with it, and remove their `test.slow()`, long limits and desktop skips.
- **Fix the walks that give up.** The experiment made 400 walks between random points in 1.2 seconds. 31 stopped more than 1.5 units short. Some targets were inside a landmark, which is fair. But near `[-11.4, -7.6]` the explorer stopped and then couldn't leave for walk after walk. Find out why (`steerStep` and the `stuck` counter in `character.tsx` are the place to look), write the failing unit test in `walk.test.ts`, then fix it.
- Keep the sweep as a browser test: 400 seeded walks to points that are at least 1 unit clear of every obstacle, all arriving.

## Part B · Before and after pictures

**The problem.** "The look stays" can't be checked by a stored picture. Different machines draw slightly differently, and a stored picture gets replaced whenever it's in the way.

**The design.** `npm run look` builds main and your change, draws both on the same machine in the same browser with the stepped clock, and compares them. Main is the reference, so there is nothing to update and nothing to quietly overwrite.

- Views: landing spot, each place from the front, the big map, a card open, the website's first screen. Phone and desktop sizes. The list lives in `scripts/look.views.ts`.
- Output: a table of view and percentage of pixels changed, with before, after and difference pictures in `.look/` (ignored by git).
- Any view over the noise limit is **changed**. The command fails unless the spec being built names that view on a line that starts `Look changes:`.
- `--save` keeps the pictures so a later run can compare without building main again.

**Set the noise limit by measuring it.** Two runs of the same build differed in 0.4% of pixels in the experiment, all in the band where labels and clouds sit. First find out why (the likely cause is frames drawn before the probe took over). Then run the same build against itself five times. The limit is the worst result, doubled. If the worst is over 0.5%, the clock isn't fully in charge yet, so fix that instead of raising the limit.

## Part C · Size and unused code

- `npm run budget` reads `budgets.json` (the table in RULES) and a finished build. It reports script size for `/` and `/play` until ready, the biggest chunk, whether any website script contains three.js, and draw calls and triangles through the probe. It fails over a limit.
- `npm run unused` finds code, exports and packages nothing uses. Use `knip`, a small, widely used tool for this, as a development dependency. Fix what it finds that spec 19 already listed: the unused `ui/` components. Leave `src/content/skills.ts` alone. It's content, so it is Cameron's call.
- `npm run check` runs everything a builder needs, in parallel where safe: lint, typecheck, unit, build, budget, unused, then the android and desktop browser tests. It ends with one line per check.
- Add `budget` and `unused` to `check.yml`.

## Part D · What only Cameron can switch on

Until this is on, a red check tells everyone but stops nothing. Vercel can hold a release until GitHub's checks pass. Write these steps in the log under "Needs Cameron" once the checks have been green for three pushes in a row:

1. Vercel, project **3d-portfolio**, **Settings**, **Build and Deployment**, **Deployment Checks**, **Add Checks**, **GitHub**.
2. Choose `code`, `browser (iphone)`, `browser (android)` and `browser (desktop)`.

Vercel's page says it holds "custom production domains". This site is on a free `vercel.app` address, and the page doesn't say whether that counts. So the step after switching it on is to prove it: push a change to a branch that fails a test, merge it, and see that the live site doesn't change. If it does, the other wall is a GitHub rule on `main` that requires the same four checks, with nobody on the bypass list. Then sessions open a pull request that merges itself when the checks pass.

The Vercel setting is the stronger of the two, because it lives outside this repo.

## Must stay true

- The probe changes nothing without `?probe=1`: same draw calls, no extra listeners, no window property.
- No test gets a longer limit, a retry or a wait to pass.

## Checks

- [ ] Unit: the store's clock can be replaced, and beats and walking read the same one.
- [ ] Browser: with the probe, walking to every place opens its card. Android, desktop and Safari's engine, no skips, under 10 s each.
- [ ] Browser: 400 seeded walks all arrive. The unit test for the trap near `[-11.4, -7.6]` fails on today's code and passes on the fix.
- [ ] `npm run look` reports no change on an unchanged tree, five times running.
- [ ] **It catches real damage.** On a throwaway branch, move the printer half a unit, import three.js in the website, and delete the website button. `look`, `budget` and the browser tests each go red. Write the three results in the log.
- [ ] `npm run check` passes from a clean clone, and every check on GitHub is green.

## Risks

| Risk | What to do |
| --- | --- |
| Drawing on GitHub's machines is too slow for `look` | Keep `look` for sessions only, and leave it out of `check.yml` |
| The stepped clock hides bugs that only real frames have | Keep one real-time test: land, walk with the keys, open a card |

## Out of scope

Testing on real devices in the cloud (costs money), and rewriting tests that already pass quickly.
