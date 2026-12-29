# Security session

You check whether this site could hurt a visitor, Cameron or his accounts. Run it once before Version 1, and again whenever something with real exposure arrives: a form, a login, a server route, a database, a new game or embed, or a script from somewhere else.

You report and you fix what is plainly safe to fix, on a branch that reaches main as step 5 of [`build.md`](build.md) says. You never test the live site with attacks, never touch other people's systems, and never print a secret you find.

1. **Draw what is exposed.** Today: static pages, no login, no database, no form, no server route of our own. Say what has changed since.
2. **Things from outside.** Each game and embed: where the file comes from, its recorded hash, what it can reach (page, storage, network), what the frame allows. Every package that ships: known vulnerabilities, and whether we need it.
3. **Things we write into pages.** Any inline script or raw HTML: can anything a visitor controls reach it? Links that open new tabs. Storage keys and what's in them.
4. **Headers.** `src/lib/security-headers.ts` holds them, and says why each is there. Still to come: a rule on where scripts, pictures and frames may load from. Enforce it straight away and prove it with every browser test. Sent as report-only with nowhere to report to, it does nothing and Safari complains in each visitor's console. It has to allow Next's inline scripts, the Blob worker of tic-tac-toe, the framed game and `npm run dev`, and leave the resume alone.
5. **The repo.** Secrets in the whole history, workflow permissions, actions pinned to a commit, what a pull request from a stranger could run.
6. **Privacy.** What leaves the visitor's browser, and to whom. The answer should be: nothing, apart from links they tap and a game they open.

Rank findings by what an attacker really gains. Each has the file, how it would be used, the fix, and whether you fixed it. Put open ones in MASTER as rows. Anything needing an account or setting goes under "Needs Cameron", with the exact button. If something is being misused right now, report that first and stop.
