/**
 * Takes the newest build of a game into the arcade, in one command:
 *
 *   node src/arcade/update-game.mjs tic-tac-toe            the newest commit on its main branch
 *   node src/arcade/update-game.mjs tic-tac-toe <commit>   that commit
 *
 * It clones the game's own repo into a temporary folder, builds it there, copies the two built
 * files here, and records the commit and the file's hash in SOURCE.json. Nothing is changed
 * unless the build works, fits, and imports nothing.
 */
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { gzipSync } from "node:zlib"

/** What a game may weigh over the network (docs/RULES.md, Limits). */
const MAX_GZIPPED = 40 * 1024
const FILES = ["arcade.js", "arcade.d.ts"]

const [id, commit] = process.argv.slice(2)
if (!id || !/^[a-z0-9-]+$/.test(id)) throw new Error("Which game? For example: node src/arcade/update-game.mjs tic-tac-toe")
if (commit && !/^[0-9a-f]{40}$/.test(commit)) throw new Error("Give the commit's full 40 characters")

const game = new URL(`games/${id}/`, import.meta.url)
const source = JSON.parse(readFileSync(new URL("SOURCE.json", game), "utf8"))
const clone = mkdtempSync(join(tmpdir(), `arcade-${id}-`))
const run = (command, args, cwd = clone) => execFileSync(command, args, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" }).trim()

try {
  run("git", ["init", "--quiet"])
  run("git", ["fetch", "--quiet", "--depth", "1", source.repo, commit ?? "main"])
  run("git", ["checkout", "--quiet", "FETCH_HEAD"])
  const built = run("git", ["rev-parse", "HEAD"])

  const folder = join(clone, source.folder)
  run("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], folder)
  run("npm", ["run", source.script], folder)

  const output = join(folder, source.output)
  const code = readFileSync(join(output, "arcade.js"))
  const gzipped = gzipSync(code).length
  if (gzipped > MAX_GZIPPED) throw new Error(`${id} is ${gzipped} bytes gzipped, over the limit of ${MAX_GZIPPED}`)
  if (/(^|[;}\s])import\s*[{*"']/.test(code.toString())) throw new Error(`${id} still imports something. It has to be one file`)

  for (const file of FILES) copyFileSync(join(output, file), new URL(file, game))
  const sha256 = createHash("sha256").update(code).digest("hex")
  writeFileSync(new URL("SOURCE.json", game), `${JSON.stringify({ ...source, commit: built, sha256 }, null, 2)}\n`)

  const unchanged = source.commit === built && source.sha256 === sha256
  console.log(`${id}: ${unchanged ? "already the newest" : `${source.commit.slice(0, 7) || "nothing"} -> ${built.slice(0, 7)}`}, ${(gzipped / 1024).toFixed(1)} KB gzipped`)
} finally {
  rmSync(clone, { recursive: true, force: true })
}
