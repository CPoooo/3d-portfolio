# Handover: the resume that updates itself (piece 11, spec 32)

Delete this file before merging. Joins main any time after the paper website.

## What works

- `src/lib/resume.ts` judges a new resume and gives its reasons. Pure, no imports.
- `scripts/resume.mjs` exports the Doc, waits 15 minutes, exports again, asks, and writes the PDF. No packages.
- `.github/workflows/resume.yml` runs it every hour and commits that one file as "Update the resume PDF from Cameron's Doc".
- With no secret set, it says "Not set up yet" and passes. Merging it changes nothing for visitors.

**The rule on work (D32, and spec 32 as it is on main now).** Only Projects, Skills, Education, Certifications and Awards may gain words by themselves. A new line anywhere else, or a line that names the employer, stops the job and waits for Cameron. The copy on the site is what counts as approved, so once he approves a wording, someone puts that PDF in place by hand and the job carries on from it.

**The Doc is "Resume 2027", in its Dec 22 rewrite.** It waits for Cameron's yes. The job rightly refuses it until then, because its opening lines and job history are new to the site. The order is:

1. Cameron says yes to the new resume.
2. A session puts that exact PDF at `public/Cameron-Pool-Resume.pdf` by hand. That makes its wording the approved copy.
3. Cameron takes his two steps below, and the job runs by itself from then on. Checked with the live Doc: once its PDF is on the site, it passes, a new skill passes, and the older, longer version is still refused.

**What a stranger with the link can see (checked Dec 22).** The Doc holds no comments and no suggestions. Older versions need permission to edit, says Google's help page "Find out what's changed in a file", so the link must be **Viewer**, never Editor. Whoever has the link sees each edit as it is typed, so notes and drafts don't belong in this Doc.

## Lines the joining session adds

1. `.github/workflows/check.yml`, under `on:`, after `pull_request:`. Without it, the job goes red after publishing:

   ```yaml
     workflow_dispatch:
   ```

2. `.github/workflows/check.yml`, in the `code` job, after `- run: npm ci`. GitHub's machines don't have `pdftotext`, so without it one unit test fails:

   ```yaml
         - run: sudo apt-get update -qq && sudo apt-get install -y -qq poppler-utils # pdftotext, for resume.test.ts
   ```

3. `docs/roles/caretaker.md`: "Check that `resume.yml` ran in the last day. Compare the words in `src/content/experience.ts` with the PDF, and list what differs for Cameron. Never edit them yourself."
4. `docs/RULES.md`, protected behaviour: "The resume link always gives a good PDF. A draft, a new phone number or address, or a new line about work never replaces it" | `resume.test.ts`
5. In spec 32, tick the first two checks. MASTER row 2b: built, waiting for Cameron's steps.

## Proven

- 61 unit tests on an invented resume. One of them also reads the PDF that is on the site. Thirteen rules were broken on purpose, one at a time, and a test failed each time.
- On GitHub's machines, with an earlier version of this branch: no secret passes, an unchanged file ends with no commit, and a Doc that doesn't exist fails with one sentence that has no address in it. That answer came from the real Google.
- The whole job on this machine, with made-up files in place of Google and the real 15-minute wait: a changed file ends as one commit that touches only the PDF, an unchanged one ends with no commit, two exports that differ write nothing, and a blank or an unapproved line keeps the old PDF and fails with the reason.
- The publish step against a throwaway repo: it commits only the PDF even when other files changed, goes on top of someone else's push, and gives up without forcing when someone else changed the PDF.

## Not proven yet

- A real Google Doc from export to a live page. It needs Cameron's Doc. After his steps, run the job once and watch it.
- That Vercel builds a commit made by the job. The same run shows it. If it doesn't, spec 32 has the other way.
- The refusal when sharing is off, against the real Google. It is tested with a saved answer.
- Who gets GitHub's email when the job fails. GitHub sends it to whoever last changed the schedule line. Look at the first red run, and if Cameron got no mail, tell him another way.
- No fresh reviewer has read this against the spec.

## Good to know

- A finished draft that is refused fails every hour until he fixes it, so he could get many emails. If that bothers him, make the job run less often.
- A change of font or spacing alone doesn't count as a change. A changed link does.
- An extra branch, `proof/32-resume-job`, was used for the GitHub trial and now equals an older copy of this one. It can be deleted. The session wasn't allowed to delete it.

## Cameron's steps, all on a phone, after his yes

1. In Google Docs, open Resume 2027. Tap the three dots, **Share & export**, then **Share** or **Manage access**. Change **Restricted** to **Anyone with the link**, and leave it on **Viewer**. Then **Copy link**.
2. In the phone's browser, signed in to GitHub, open `github.com/CPoooo/3d-portfolio/settings/secrets/actions/new`. Name: `RESUME_DOC_ID`. Secret: paste the whole link. Tap **Add secret**.

To see it work at once, when this is on main: open `github.com/CPoooo/3d-portfolio/actions/workflows/resume.yml` and tap **Run workflow**. Otherwise it runs within the hour.
