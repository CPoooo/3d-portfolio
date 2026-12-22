/**
 * What the gardener says (spec 30). Every fact comes from src/content/upkeep.json,
 * which the caretaker writes after each run, and a test checks each entry against git.
 * Pure: the caller passes the time, and it must be the visitor's, not the build's.
 */
import data from "@/content/upkeep.json"
import { site } from "@/content/site"

export type UpkeepResult = "changed" | "nothing-needed" | "found-a-problem"

export type Upkeep = {
  /** When the run finished: ISO 8601 with its offset, or just the day. The day shown is the day written here. */
  date: string
  result: UpkeepResult
  /** `text` is the commit's first line, exactly. */
  changes: { commit: string; text: string }[]
}

/** Newest first. Empty until the first caretaker run has finished. */
export const upkeep = data as Upkeep[]

/** The file keeps this many runs. */
export const MAX_RUNS = 12
/** A run older than this many days no longer backs up the words "once a week". */
export const FRESH_DAYS = 10

const DAY_MS = 86_400_000
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/
const FULL_HASH = /^[0-9a-f]{40}$/
const RESULTS: readonly string[] = ["changed", "nothing-needed", "found-a-problem"] satisfies UpkeepResult[]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "Dec 28", read straight from the text, so the server and every visitor's time zone agree. */
function dayOf(date: string) {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`
}

/** Is there a run recent enough for the robot to be at work? With none at all, it waits by its shed. */
export function isFresh(entries: readonly Upkeep[], now: number) {
  return entries.length > 0 && now - Date.parse(entries[0].date) <= FRESH_DAYS * DAY_MS
}

export type UpkeepCard = {
  headline: string
  /** Newest run only, each linked to its commit. */
  changes: { text: string; href: string }[]
  note: string
}

const LIMITS = "It can tidy, but it can't add features or change words about Cameron."

/** The card's words, chosen only by the newest entry and its age. Call it when the card opens. */
export function upkeepCard(entries: readonly Upkeep[], now: number): UpkeepCard {
  const last = entries[0]
  const weekly = isFresh(entries, now) ? " once a week" : ""
  return {
    headline: last ? headlineFor(last, now) : "No upkeep run has finished yet, so there's nothing to show.",
    changes: (last?.changes ?? []).map((c) => ({ text: c.text, href: `${site.source}/commit/${c.commit}` })),
    note: `${last ? "This is" : "Upkeep is"} done by an AI session that runs on its own${weekly}. ${LIMITS}`,
  }
}

function headlineFor(run: Upkeep, now: number) {
  // Close to a year on, "Dec 28" alone could be taken for the latest one.
  const old = now - Date.parse(run.date) > 300 * DAY_MS
  const day = old ? `${dayOf(run.date)}, ${run.date.slice(0, 4)}` : dayOf(run.date)
  switch (run.result) {
    case "changed":
      return `Last looked after on ${day}. ${run.changes.length} ${run.changes.length === 1 ? "thing" : "things"} changed.`
    case "nothing-needed":
      return `Last looked after on ${day}. Everything was in order, so nothing changed.`
    case "found-a-problem":
      return `Checked on ${day}. Something needs fixing, and it's been written down.`
  }
}

/** The website footer's line. It is written at build time, so it carries the year and says nothing about age. */
export function upkeepFooter(entries: readonly Upkeep[]) {
  const last = entries[0]
  if (!last) return null
  const verb = last.result === "found-a-problem" ? "Checked" : "Last looked after"
  return `${verb} on ${dayOf(last.date)}, ${last.date.slice(0, 4)}`
}

/** A commit as git has it: its first line and its whole message. Null if it isn't in this branch's history. */
export type CommitReader = (hash: string) => { subject: string; message: string } | null

/** Everything wrong with the file, in plain words. An empty list means every entry is true. */
export function upkeepProblems(entries: readonly Upkeep[], read: CommitReader): string[] {
  const problems: string[] = []
  if (entries.length > MAX_RUNS) problems.push(`There are ${entries.length} runs; keep the newest ${MAX_RUNS}.`)
  entries.forEach((run, i) => {
    const say = (what: string) => problems.push(`Run ${i + 1} (${run.date}): ${what}`)
    const at = Date.parse(run.date)
    if (!DATE.test(run.date) || Number.isNaN(at)) say("the date isn't a day, or a time with its offset.")
    if (i > 0 && at > Date.parse(entries[i - 1].date)) say("it is newer than the run above it.")
    if (!RESULTS.includes(run.result)) say(`"${run.result}" isn't a result.`)
    if (run.result === "changed" && !run.changes.length) say("it says something changed but lists nothing.")
    if (run.result === "nothing-needed" && run.changes.length) say("it says nothing changed but lists commits.")
    for (const { commit, text } of run.changes) {
      if (!FULL_HASH.test(commit)) {
        say(`"${commit}" isn't a full commit hash.`)
        continue
      }
      const found = read(commit)
      if (!found) say(`commit ${commit} isn't in this branch's history.`)
      else {
        if (found.subject !== text) say(`commit ${commit} says "${found.subject}", not "${text}".`)
        if (!found.message.split("\n").includes("Role: caretaker")) say(`commit ${commit} isn't a caretaker's.`)
      }
    }
  })
  return problems
}
