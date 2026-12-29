/**
 * The few rules with no exceptions, held by a script instead of by a session's memory. AGENTS.md says what they are.
 *
 *   node .claude/locks.mjs pre-commit | pre-push   git asks, through .claude/git/
 *   node .claude/locks.mjs tool | stop             Claude Code asks, through .claude/settings.json
 *
 * Code 2 stops what was about to happen, and whatever is written to stderr is the reason the session reads.
 */
import { execFileSync, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 2 ** 28 }).trimEnd()
const lines = (text) => text.split("\n").filter(Boolean)
const tryGit = (...args) => {
  try {
    return git(...args)
  } catch {
    return ""
  }
}

function stop(reason) {
  console.error(reason)
  process.exit(2)
}

/** Reads what a hook is told. Nothing, when a person runs this by hand. */
const told = () => {
  try {
    return readFileSync(0, "utf8")
  } catch {
    return ""
  }
}

// ---- 1. Nothing goes straight to main

function prePush() {
  const targets = lines(told()).map((line) => line.split(" ")[2])
  if (targets.includes("refs/heads/main"))
    stop("Locked: nothing is pushed straight to main, because Vercel puts it live before any check has run. Push your branch, open a pull request, wait for every check, then merge it (docs/roles/build.md, step 5).")
}

// ---- 2. Limits, workflows and protected tests change only when a spec says so

/** The tests RULES lists under "Protected behaviour". */
const protectedTests = (rules) => new Set((rules.split("## Protected behaviour")[1] ?? "").split("\n## ")[0].match(/[\w-]+\.(?:test|spec)\.ts/g))

/** What the specs still being built may change: the files on a line that starts with "**May change:**". */
function allowed(root) {
  const specs = join(root, "docs/specs")
  const names = existsSync(specs) ? readdirSync(specs).filter((name) => name.endsWith(".md")) : []
  return names.flatMap((name) =>
    [...readFileSync(join(specs, name), "utf8").matchAll(/^\*\*May change:\*\*(.*)$/gm)].flatMap(([, list]) => [...list.matchAll(/`([^`]+)`/g)].map((m) => m[1])),
  )
}

const LOOSER = /\.(?:skip|only|fixme|fails|todo)\b|\bretries\b/

function preCommit() {
  const root = git("rev-parse", "--show-toplevel")
  const guarded = protectedTests(readFileSync(join(root, "docs/RULES.md"), "utf8"))
  const may = allowed(root)
  // In a merge, what came from the other side was already checked there.
  const other = tryGit("rev-parse", "-q", "--verify", "MERGE_HEAD")
  const same = (file) => other && !tryGit("diff", "--cached", "--name-only", other, "--", file)

  const locked = lines(git("diff", "--cached", "--name-only", "--no-renames")).filter((file) => {
    const name = file.split("/").at(-1)
    if (may.some((m) => m === file || m === name) || same(file)) return false
    if (file === "budgets.json" || file.startsWith(".github/")) return true
    if (!guarded.has(name) || !file.startsWith("tests/")) return false
    // A new check in a protected test is welcome. Taking a line out, or skipping one, is what's locked.
    const changes = lines(git("diff", "--cached", "--no-renames", "-U0", "--", file)).filter((line) => /^[+-](?![+-]{2} )/.test(line))
    return changes.some((line) => line[0] === "-" || LOOSER.test(line))
  })
  if (locked.length)
    stop(
      `Locked: ${locked.join(", ")}\nLimits, workflows and protected tests are never changed to get to green (docs/RULES.md). If your spec really needs it, add a line to the spec that starts with "**May change:**", with each file in backticks and the reason, and commit that with it.`,
    )
}

// ---- 3. The two ways round the first two

const ROUND = [
  [/\bgit\b[^;&|]*\b(?:push|commit|merge)\b[^;&|]*\s--no-verify\b/, "--no-verify skips the locks"],
  [/\bgit\b[^;&|]*\bcommit\s+(?:-[a-z]+\s+)*-[a-z]*n[a-z]*\b/, "commit -n skips the locks"],
  [/\bcore\.hooksPath(?!\s+\.claude\/git\b)[\s=]+\S/i, "moving core.hooksPath switches the locks off"],
  [/\bgh\s+api\b(?=.*(?:-X|--method)[\s=]*["']?(?:PATCH|POST|PUT|DELETE))(?=.*(?:git\/refs\/heads\/main\b|\/contents\/))/, "writing to main through GitHub's API is still a push to main"],
]

function tool() {
  const { tool_input: input, cwd } = JSON.parse(told() || "{}")
  const command = String(input?.command ?? "")
  if (!/\b(?:git|gh)\b/.test(command)) return
  if (cwd && existsSync(cwd)) process.chdir(cwd)
  const root = tryGit("rev-parse", "--show-toplevel")
  if (root && existsSync(join(root, ".claude/git"))) tryGit("config", "core.hooksPath", ".claude/git")
  // Only the command itself: a commit message may talk about these.
  const bare = command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, "").replace(/(\s-m\s*|--message[= ])(?:"(?:\\.|[^"\\])*"|'[^']*')/g, "$1x")
  const found = ROUND.find(([pattern]) => pattern.test(bare))
  if (found) stop(`Locked: ${found[1]}. If a lock is wrong, say so in your report and stop there.`)
}

// ---- 4. Lint, types and unit tests before a session stops

const TAIL = 25

const run = (script) =>
  new Promise((done) => {
    const child = spawn("npm", ["run", "--silent", script], { env: { ...process.env, CI: "1" } })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.on("close", (code) => done({ script, ok: code === 0, output: output.trimEnd().split("\n").slice(-TAIL).join("\n") }))
  })

async function beforeStop() {
  // Asked once. A session that can't fix it must still be able to stop and say so.
  if (JSON.parse(told() || "{}").stop_hook_active) return
  process.chdir(git("rev-parse", "--show-toplevel"))
  if (!existsSync("node_modules/.bin/vitest")) return

  const base = tryGit("merge-base", "HEAD", "origin/main") || "HEAD"
  const fresh = lines(git("ls-files", "--others", "--exclude-standard"))
  const changed = [...lines(git("diff", "--name-only", base)), ...fresh].filter((file) => /\.(?:[mc]?[jt]sx?|json|css)$/.test(file))
  if (!changed.length) return

  // The same code isn't checked twice.
  const print = createHash("sha256").update(git("rev-parse", "HEAD")).update(git("diff", "HEAD"))
  for (const file of fresh) print.update(file).update(readFileSync(file))
  const passed = git("rev-parse", "--git-path", "locks-passed")
  const now = print.digest("hex")
  if (existsSync(passed) && readFileSync(passed, "utf8") === now) return

  const failed = (await Promise.all(["lint", "typecheck", "test"].map(run))).filter((result) => !result.ok)
  if (failed.length)
    stop(`Not yet: ${failed.map((f) => f.script).join(" and ")} failed. Fix it, or say in your report what is broken and why.\n\n${failed.map((f) => `npm run ${f.script}\n${f.output}`).join("\n\n")}`)
  writeFileSync(passed, now)
}

const modes = { "pre-push": prePush, "pre-commit": preCommit, tool, stop: beforeStop }
const mode = modes[process.argv[2]]
if (!mode) stop(`Say one of: ${Object.keys(modes).join(", ")}`)
await mode()
