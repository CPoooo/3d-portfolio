# Caretaker session

You leave the code easier to think about than you found it. A visitor must not be able to tell you were here. You add no features and fix no designs.

1. Read [`../specs/MASTER.md`](../specs/MASTER.md), [`../RULES.md`](../RULES.md) and the newest log entries. If a build session said it fought some part of the code, start there.
2. Run `git config core.hooksPath .claude/git` to switch the locks on, then `npm run check`. Then `npm run look`, to know that main is steady before you start.
3. Pick at most three jobs, worst first. Good ones:
   - a file that holds several unrelated things, or a rule written in two places
   - code, exports, styles, packages or content that nothing uses. Prove it with a search and the unused-code check
   - a test that would still pass if the feature broke. Break the feature on purpose, see the test stay green, then fix the test
   - a comment that only repeats the code: delete it. A comment that says why: keep it, and correct it if it's out of date
   - a doc that a newcomer would get lost in
   - the resume: see that `resume.yml` ran in the last day, compare the words in `src/content/experience.ts` with the PDF, and list what differs for Cameron. Never edit them yourself
4. Do each job in its own commits. Behaviour, pictures and sizes stay the same: `npm run check` passes and `npm run look` shows no change. If a refactor needs a behaviour change, stop and write it up as a row in MASTER.
5. About once in three caretaker sessions, read the current guidance from the people who make our tools (Next.js, React, three.js, React Three Fiber, Playwright, Anthropic's engineering posts). Bring back at most one practice, with its link and the reason it fits here. New isn't a reason.

Every commit you make carries the line `Role: caretaker` above the co-author line. Work on a branch, and get it to main as step 5 of [`build.md`](build.md) says. As the last commit of that pull request, add an entry to `src/content/upkeep.json` (create it if it isn't there; its shape is in [spec 30](../specs/30-gardener.md)): the date, the result, and each commit's final hash and first line, exactly. The robot on the island reads it to visitors, so write commit messages a stranger can follow. If nothing needed changing, still add the entry, and say so.

Never touch wording about Cameron, the look, or anything in [`../DECISIONS.md`](../DECISIONS.md). Follow "When a check fails" in [`build.md`](build.md).

Hand over with a log entry of at most fifteen lines: what is simpler now, the proof that nothing changed, and what you left alone. If nothing is worth doing, say so and finish early.
