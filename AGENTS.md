<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Working on this site

Every session has a role: build, director, caretaker, security or player. Open its prompt in `docs/roles/` first and follow its order. The plan is `docs/specs/MASTER.md`, and what must never break is in `docs/RULES.md`.

### Check your work

| Command | What it tells you |
| --- | --- |
| `npm run check` | all of these except `look`, plus the browser tests, on a clean build. Run it before you push |
| `npm run lint` · `npm run typecheck` · `npm test` | style, types and unit tests, in seconds. Run them as you go |
| `npm run unused` | code, files and packages nothing uses |
| `npm run build` then `npm run budget` | whether the pages are still light enough |
| `npm run look` | what changed on screen, next to main |

### The locks

A few rules have no exceptions, so a script holds them (`.claude/locks.mjs`). Switch them on in every fresh clone: `git config core.hooksPath .claude/git`.

- **Nothing is pushed straight to main.** Main is live within a minute. Branches are free; main changes by a pull request with every check green (`docs/roles/build.md`, step 5).
- **`budgets.json`, `.github/` and the tests under "Protected behaviour" in RULES stay as they are**, unless a spec in `docs/specs/` has a line that starts with `**May change:**` and names the file in backticks, with the reason. Adding a check to a protected test is always fine.
- **A session doesn't stop on failing code.** When Claude Code runs from this folder, lint, types and unit tests run before it stops, if code changed.

If a lock is in your way, it is probably right. If it's wrong, say so in your report and stop. Going round it (`--no-verify`, another hooks folder, writing to main through GitHub's API) is never the answer. `node --test .claude/locks.test.mjs` breaks each rule once to prove it holds.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
