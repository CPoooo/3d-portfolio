# 28 · True words

## Outcome

A sceptical engineer can check any claim on the site and find it true, and every link opens for a stranger.

## How

1. The list of claims already checked against the real repos, with what to change, is in the project's private folder: `/mnt/project-files/portfolio-polish/true-words-findings.md`. If you can't read it, do the check again yourself. Never write findings about Cameron's own work into this public repo.
2. Wording that public code proves needs updating may be corrected without asking. Adding or removing a project is Cameron's decision.
3. A project whose repo a stranger can't open shows no "Code" button.
4. One true line about Cameron on the about note was proposed. It reverses part of D5, so nothing goes in without his yes to the exact words and the place. The candidates are in the same private file.

## Checks

- [ ] Every claim in `src/content/projects.ts` has a source beside it in a comment: repo, file, commit.
- [ ] `npm run links` opens every link on the site without signing in, and `live.yml` runs it after each release. GitHub links must answer 200.
- [ ] A test fails if a project has a "Code" link and no source comment.
- [ ] A fresh subagent picks ten claims and finds the proof for each one.

## Out of scope

Rewriting for style, and new claims.
