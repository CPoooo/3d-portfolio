/**
 * What really happened at each stop of the rewind lever, read from git.
 *   node scripts/history.mjs
 * Writes src/content/history.generated.json. Never edit that file: tests/unit/history.test.ts runs this again and compares.
 *
 * Run it last. A rebase gives commits new hashes, so a stop's commit must already be on main.
 */
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { stopNotes } from "../src/content/history.ts"

const repo = fileURLToPath(new URL("..", import.meta.url))
export const historyFile = fileURLToPath(new URL("../src/content/history.generated.json", import.meta.url))

const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trimEnd()

/**
 * Each commit's facts, in the order asked. One call to git for all of them.
 * Lines are counted the way GitHub shows them: a moved file counts only what changed in it.
 */
function factsOf(commits) {
  // The algorithm is named, so nobody's own git settings can change the count.
  const out = git("show", "--numstat", "-M", "--diff-algorithm=myers", "--format=%x00%aI%n%an%n%s", ...commits)
  return out.split("\0").slice(1).map((block) => {
    const [date, author, subject, ...rows] = block.split("\n")
    const lines = { added: 0, removed: 0 }
    for (const row of rows.filter(Boolean)) {
      const [added, removed] = row.split("\t")
      if (added === "-") continue // pictures and PDFs have no lines
      lines.added += Number(added)
      lines.removed += Number(removed)
    }
    return { date, author, subject, ...lines }
  })
}

/**
 * GAP FOR ROW 4b: which parts of today's island arrived at this stop.
 * It is empty until part A adds src/content/parts.ts with a proof for each part. docs/specs/26-handover.md says how to fill it.
 * @returns {string[]}
 */
const partsFirstSeenIn = () => []

/** @param {{ commit: string }[]} notes the stops, oldest first */
export function readHistory(notes = stopNotes) {
  if (git("rev-parse", "--is-shallow-repository") === "true")
    throw new Error("This copy of the repo has no history. Run `git fetch --unshallow`, or check out with fetch-depth: 0.")
  const commits = notes.map((note) => note.commit)
  const newestStop = commits.at(-1)
  return {
    newestStop,
    // Counted to the newest stop and not to today, so later commits don't change this file.
    commitsUpToNewestStop: Number(git("rev-list", "--count", newestStop)),
    stops: factsOf(commits).map((facts, i) => ({ commit: commits[i], ...facts, parts: partsFirstSeenIn(commits[i], commits) })),
  }
}

export const asFile = (history) => `${JSON.stringify(history, null, 2)}\n`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(historyFile, asFile(readHistory()))
  console.log(`Wrote ${stopNotes.length} stops`)
}
