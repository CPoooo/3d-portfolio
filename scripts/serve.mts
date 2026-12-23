/** What the scripts that look at a finished build share: a server for it, and a browser. */
import { spawn } from "node:child_process"
import { join } from "node:path"
import { chromium } from "@playwright/test"

/** Serve the build in `dir`. Answers its address and how to stop it. */
export async function serve(dir: string, port: number) {
  const url = `http://localhost:${port}`
  if (await answers(url)) throw new Error(`Something is already running on port ${port}. Stop it first, or this would measure the wrong build.`)
  const server = spawn(process.execPath, [join(dir, "node_modules/next/dist/bin/next"), "start", "-p", String(port)], { cwd: dir, stdio: "ignore" })
  const stop = () => void server.kill()
  process.once("exit", stop)
  for (let i = 0; i < 100; i++) {
    if (await answers(url)) return { url, stop }
    if (server.exitCode !== null) break
    await new Promise((r) => setTimeout(r, 200))
  }
  stop()
  throw new Error(`The build in ${dir} didn't start. Has npm run build finished there?`)
}

const answers = (url: string) =>
  fetch(url).then(
    () => true,
    () => false
  )

/** Chromium, from PW_CHROMIUM_PATH where Playwright's own download is blocked (see docs/roles/build.md). */
export function launch() {
  const executablePath = process.env.PW_CHROMIUM_PATH
  return chromium.launch(executablePath ? { executablePath, args: ["--no-sandbox"] } : {})
}
