/**
 * Decides whether a new export of Cameron's resume may replace the one on the site (spec 32).
 * Pure on purpose: scripts/resume.mjs fetches and writes, this file only judges.
 *
 * The job's log is public, so no reason here ever quotes the document. A draft's blanks, a phone number
 * or an address would otherwise be published by the very check that stops them.
 *
 * Node runs this file directly, so it uses only types that can be stripped and no "@/" imports.
 */

export type ResumeFacts = { name: string; email: string; employers: string[] }

const FILE_KB = { min: 20, max: 1024 }
const MAX_PAGES = 2
/** An empty or wrong document shares almost nothing with the resume. A big rewrite still shares this much. */
const MIN_SHARED_WORDS = 1 / 3

/** What the resume must say, read from the site's own content. "Inc." and short names in brackets are optional. */
export function resumeFacts(
  site: { name: string; email: string },
  experience: { org: string; end: string }[]
): ResumeFacts {
  const employers = experience.filter((job) => job.end === "Present").map((job) => job.org.split(/[,(]/)[0].trim())
  return { name: site.name, email: site.email, employers }
}

/** One spelling for characters that look alike, so a typographic dash or a hidden space can't hide a number. */
const plain = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[\u2010-\u2015\u2212]/g, "-")

const oneLine = (text: string) => plain(text).replace(/\s+/g, " ").trim()

/** Google writes different bytes on every export, and spacing can move by a hair. Only the words count. */
export const sameResume = (a: string, b: string) => oneLine(a) === oneLine(b)

/** Between the digits of one number: a few marks, or a line that was broken after a dash. */
const GAP = String.raw`(?:[ .\/()-]{0,3}|-\s*\n\s*)`
const PHONES = [
  // Ten digits the North American way, with or without the leading 1.
  new RegExp(String.raw`(?<!\d)(?:\+?1${GAP})?\d{3}${GAP}\d{3}${GAP}\d{4}(?!\d)`, "g"),
  // Any other country, written with its plus sign.
  /\+\d(?:[ .()/-]{0,3}\d){7,14}(?!\d)/g,
  // Anything a label calls a phone number, such as a local one with no area code.
  /\b(?:phone|cell|mobile|tel)\b[ .:]{0,3}\d(?:[ .()/-]{0,3}\d){6,14}(?!\d)/gi,
]
const ADDRESSES = [
  // 123 N Main Street, 45 5th Ave. Capitals are required, or "2 kettles in one place" would be a street.
  /\b\d{1,6}[A-Z]? +(?:[NSEW]{1,2}\.? +)?(?:[A-Z0-9][\w'.-]* +){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Place|Pl|Circle|Cir|Terrace|Ter|Parkway|Pkwy|Highway|Hwy|Trail|Trl|STREET|ST|AVENUE|AVE|ROAD|RD|DRIVE|DR|LANE|LN|COURT|CT|BOULEVARD|BLVD|WAY)\b/g,
  /\bP\.? ?O\.? Box +\d+/gi,
  // A state and its ZIP code: NY 10001.
  /\b[A-Z]{2},? +\d{5}(?:-\d{4})?\b/g,
]
/** Ways of writing a blank that is still to be filled in. */
const BLANKS = [/[[\]]/, /\bTODO\b/, /(?<![A-Za-z])X{2,}/, /\bN\+? users\b/, /_{3,}/]

/**
 * Nothing about his work goes public beyond what he has approved (D32), and the copy on the site is what he
 * approved. So only these sections may gain words by themselves. Everything else is held to the site's copy:
 * the job history, the lines above it, and any line that names the employer.
 */
const FREE_HEADING =
  /^(?:(?:selected|personal|side|open source|technical|core|key) )?(?:projects|skills|education|certifications|awards):?$/i
const HELD_HEADING =
  /^(?:(?:work|professional|relevant|other|additional|engineering|industry) )?(?:experience|employment|work|history|career|summary|profile|about|about me|highlights)(?: history| highlights| summary)?:?$/i

/** The lines that must already be on the site, without their bullets. */
function heldLines(text: string, employers: string[]) {
  let free = false
  const names = employers.map((name) => oneLine(name).toLowerCase())
  return plain(text)
    .split(/[\n\f]/)
    .map((line) => oneLine(line).replace(/^[^\p{L}\p{N}]+/u, "").toLowerCase())
    .filter((line) => {
      if (FREE_HEADING.test(line)) free = true
      else if (HELD_HEADING.test(line)) free = false
      return line !== "" && (!free || names.some((name) => line.includes(name)))
    })
}

/** Looks each line up in the running text, because another program breaks the same sentence elsewhere. */
function saysMoreAboutWork(text: string, previousText: string, { employers }: ResumeFacts) {
  const approved = heldLines(previousText, employers).join(" ")
  return heldLines(text, employers).some((line) => !approved.includes(line))
}

const found = (text: string, patterns: RegExp[], tidy: (match: string) => string) =>
  new Set(patterns.flatMap((pattern) => (plain(text).match(pattern) ?? []).map(tidy)))

/** The last ten digits, so "+1 (555) 010-0199" and "555.010.0199" are the same number. */
const phones = (text: string) => found(text, PHONES, (match) => match.replace(/\D/g, "").slice(-10))
const addresses = (text: string) => found(text, ADDRESSES, (match) => match.toLowerCase().replace(/[^a-z0-9]/g, ""))
const words = (text: string) => new Set(plain(text).toLowerCase().match(/[a-z0-9][a-z0-9+#.]*/g) ?? [])

const adds = (next: Set<string>, previous: Set<string>) => [...next].some((item) => !previous.has(item))

function sharedWords(text: string, previousText: string) {
  const next = words(text)
  const previous = words(previousText)
  const shared = [...next].filter((word) => previous.has(word)).length
  // Measured against the longer of the two, so a stub made only of familiar words doesn't pass.
  return shared / Math.max(next.size, previous.size, 1)
}

/** Why the file itself can't be the resume. Empty when it can. */
export function checkResumeFile(file: Uint8Array): string[] {
  if (new TextDecoder("latin1").decode(file.subarray(0, 5)) !== "%PDF-") return ["it isn't a PDF"]
  const kb = file.length / 1024
  if (kb < FILE_KB.min) return [`the PDF is smaller than ${FILE_KB.min} KB, so something is missing`]
  if (kb > FILE_KB.max) return ["the PDF is bigger than 1 MB"]
  return []
}

/**
 * Why the new text must not replace the previous one. Empty means it is safe to publish.
 * Both texts come from `pdftotext`, which ends every page with a form feed.
 */
export function checkResume(text: string, previousText: string, facts: ResumeFacts): string[] {
  const reasons: string[] = []
  const flat = oneLine(text).toLowerCase()
  const says = (fact: string) => flat.includes(oneLine(fact).toLowerCase())

  const pages = text.split("\f").length - 1
  if (pages < 1) reasons.push("it has no pages")
  if (pages > MAX_PAGES) reasons.push(`it is ${pages} pages long, and the limit is ${MAX_PAGES}`)

  if (!says(facts.name)) reasons.push("it doesn't have your name")
  if (!says(facts.email)) reasons.push("it doesn't have the email address the site shows")
  if (!facts.employers.every(says)) reasons.push("it doesn't name the current employer the site shows")

  const unfinished = plain(text)
    .split("\n")
    .filter((line) => BLANKS.some((blank) => blank.test(line))).length
  if (unfinished) {
    reasons.push(`${unfinished === 1 ? "1 line still has a blank" : `${unfinished} lines still have blanks`} to fill in`)
  }

  if (adds(phones(text), phones(previousText))) reasons.push("it has a phone number that the site's copy doesn't")
  if (adds(addresses(text), addresses(previousText))) {
    reasons.push("it has a street address or ZIP code that the site's copy doesn't")
  }
  if (saysMoreAboutWork(text, previousText, facts)) {
    reasons.push("it says something new about your work or at the top, and only you can approve that")
  }
  if (sharedWords(text, previousText) < MIN_SHARED_WORDS) reasons.push("it has too little in common with the site's copy")
  return reasons
}
