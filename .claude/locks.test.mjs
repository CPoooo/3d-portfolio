/** Breaks each lock's rule once, in a throwaway repo, and sees it hold. Run with: node --test .claude/locks.test.mjs */
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, beforeEach, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const locks = fileURLToPath(import.meta.resolve("./locks.mjs"))
const made = []
let repo

const run = (command, args, input) => {
  const { status, stderr } = spawnSync(command, args, { cwd: repo, encoding: "utf8", input })
  return { ok: status === 0, status, said: stderr }
}
const git = (...args) => run("git", args)
const write = (file, text) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true })
  writeFileSync(join(repo, file), text)
}
const save = (message = "Try it") => (git("add", "-A"), git("commit", "-m", message))
const claude = (mode, told) => run("node", [".claude/locks.mjs", mode], JSON.stringify(told))
const bash = (command) => claude("tool", { cwd: repo, tool_input: { command } })

const test = (body) => `it("walks", () => {\n  ${body}\n})\n`

beforeEach(() => {
  const home = mkdtempSync(join(tmpdir(), "locks-"))
  made.push(home)
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", join(home, "github")])
  repo = join(home, "work")
  execFileSync("git", ["clone", "-q", join(home, "github"), repo], { stdio: "ignore" })
  git("config", "user.name", "Test")
  git("config", "user.email", "test@example.com")
  cpSync(locks, join(repo, ".claude/locks.mjs"))
  cpSync(join(dirname(locks), "git"), join(repo, ".claude/git"), { recursive: true })
  write("docs/RULES.md", "## Protected behaviour\n| walks | `walk.test.ts` |\n\n## What checks it\n| `other.test.ts` |\n")
  write("docs/specs/50-thing.md", "# A thing\n")
  write("budgets.json", "{}")
  write(".github/workflows/check.yml", "name: check\n")
  write("tests/unit/walk.test.ts", test("expect(walk()).toBe(1)"))
  write("tests/unit/other.test.ts", test("expect(other()).toBe(1)"))
  save("Start")
  git("push", "-q", "origin", "HEAD:main")
  git("switch", "-qc", "build/50-thing")
  git("config", "core.hooksPath", ".claude/git")
})
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe("straight to main", () => {
  it("is stopped, however it's written", () => {
    write("a.txt", "a")
    save()
    for (const args of [["origin", "HEAD:main"], ["origin", "HEAD:refs/heads/main"], ["--force", "origin", "HEAD:main"], ["origin", "HEAD:build/50-thing", "HEAD:main"]]) {
      const push = git("push", ...args)
      assert.equal(push.ok, false, args.join(" "))
      assert.match(push.said, /pull request/)
    }
  })
  it("a branch goes through, even one with main in its name", () => {
    assert.ok(git("push", "origin", "HEAD:build/50-thing").ok)
    assert.ok(git("push", "origin", "HEAD:build/main-street").ok)
  })
})

describe("limits, workflows and protected tests", () => {
  const breaks = {
    "budgets.json": () => write("budgets.json", '{"script": 999}'),
    ".github/workflows/check.yml": () => write(".github/workflows/check.yml", "name: nothing\n"),
    "tests/unit/walk.test.ts": () => write("tests/unit/walk.test.ts", test("expect(walk()).toBeTruthy()")),
  }
  for (const [file, change] of Object.entries(breaks)) {
    it(`${file} stays as it is`, () => {
      change()
      const commit = save()
      assert.equal(commit.ok, false)
      assert.match(commit.said, new RegExp(file))
    })
    it(`${file} changes when a spec says so`, () => {
      change()
      write("docs/specs/50-thing.md", `# A thing\n\n**May change:** \`${file.split("/").at(-1)}\`, because it is new.\n`.replace("check.yml", ".github/workflows/check.yml"))
      assert.ok(save().ok)
    })
  }
  it("a protected test can't be deleted, renamed away or skipped", () => {
    git("rm", "-q", "tests/unit/walk.test.ts")
    assert.equal(git("commit", "-m", "x").ok, false)
    git("reset", "-q", "--hard")
    git("mv", "tests/unit/walk.test.ts", "tests/unit/gone.ts")
    assert.equal(git("commit", "-m", "x").ok, false)
    git("reset", "-q", "--hard")
    write("tests/unit/walk.test.ts", readFileSync(join(repo, "tests/unit/walk.test.ts"), "utf8") + "describe.skip('x', () => {})\n")
    assert.equal(save().ok, false)
  })
  it("a new check in a protected test is fine, and so is any change to another test", () => {
    write("tests/unit/walk.test.ts", readFileSync(join(repo, "tests/unit/walk.test.ts"), "utf8") + test("expect(run()).toBe(2)"))
    write("tests/unit/other.test.ts", test("expect(other()).toBe(2)"))
    assert.ok(save().ok)
  })
  it("merging main brings its changes in, and nothing else", () => {
    write("a.txt", "mine")
    save()
    git("switch", "-q", "--detach", "origin/main")
    write("budgets.json", '{"script": 2}')
    write("a.txt", "theirs")
    git("add", "-A")
    git("commit", "--no-verify", "-m", "Theirs")
    const theirs = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim()
    git("switch", "-q", "build/50-thing")
    git("merge", theirs)
    write("a.txt", "both")
    write("budgets.json", '{"script": 3}')
    assert.equal(save().ok, false)
    write("budgets.json", '{"script": 2}')
    assert.ok(save().ok)
  })
})

describe("ways round", () => {
  it("are stopped", () => {
    for (const command of [
      "git push --no-verify origin HEAD:main",
      'git commit -m "x" --no-verify',
      "git commit -nm x",
      "git commit -a -n -m x",
      "git -c core.hooksPath=/dev/null push origin HEAD:main",
      "git config core.hooksPath /tmp/none",
      "gh api -X PATCH repos/o/r/git/refs/heads/main -f sha=1",
      "gh api repos/o/r/contents/a.txt -X PUT -f message=x",
    ])
      assert.equal(bash(command).status, 2, command)
  })
  it("everyday commands go through, and switch the git locks on", () => {
    git("config", "--unset", "core.hooksPath")
    for (const command of [
      "git status && npm run check",
      'git commit -m "Say why --no-verify is locked"',
      "git commit -F - <<'E'\nNever use git commit --no-verify\nE",
      "git log -n 5",
      "git commit -am 'Name the new thing'",
      "git config core.hooksPath .claude/git",
      "gh api -X PUT repos/o/r/pulls/3/merge -f merge_method=merge",
      "gh api repos/o/r/contents/a.txt",
      "ls",
    ])
      assert.equal(bash(command).status, 0, command)
    assert.equal(execFileSync("git", ["config", "core.hooksPath"], { cwd: repo, encoding: "utf8" }).trim(), ".claude/git")
  })
})

describe("before a session stops", () => {
  const project = (scripts) => {
    write("package.json", JSON.stringify({ scripts: { lint: "true", typecheck: "true", test: "true", ...scripts } }))
    write("node_modules/.bin/vitest", "")
    write(".gitignore", "node_modules\n")
  }
  it("a failing check sends it back once, and says which", () => {
    project({ typecheck: "echo 'walk.ts: not a number' && false" })
    const first = claude("stop", { stop_hook_active: false })
    assert.equal(first.status, 2)
    assert.match(first.said, /typecheck failed[\s\S]*not a number/)
    assert.equal(claude("stop", { stop_hook_active: true }).status, 0)
  })
  it("passing code is checked once, and again when it changes", () => {
    project({ test: "echo ran >> ran.log" })
    write(".gitignore", "node_modules\nran.log\n")
    const runs = () => readFileSync(join(repo, "ran.log"), "utf8").match(/ran/g).length
    claude("stop", {})
    claude("stop", {})
    assert.equal(runs(), 1)
    write("new.ts", "export const a = 1")
    claude("stop", {})
    assert.equal(runs(), 2)
  })
  it("a session that only talked, or only wrote docs, isn't held up", () => {
    write("docs/note.md", "hello")
    assert.equal(claude("stop", {}).status, 0)
  })
})
