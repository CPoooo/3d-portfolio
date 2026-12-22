import { execFileSync } from "node:child_process"
import { readFileSync, statSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { cameronsWords, historyWords, islandCommit, photoPath, stopNotes } from "@/content/history"
import history from "@/content/history.generated.json"
import { asFile, historyFile, readHistory } from "../../scripts/history.mjs"

const fromGit = asFile(readHistory())
const written = readFileSync(historyFile, "utf8")
const decisions = readFileSync("docs/DECISIONS.md", "utf8")
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim()

describe("the history file", () => {
  it("is exactly what git says today, and running the script twice changes nothing", () => {
    expect(fromGit).toBe(written)
    expect(asFile(readHistory())).toBe(fromGit)
  })

  it("stops matching when one letter of a message is changed", () => {
    const { subject } = history.stops[1]
    const tampered = written.replace(subject, subject.replace("ballpark", "bellpark"))
    expect(tampered).not.toBe(written)
    expect(fromGit).not.toBe(tampered)
  })

  it("agrees with git on every fact, asked another way", () => {
    for (const stop of history.stops) {
      const [subject, author, seconds] = git("log", "-1", "--format=%s%n%an%n%at", stop.commit).split("\n")
      expect(stop).toMatchObject({ subject, author })
      expect(new Date(stop.date).getTime()).toBe(Number(seconds) * 1000)
      const totals = git("-c", "diff.renames=true", "show", "--shortstat", "--format=", stop.commit)
      expect(Number(totals.match(/(\d+) insertion/)?.[1] ?? 0)).toBe(stop.added)
      expect(Number(totals.match(/(\d+) deletion/)?.[1] ?? 0)).toBe(stop.removed)
    }
  })

  it("has one stop for each note, oldest first, on one line of history", () => {
    expect(history.stops.map((s) => s.commit)).toEqual(stopNotes.map((n) => n.commit))
    expect(history.newestStop).toBe(stopNotes.at(-1)!.commit)
    for (let i = 1; i < stopNotes.length; i++) {
      // Exits with an error, and so throws, when the first isn't an ancestor of the second.
      git("merge-base", "--is-ancestor", stopNotes[i - 1].commit, stopNotes[i].commit)
    }
    expect(stopNotes.some((n) => n.commit === islandCommit)).toBe(true)
  })
})

describe("the words around the stops", () => {
  it("leaves out the commits that show something personal", () => {
    // Named in spec 26. Compared through git, so a longer or shorter hash can't slip past.
    const personal = ["985c5be", "406023a", "e1525b8"].map((c) => git("rev-parse", c))
    for (const { commit } of stopNotes) expect(personal).not.toContain(git("rev-parse", commit))
  })

  it("retells decisions that are really in DECISIONS, and never quotes them", () => {
    for (const { decision } of stopNotes) {
      if (!decision) continue
      expect(decisions).toContain(`| ${decision.id} |`)
      expect(decision.told).not.toMatch(/["“”]/)
    }
  })

  it("holds Cameron's three lines letter for letter (D31)", () => {
    expect(cameronsWords).toEqual({
      bareGround: "Minecraft survival island, day 1",
      rebuilt: "Kinda cool, isn't it?",
      besideSpecs: "It's not vibe coding if it's cool enough.",
    })
    for (const line of Object.values(cameronsWords)) expect(decisions).toContain(`"${line}"`)
  })

  it("says that the stops are a selection", () => {
    expect(historyWords.selection(history.stops.length, history.commitsUpToNewestStop)).toMatch(/^\d+ of \d+ commits$/)
    expect(history.commitsUpToNewestStop).toBeGreaterThan(history.stops.length)
  })
})

describe("the photos", () => {
  it("are all there, described, and 40 KB or less", () => {
    for (const { commit, photo } of stopNotes) {
      if (!photo) continue
      const file = `public${photoPath(commit)}`
      expect(statSync(file).size, file).toBeLessThanOrEqual(40 * 1024)
      expect(readFileSync(file).subarray(4, 12).toString("latin1"), file).toBe("ftypavif")
      expect(photo.alt.length, commit).toBeGreaterThan(30)
    }
  })
})
