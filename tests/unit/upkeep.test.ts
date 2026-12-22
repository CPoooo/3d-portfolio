import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  FRESH_DAYS,
  isFresh,
  MAX_RUNS,
  upkeep,
  upkeepCard,
  upkeepFooter,
  upkeepProblems,
  type CommitReader,
  type Upkeep,
} from "@/lib/upkeep"

const DAY = 86_400_000
const HASH = "a".repeat(40)
const run = (over: Partial<Upkeep> = {}): Upkeep => ({ date: "2026-12-28T21:58:00-07:00", result: "nothing-needed", changes: [], ...over })
const change = (text: string, commit = HASH) => ({ commit, text })
const after = (days: number, from = run()) => Date.parse(from.date) + days * DAY

describe("the card's words", () => {
  it("says how many things changed and links each to its commit", () => {
    const card = upkeepCard([run({ result: "changed", changes: [change("One"), change("Two"), change("Three")] })], after(1))
    expect(card.headline).toBe("Last looked after on Dec 28. 3 things changed.")
    expect(card.changes[0]).toEqual({ text: "One", href: `https://github.com/CPoooo/3d-portfolio/commit/${HASH}` })
    expect(card.changes.map((c) => c.text)).toEqual(["One", "Two", "Three"])
  })
  it("counts one thing as one thing", () => {
    expect(upkeepCard([run({ result: "changed", changes: [change("One")] })], after(1)).headline).toContain("1 thing changed.")
  })
  it("says so when nothing was needed", () => {
    const card = upkeepCard([run()], after(1))
    expect(card.headline).toBe("Last looked after on Dec 28. Everything was in order, so nothing changed.")
    expect(card.changes).toEqual([])
  })
  it("says so when something is broken", () => {
    expect(upkeepCard([run({ result: "found-a-problem" })], after(1)).headline).toBe(
      "Checked on Dec 28. Something needs fixing, and it's been written down."
    )
  })
  it("is honest when no run has finished yet", () => {
    const card = upkeepCard([], after(0))
    expect(card.headline).toBe("No upkeep run has finished yet, so there's nothing to show.")
    expect(card.changes).toEqual([])
    expect(card.note).not.toContain("once a week")
    expect(upkeepFooter([])).toBeNull()
    expect(isFresh([], after(0))).toBe(false)
  })
  it("shows only the newest run", () => {
    const older = run({ date: "2026-12-21", result: "changed", changes: [change("Old")] })
    expect(upkeepCard([run(), older], after(1)).changes).toEqual([])
  })
  it("shows the day the entry was written on, whatever the visitor's time zone", () => {
    // 21:58 in Arizona is already the 29th in UTC.
    expect(upkeepCard([run()], after(1)).headline).toContain("Dec 28.")
    expect(upkeepCard([run({ date: "2026-12-28" })], after(1)).headline).toContain("Dec 28.")
  })
  it("never says when the next run is, nor today or just now", () => {
    for (const entries of [[], [run()], [run({ result: "found-a-problem" })]])
      for (const days of [0, 5, 40]) {
        const { headline, note } = upkeepCard(entries, after(days))
        expect(`${headline} ${note}`).not.toMatch(/\b(next|today|just now|tomorrow|soon|will)\b/i)
      }
  })
})

describe("the ten-day rule", () => {
  it.each([
    [0, true],
    [9, true],
    [10, true],
    [11, false],
  ])("after %i days, once a week is claimed: %s", (days, weekly) => {
    expect(upkeepCard([run()], after(days)).note.includes("once a week")).toBe(weekly)
    expect(isFresh([run()], after(days))).toBe(weekly)
  })
  it("ends the moment the tenth day is over", () => {
    expect(isFresh([run()], after(FRESH_DAYS) + 1)).toBe(false)
  })
  it("adds the year once the date alone could mislead", () => {
    expect(upkeepCard([run()], after(360)).headline).toContain("Dec 28, 2026.")
  })
  it("keeps the footer true for ever: a date with its year, and no age", () => {
    expect(upkeepFooter([run()])).toBe("Last looked after on Dec 28, 2026")
    expect(upkeepFooter([run({ result: "found-a-problem" })])).toBe("Checked on Dec 28, 2026")
  })
})

/** Reads commits from a real repository, and only ones the current branch contains. */
function gitReader(cwd: string): CommitReader {
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  return (hash) => {
    try {
      git("merge-base", "--is-ancestor", hash, "HEAD")
      const message = git("log", "-1", "--format=%B", hash)
      return { subject: message.split("\n")[0], message }
    } catch {
      return null
    }
  }
}

describe("every entry against git", () => {
  let repo = ""
  let hash = ""
  let byBuilder = ""
  let abandoned = ""
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], {
      cwd: repo,
      encoding: "utf8",
    }).trim()
  const commit = (...lines: string[]) => {
    git("commit", "--allow-empty", "-q", "-m", lines.join("\n"))
    return git("rev-parse", "HEAD")
  }

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), "upkeep-"))
    git("init", "-q")
    byBuilder = commit("Add a pond")
    hash = commit("Say each rule once", "", "Role: caretaker")
    abandoned = commit("Tidy the paths", "", "Role: caretaker")
    git("reset", "-q", "--hard", hash)
  })
  afterAll(() => rmSync(repo, { recursive: true, force: true }))

  const problems = (c: { commit: string; text: string }) =>
    upkeepProblems([run({ result: "changed", changes: [c] })], gitReader(repo))

  it("the real file has no problem", () => {
    expect(upkeepProblems(upkeep, gitReader(process.cwd()))).toEqual([])
  })
  it("accepts a caretaker's commit, word for word", () => {
    expect(problems(change("Say each rule once", hash))).toEqual([])
  })
  it("refuses a made-up commit", () => {
    expect(problems(change("Say each rule once", "b".repeat(40)))[0]).toContain("isn't in this branch's history")
  })
  it("refuses a commit that never reached this branch", () => {
    expect(problems(change("Tidy the paths", abandoned))[0]).toContain("isn't in this branch's history")
  })
  it("refuses a changed word", () => {
    expect(problems(change("Say every rule once", hash))[0]).toContain('says "Say each rule once"')
  })
  it("refuses a commit from another kind of session", () => {
    expect(problems(change("Add a pond", byBuilder))[0]).toContain("isn't a caretaker's")
  })
  it("refuses a short hash", () => {
    expect(problems(change("Say each rule once", hash.slice(0, 7)))[0]).toContain("full commit hash")
  })
})

describe("the file's shape", () => {
  const none: CommitReader = () => null
  it("keeps the newest runs first, and at most twelve", () => {
    expect(upkeepProblems([run({ date: "2026-12-21" }), run()], none)[0]).toContain("newer than the run above it")
    expect(upkeepProblems(Array.from({ length: MAX_RUNS + 1 }, () => run()), none)[0]).toContain("keep the newest 12")
  })
  it("refuses a result that contradicts its list", () => {
    expect(upkeepProblems([run({ result: "changed" })], none)[0]).toContain("lists nothing")
    expect(upkeepProblems([run({ changes: [change("One")] })], none)[0]).toContain("says nothing changed")
    expect(upkeepProblems([run({ result: "great" as never })], none)[0]).toContain("isn't a result")
  })
  it("refuses a date it can't read, or a time without its offset", () => {
    for (const date of ["last Sunday", "2026-12-28T21:58:00", "2026-13-01"])
      expect(upkeepProblems([run({ date })], none)[0]).toContain("the date isn't")
  })
})
