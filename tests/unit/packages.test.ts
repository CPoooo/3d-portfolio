import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

type Entry = { resolved?: string; integrity?: string; link?: boolean; hasInstallScript?: boolean; dev?: boolean }
const lock = JSON.parse(readFileSync(new URL("../../package-lock.json", import.meta.url), "utf8")) as { packages: Record<string, Entry> }
const packages = Object.entries(lock.packages).filter(([path]) => path)

it("every package comes from npm's own registry, with a hash to hold it to", () => {
  const odd = packages.filter(([, p]) => !p.resolved?.startsWith("https://registry.npmjs.org/") || !p.integrity?.startsWith("sha512-"))
  expect(odd.map(([path]) => path)).toEqual([])
})

/** A script that runs at install can do anything on the machine that installs it. A new one here deserves a look first. */
it("only packages somebody looked at run a script at install, and none of them ships", () => {
  const scripts = packages.filter(([, p]) => p.hasInstallScript)
  expect(scripts.map(([path]) => path.replace("node_modules/", "")).sort()).toEqual(["esbuild", "fsevents", "unrs-resolver"])
  expect(scripts.filter(([, p]) => !p.dev)).toEqual([])
})
