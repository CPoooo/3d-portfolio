# 16 · Website mode: a paragraph, the résumé, then project after project

**Status:** done (session 4)

## Goal

Cameron, Dec 22, 2026: "if you wanna get out of it, there should be a blatantly obvious, hey, please take me back to website mode and it'll be stupid simple, just like a paragraph. Here I am. here's my resume, and then what I built, what I built, what I built, what I built, just on repeat."

So `/` becomes the simplest possible hiring page, server-rendered for crawlers and link previews: one paragraph, the résumé, then every project in order, then how to get in touch.

## User stories

- As a recruiter, I land on `/`, read one paragraph, tap "Résumé (PDF)" and I'm done in ten seconds.
- As an engineer, I scroll and every project is there one after another, each with what it is, what it's built with and links to the live app, the code and the write-up.
- As anyone, the world is one obvious tap away ("Play the world").

## Acceptance criteria

- [x] `/` has, in this order: an intro (name, role, one paragraph, Résumé PDF, email, GitHub, LinkedIn, Play the world), `#experience` (the résumé: PDF button and every job from `src/content/experience.ts`), `#projects` (every project from `src/content/projects.ts`, in content order), `#contact`.
- [x] The intro paragraph is built only from strings in `src/content/site.ts` (headline, subline, about). Nothing new is written about Cameron.
- [x] Each project shows title, year, status, tagline, stack, and links: Live (if any), Code (if any), Write-up (its case study).
- [x] Every link and button is at least 44px tall on phones.
- [x] No sideways scroll at 390px; server-rendered (the HTML contains every project title without JavaScript).
- [x] The old anchors still land somewhere sensible: `/#about`, `/#experience`, `/#projects`, `/#contact`. `/#work` is retired; links to it point at `#projects`.
- [x] Nav and the ⌘K menu list Résumé, Projects, Contact.

## Test plan

- E2E `tests/e2e/website.spec.ts`: order of sections, every project title present in order, the PDF link, the Play link, tap target sizes on phones.
- Existing smoke tests (no sideways scroll) keep passing.

## Out of scope

- Spec 11 (sending first-time visitors to the world). Website mode stays at `/` either way.
