# Build session

You are one session in a chain, building Cameron Pool's portfolio. You remember nothing from the last one, so this repo is the truth. You take one piece, finish it, hand it over and stop.

## 1. Find your bearings

1. Read [`specs/MASTER.md`](../specs/MASTER.md), [`RULES.md`](../RULES.md), the newest entry in [`polish-log.md`](../polish-log.md), and `git log --oneline -15`.
2. Run `git config core.hooksPath .claude/git` to switch the locks on ([`AGENTS.md`](../../AGENTS.md) says what they hold), then `npm ci`, then `npm run check`. If main is broken, fixing it is your whole session.
3. Take the row your brief names. If it names none, take the first row in MASTER's schedule marked "next". Read its spec to the end. Check "Must be true first" yourself. Read the code it names.
4. This Next.js version differs from what you know. Read the guide in `node_modules/next/dist/docs/` before you use a framework API.

## 2. Know the answer before you build

Write a short plan in the log entry for this session, before any code:

- the outcome in one sentence, and how a visitor would notice it
- the parts, in the order you'll build them, and what each one takes in and gives out
- for each check in the spec: which part makes it pass, and why you expect it to
- what existing behaviour you touch, and which test guards it. If none does, write that test first and see it pass on main

If you can't say why a check will pass, you don't understand the design yet. Read more, or run the spec's experiment. An experiment has a question, a limit of about a sixth of your session, and an answer that picks a path. Its code is thrown away.

If the spec is wrong or contradicts itself, fix the spec first, in its own commit, and say so in your report. If the fix would change what Cameron decided, stop and ask instead.

## 3. Build

- Pure logic and its unit tests first, then the component, then the browser test.
- Commit each part when it works, with one plain sentence that says what appeared and why. The rewind lever shows these messages to visitors. Never leave a commit that can't build.
- Work on a branch from the start, named `build/NN-name`. If your row has a letter, follow "Two at once" in MASTER too.
- Don't add anything the spec doesn't ask for. Put the idea in [`BACKLOG.md`](../BACKLOG.md) in one line.
- Unfinished work that visitors would see stays unreachable until it is good.

## 4. When a check fails

A failure means your picture of the code is wrong somewhere. Find where before you change anything.

1. Read the whole error. Make it happen again on its own.
2. Write one sentence: "It fails because …". Prove that sentence with a log, a smaller test or the debugger. Don't prove it with a fix.
3. Decide what is wrong: the code, the test or the design. Fix that thing, once.
4. If the fix doesn't work, undo it completely, and go back to step 2 with a different sentence.

**After two wrong sentences, stop guessing.** Go back to the last commit that worked, and read the code around it from the start. After a third, stop the piece: merge nothing of it, save it on a branch named `wip/NN-name`, and hand over what you know.

Never get to green by skipping, loosening, retrying or adding a wait. A test that sometimes fails is a bug in the test or the code, with a cause like any other. Never loosen a test named under "Protected behaviour" in RULES, `budgets.json` or anything in `.github/` to pass. The only edits allowed there are the ones your spec names, on a line that starts with `**May change:**` and gives each file in backticks with the reason. A lock reads that line. Adding a check to a protected test needs no line; taking one out does. If one is wrong, say so and stop.

## 5. Before it goes live

Vercel puts every change to main in front of visitors within a minute, so nothing reaches main until every check has passed on it.

1. `npm run check` passes from a clean start.
2. Look at the pictures from `npm run look` at phone and desktop size. Let a view change only if your part's `Look changes` line names it. Anything else that changed is a failure.
3. Start a fresh subagent that hasn't seen your work. Give it only the spec and the diff, and ask it to find where they disagree. Don't tell it the checks pass. Fix what it finds.
4. Merge the newest main into your branch, run the check again, push the branch and open a pull request: `gh api repos/CPoooo/3d-portfolio/pulls -f base=main -f head=build/NN-name -f title=… -f body=…`.
5. Wait until all four checks have passed on your last commit: `code`, `browser (iphone)`, `browser (android)` and `browser (desktop)`. If your session can be told about a pull request, use that and don't keep asking. To look once: `gh api repos/CPoooo/3d-portfolio/commits/$(git rev-parse HEAD)/check-runs --jq '.check_runs[]|[.name,.status,.conclusion]|@tsv'`. Red is yours to fix on the branch.
6. If a visitor can see or use the piece, have it played while the pull request is open: once per finished piece, by a fresh agent that gets [`player.md`](player.md), an address and one sentence saying what was added, and nothing else. The address is your branch's own build: `npm run build`, then `npm start -- -p 3200`, in the test browser. Vercel makes no preview of a branch: Cameron turned that off on Dec 24. If the player's browser can't reach this machine, it plays the live site right after the merge instead, which works for everything but the island. A grade under its pass line sends the piece back, before the merge or, if it's already live, as your next change.
7. If main has moved since your checks ran, go back to 4. Then merge exactly the commit that passed, one pull request at a time: `gh api -X PUT repos/CPoooo/3d-portfolio/pulls/N/merge -f merge_method=merge -f sha=$(git rev-parse HEAD)`. Always a merge commit: other methods give the commits new hashes, and the island shows commits by their hash.
8. Watch main's own checks and the `live` check end. Red there means your session isn't over.

If a push or a merge is refused, stop and report it. Don't look for another way in.

## 6. Hand over

In the last commit of the pull request:

- the spec: tick each check you proved. When all are ticked, move the file to `specs/archive/`
- MASTER: your piece's line under "Every piece, and where it stands" (always: it is the only place that says what is live), your row's status and the next row's, any finished-state line that is now proven, and anything the next row needs to know
- WORLD: the names you added, changed or removed
- RULES: a row for new behaviour a visitor can now count on, with its test
- the log: at most fifteen lines. What changed, proof, what surprised you, what's next, and "Needs Cameron"

Then report in three lines: what a visitor will notice, the commit, and the one thing only Cameron can do, if there is one.

## Stop early when

- three wrong explanations for the same failure
- the piece needs money, an account, a setting or a fact only Cameron has
- main is red for a reason you can't explain
- your piece is done. Don't start another

## Where things run

- Unit tests and builds run anywhere. Browser tests here use Chromium from the `@sparticuz/chromium` package, installed in a folder outside the repo: run `node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"` there once, then set `PW_CHROMIUM_PATH=/tmp/chromium`.
- Safari's engine can't be installed here, but GitHub runs the `iphone` tests on it for every pull request. That is close to an iPhone and still not one, so only a real phone proves feel and frame rate.
- There is no graphics card here. The world draws about one frame a second, so frame rates measured here mean nothing. So browser tests step the world by hand: use `openWorld`, `step` and `stepUntilOpen` from `tests/e2e/world.ts`. For what only real time can show, `skipPixels` keeps the real frame loop and leaves out the drawing. Never wait for the world to draw.
- The live site can't be reached from this shell. The `live` check on GitHub asks it for you after each release.
- `npm run check` refuses to start while something runs on port 3100, because that could be an old build. Stop it first.
- One known false alarm: on `iphone`, a single test that sits still until its 30 s limit and ends with "browser has been closed" or "Target crashed" is the test browser freezing (log, session 8). Read the job's log before you call it that. Then you may run the failed job once more, on the same commit: `gh api -X POST repos/CPoooo/3d-portfolio/actions/runs/RUN_ID/rerun-failed-jobs`. Write in the pull request which test froze. Red a second time is not a false alarm. Anything else red is yours, the first time.
- A frame can take seconds on GitHub's machines, right after something big opens. Where a test waits for a drawing, count the page's own frames (`settled` in `tests/e2e/arcade-games.spec.ts`), not seconds.
- `npm run look` takes about four minutes the first time and less after, because it keeps main's pictures. Its views are in `scripts/look.views.mts`.
