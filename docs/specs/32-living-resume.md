# 32 · A résumé that keeps itself current

## Outcome

Cameron edits his résumé in Google Docs, and the site's PDF follows on its own, usually within two hours. A visitor always gets a good PDF, even when Google is down or the Doc is broken. When the new résumé says something the page doesn't, Cameron is shown the new wording to approve.

Cameron: "every time I update my résumé and automatically that is the new one to have in there. So it's never stale?" (D30).

## The design

**One Doc is the résumé.** Cameron shares that one Google Doc as "Anyone with the link, Viewer". Google can then export it as a PDF with no key and no sign-in. Never share the folder, because that would publish everything in it.

**A small job on GitHub checks it every hour** (`.github/workflows/resume.yml`, running `scripts/resume.mjs`):

1. Export the Doc as a PDF, wait 15 minutes, and export it again.
2. Compare the **text** of the two (`pdftotext -layout`), because Google writes different bytes each time. If they differ, he's still typing. Stop, and look again next hour.
3. Compare the text with the PDF on the site. If it's the same, stop.
4. Check that it is safe to publish (below).
5. Replace `public/Cameron-Pool-Resume.pdf` and commit it with the message "Update the résumé PDF from Cameron's Doc". That commit goes to a branch of its own, where the job starts `check.yml` and waits for it. Only when every check has passed does the same commit go to main, and Vercel puts it live. The address of the PDF never changes.

**Safe to publish means all of these.** Otherwise change nothing, keep the last good PDF, and fail the job, so that GitHub emails Cameron:

- it is really a PDF, of one or two pages, between 20 KB and 1 MB
- it contains his name, his email address and his current employer, all read from `src/content`
- **it has no blanks left to fill in:** nothing in square brackets, and no `TODO`, `XX` or `N users`. A draft with blanks is the most likely mistake, and the worst one for a recruiter to open
- it has no phone number or street address that the PDF on the site doesn't already have
- at least a third of its words match the current one, so an empty or wrong Doc can't get through

**Every new or changed line waits for Cameron**, under any heading. No program can tell which new line is about his work (D32), and a review showed that one could stand among the projects unseen. Only a resume that got shorter, or moved, goes up by itself. His yes is a tick box: on the job's page he presses **Run workflow** and ticks "I read the new wording in the Doc. All of it may be public." It then publishes without the 15-minute wait. **No session ever ticks that box, starts the job with `approved`, or sets `APPROVED`.**

A version that waits, or is refused, turns the run red once a day (8:53 AM in Arizona), so that GitHub writes to him. The other hourly runs leave a warning. A broken job is red every time.

`checkResume(text, previousText, facts)` is a pure function in `src/lib/resume.ts` and returns the reasons. The script only fetches, asks it, and writes.

**The words on the page are a separate copy**, in `src/content/experience.ts`, and this job never edits them. The weekly caretaker compares them with the PDF's text and lists what differs, with suggested wording. Nothing about Cameron changes on the page without his yes to the words.

## Things that will bite

- A push made with a workflow's own token doesn't start `check.yml`, so this job starts it itself (`workflow_dispatch`), on its own branch and before main. It does that because GitHub's lock on main, once Cameron switches it on, takes only a commit that has already passed. It needs `contents: write` and `actions: write`, in this workflow only.
- Another session may reach main while the checks run. Then the commit goes on top of their work and is checked again, three times at most. Never force.
- GitHub switches scheduled jobs off in a public repo after 60 days without activity. The weekly caretaker's commit prevents it. The caretaker also checks that this job ran in the last day.
- The Doc's address stays out of this repo and out of the job's log. It lives in the GitHub secret `RESUME_DOC_ID`, which GitHub hides in logs. With no secret set, the job says "not set up yet" and passes.

**Experiment first:** on a branch, export any public Google Doc from a GitHub machine, and see that Vercel builds a commit made by the job. If Vercel won't, serve the PDF from a route instead: it fetches the Doc, runs the same checks, keeps the answer for an hour, and falls back to the file in the repo.

## Needed Cameron, once

Done on Dec 28: the Doc is "Resume 2027", shared as Anyone with the link, Viewer, and its link is the secret `RESUME_DOC_ID`. The job takes the whole link or only the ID. Never make that link an Editor link: an editor can open older versions.

## Must stay true

- The Résumé link works at every moment, at the same address, as a download.
- The job can only ever change that one file.

Look changes: none.

## Checks

- [x] Unit: `checkResume` accepts today's PDF, and refuses an empty one, a sign-in page saved as a PDF, one without his email, a three-page one, one with a new phone number, and one with `[N users]` in it.
- [x] Unit: with two exports that differ, nothing is written.
- [ ] On a branch, with a test Doc: a changed Doc ends as a new commit that touches only the PDF, and an unchanged one ends with no commit.
- [ ] On a branch: with the Doc's sharing off, the job fails, says why in one sentence without the address, and the PDF is unchanged.
- [x] Unit: a new line under any heading waits, and only the tick box lets it through.
- [ ] After Cameron's steps: the live PDF's text matches the Doc.

## Changes to locked files

**May change:** `.github/workflows/resume.yml`, because the job is this spec, and `.github/workflows/check.yml`, because this job starts it and its note says when.

## Out of scope

Changing the page's words by itself, more than one résumé, and reading anything else in his Drive.
