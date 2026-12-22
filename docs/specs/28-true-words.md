# 28 · True words

## Outcome

A sceptical engineer can check any claim on the site and find it true, and every link opens for a stranger.

## How

1. Check each claim in `src/content` and `README.md` against its source. Notes from an earlier check are with your brief.
2. Wording that public code has outgrown may be updated without asking. Spec 31 does this first, because it opens the website anyway. Adding or removing a project is Cameron's decision.
3. A project whose repo a stranger can't open shows no "Code" button.
4. **The note on the pole gets one more line**, chosen by Cameron (D31): "Text-driven development, by Cameron and Claude." Letter for letter, from `src/content/site.ts`, under the line that is there today. It shows on the note's card in the world only. `world.test.ts` holds that card to name, role and the about line, so change that test in a commit that names D31.

## Checks

- [ ] The note on the pole shows that line exactly, and a unit test holds the text.
- [ ] Every claim in `src/content/projects.ts` has a source beside it in a comment: repo, file, commit.
- [ ] `npm run links` opens every link on the site without signing in, and `live.yml` runs it after each release. GitHub links must answer 200.
- [ ] A test fails if a project has a "Code" link and no source comment.
- [ ] A fresh subagent picks ten claims and finds the proof for each one.

## Out of scope

Rewriting for style, and new claims.
