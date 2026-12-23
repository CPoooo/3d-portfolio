/**
 * Everything a change must pass before it goes to main (spec 25, part C). One line per check.
 *
 *   npm run check
 *
 * `npm run look` is separate: it compares with main, and what may change depends on the piece you're building.
 */
import { spawn } from "node:child_process"
import { resolve } from "node:path"

const root = resolve(import.meta.dirname, "..")

/** Lines of a failed check's output worth showing. The rest is a rerun away. */
const TAIL = 60

let failed = false

function check(name: string, ...script: string[]) {
  const started = Date.now()
  return new Promise<boolean>((done) => {
    // CI makes Playwright start its own server, never borrow one that may be serving an older build.
    const child = spawn("npm", ["run", ...script], { cwd: root, env: { ...process.env, CI: "1" } })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.on("close", (code) => {
      const ok = code === 0
      if (!ok) {
        failed = true
        console.log(output.trimEnd().split("\n").slice(-TAIL).join("\n"))
      }
      console.log(`${ok ? "ok  " : "FAIL"} ${name} (${Math.round((Date.now() - started) / 1000)} s)`)
      done(ok)
    })
  })
}

// Together, because none of them needs the build. The build comes alone after: it and typecheck write the same folder.
await Promise.all([check("lint", "lint"), check("types", "typecheck"), check("unit tests", "test"), check("unused code", "unused")])
if (await check("build", "build")) {
  await check("size", "budget")
  await check("browser tests", "test:e2e", "--", "--project=android", "--project=desktop", "--reporter=line")
} else console.log("---- size and browser tests need a build, so they didn't run")

process.exit(failed ? 1 : 0)
