/**
 * Keeps the resume PDF in public/ the same as Cameron's Google Doc (spec 32).
 *   RESUME_DOC_ID=... node --no-warnings scripts/resume.mjs
 * APPROVED=true publishes new wording. Only Cameron sets it, with the tick box on the job's page.
 * Needs Node 22.18 or newer, which reads TypeScript, and pdftotext (poppler-utils). No packages.
 *
 * This job's log is public. Nothing here prints the Doc's address or a word of what is in it.
 */
import { execFileSync } from "node:child_process"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"

import { experience } from "../src/content/experience.ts"
import { site } from "../src/content/site.ts"
import { checkResume, checkResumeFile, newLines, resumeFacts, sameResume } from "../src/lib/resume.ts"

const RESUME = new URL(`../public${site.resume}`, import.meta.url)
/** Two exports this far apart must agree. Otherwise he is still typing. */
const SETTLE_MS = 15 * 60_000
const TRIES = 3
const RETRY_MS = 20_000

/** A sentence for Cameron, already free of the address and of the Doc's words. Other errors aren't, so they are not shown. */
export class Stop extends Error {}

/** Accepts the Doc's whole link too, because that is what "Copy link" gives on a phone. */
export function docId(secret) {
  const value = secret.trim()
  const id = value.match(/\/document\/(?:u\/\d+\/)?d\/([\w-]+)/)?.[1] ?? value
  if (!/^[\w-]{20,}$/.test(id)) throw new Stop("RESUME_DOC_ID isn't a Google Doc's link or ID.")
  return id
}

/** Google's public export needs no key. Tries again when Google is down, but not when it says no. */
export async function exportPdf(id, { request = fetch, wait = sleep } = {}) {
  for (let attempt = 1; ; attempt++) {
    let answer
    try {
      const res = await request(`https://docs.google.com/document/d/${id}/export?format=pdf`, {
        signal: AbortSignal.timeout(60_000),
      })
      answer = { status: res.status, host: new URL(res.url).hostname, body: new Uint8Array(await res.arrayBuffer()) }
    } catch {
      answer = { status: 0 }
    }
    const { status, host, body } = answer
    if (status === 401 || status === 403 || host === "accounts.google.com") {
      throw new Stop("Google asked for a sign-in. Is the Doc still shared as Anyone with the link, Viewer?")
    }
    if (status === 404 || status === 410) throw new Stop("Google has no Doc at that address. Is RESUME_DOC_ID right?")
    if (status === 200) return body
    if (attempt === TRIES) throw new Stop("Google didn't answer properly three times in a row. The next run tries again.")
    await wait(RETRY_MS)
  }
}

/** The words, then where the links go: a changed link is a change, and "Call me" can hide a phone number. */
export function readPdf(file) {
  const text = execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", "-", "-"], {
    input: file,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "ignore"],
  })
  const links = [...Buffer.from(file).toString("latin1").matchAll(/\/URI \(((?:\\.|[^\\)])*)\)/g)].map((m) => m[1])
  return `${text}\n${links.join("\n")}\n`
}

/**
 * Looks once, and answers what to do: "same", "typing", "refused" with the reasons, "waiting" with the number of
 * new lines that need his yes, or "ready" with the file. It never writes. `exportOnce` and `wait` are passed in
 * so that a test needs neither Google nor 15 minutes.
 */
export async function look({ exportOnce, current, facts, wait, approved = false, read = readPdf }) {
  const examine = (file) => {
    const reasons = checkResumeFile(file)
    if (reasons.length) return { file, reasons }
    try {
      return { file, reasons, text: read(file) }
    } catch {
      return { file, reasons: ["the PDF can't be read"] }
    }
  }
  const published = read(current)

  let doc = examine(await exportOnce())
  if (doc.text !== undefined && sameResume(doc.text, published)) return { result: "same" }

  // With his yes the Doc is as he wants it, and waiting would only give it time to change after he read it.
  if (!approved) {
    const first = doc
    await wait()
    doc = examine(await exportOnce())
    if (!doc.reasons.length && (first.text === undefined || !sameResume(first.text, doc.text))) return { result: "typing" }
  }
  if (doc.reasons.length) return { result: "refused", reasons: doc.reasons }

  const reasons = checkResume(doc.text, published, facts)
  if (reasons.length) return { result: "refused", reasons }
  const count = newLines(doc.text, published)
  return count && !approved ? { result: "waiting", count } : { result: "ready", file: doc.file }
}

/**
 * Something waits for him. A red run is what makes GitHub write to him, and one mail a day is enough, so the
 * other hourly runs only leave a warning. A job that is broken is always red: that is a Stop thrown elsewhere.
 */
function kept(message) {
  if (process.env.QUIET !== "true") throw new Stop(message)
  console.log(`::warning title=Resume::${message}`)
}

async function main() {
  const secret = process.env.RESUME_DOC_ID
  if (!secret?.trim()) return console.log("::notice title=Resume::Not set up yet. Add the secret RESUME_DOC_ID to switch this on.")

  const id = docId(secret)
  const answer = await look({
    exportOnce: () => exportPdf(id),
    current: readFileSync(RESUME),
    facts: resumeFacts(site, experience),
    approved: process.env.APPROVED === "true",
    wait: () => {
      console.log("The Doc differs from the site. Checking again in 15 minutes that nobody is still typing.")
      return sleep(SETTLE_MS)
    },
  })

  if (answer.result === "same") console.log("::notice title=Resume::The site already has the newest resume.")
  if (answer.result === "typing") console.log("::notice title=Resume::The Doc is still changing. The next run looks again.")
  if (answer.result === "refused") kept(`Kept the old resume, because ${answer.reasons.join(", and ")}.`)
  if (answer.result === "waiting") {
    const what = answer.count === 1 ? "1 line is new or changed" : `${answer.count} lines are new or changed`
    kept(`Kept the old resume, because ${what}. If all of it may be public, press Run workflow and tick the box.`)
  }
  if (answer.result === "ready") {
    writeFileSync(RESUME, answer.file)
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "changed=true\n")
    console.log("::notice title=Resume::The new resume passed every check.")
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main()
  } catch (error) {
    const known = error instanceof Stop
    console.log(`::error title=Resume::${known ? error.message : `The job itself broke (${error?.name ?? "unknown error"}).`}`)
    process.exitCode = 1
  }
}
