import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { gzipSync } from "node:zlib"
import { describe, expect, it, vi } from "vitest"

import { CONTRACT, type ArcadeModule } from "@/arcade/contract"
import { cabinetOf, cabinets } from "@/arcade/registry"
import { runGame } from "@/arcade/run-game"
import { arcade } from "@/content/arcade"
import { projects } from "@/content/projects"

const ARCADE = join(__dirname, "../../src/arcade")
const GAMES = join(ARCADE, "games")

describe("the cabinets", () => {
  it("have no id twice", () => {
    const ids = cabinets.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("say only what the content says", () => {
    const written = Object.values(arcade.games)
    for (const c of cabinets) expect(written).toContainEqual(expect.objectContaining({ title: c.title, line: c.line }))
  })

  it("say the same as the project they belong to", () => {
    for (const c of cabinets.filter((c) => c.project)) {
      const project = projects.find((p) => p.slug === c.project)!
      expect(c.page).toBe(project.links.live ?? `/projects/${project.slug}`)
    }
    const undead = projects.find((p) => p.slug === "undead-horizon")!
    expect(arcade.games.undeadHorizon).toMatchObject({ title: undead.title, line: undead.tagline })
  })

  it("load a game that speaks this contract and has the cabinet's own id", async () => {
    for (const c of cabinets) {
      const game = await c.load()
      expect(game.contract).toBe(CONTRACT)
      expect(game.meta.id).toBe(c.id)
    }
  })
})

describe("the project a cabinet belongs to", () => {
  it("is one of Cameron's, and its card offers to play it", () => {
    for (const c of cabinets.filter((c) => c.project)) {
      expect(projects.map((p) => p.slug)).toContain(c.project)
      expect(cabinetOf(c.project!)).toBe(c)
    }
    expect(cabinetOf("rabbit-holes")).toBeUndefined()
  })
})

describe("the copied games", () => {
  for (const id of readdirSync(GAMES)) {
    const code = readFileSync(join(GAMES, id, "arcade.js"))
    const source = JSON.parse(readFileSync(join(GAMES, id, "SOURCE.json"), "utf8"))

    it(`${id} is exactly the file that was built`, () => {
      expect(source.commit).toMatch(/^[0-9a-f]{40}$/)
      expect(createHash("sha256").update(code).digest("hex")).toBe(source.sha256)
    })

    it(`${id} fits the limit in RULES`, () => {
      expect(gzipSync(code).length).toBeLessThanOrEqual(40 * 1024)
    })
  }

  it("are imported only through `load`, so nothing downloads early", () => {
    const files = readdirSync(ARCADE).filter((f) => /\.tsx?$/.test(f))
    for (const f of files) expect(readFileSync(join(ARCADE, f), "utf8"), f).not.toMatch(/from\s+["']\.\/games/)
  })
})

describe("runGame", () => {
  const el = {} as HTMLElement
  const flush = () => new Promise((resolve) => setTimeout(resolve))

  function fake({ contract = CONTRACT, mountError }: { contract?: number; mountError?: Error } = {}) {
    const handle = { setPaused: vi.fn(), setSound: vi.fn(), destroy: vi.fn() }
    const mount = vi.fn<ArcadeModule["mount"]>(() => {
      if (mountError) throw mountError
      return handle
    })
    let arrive!: () => void
    const load = () =>
      new Promise<ArcadeModule>((resolve) => {
        arrive = () => resolve({ contract, meta: { id: "fake", title: "Fake", controls: "" }, mount })
      })
    const onReady = vi.fn()
    const onFail = vi.fn()
    const game = runGame({ cabinet: { id: "fake", load }, el, host: { reducedMotion: false, exit: () => {} }, onReady, onFail })
    return { game, handle, mount, onReady, onFail, arrive: () => (arrive(), flush()) }
  }

  it("mounts the game silent, with its own storage prefix", async () => {
    const t = fake()
    await t.arrive()
    expect(t.mount).toHaveBeenCalledWith(el, expect.objectContaining({ sound: false, storagePrefix: "cp-arcade:fake:" }))
    expect(t.onReady).toHaveBeenCalledOnce()
    expect(t.handle.setPaused).not.toHaveBeenCalled()
  })

  it("hands over what the visitor chose while it was still loading", async () => {
    const t = fake()
    t.game.setSound(true)
    t.game.setPaused(true)
    await t.arrive()
    expect(t.mount).toHaveBeenCalledWith(el, expect.objectContaining({ sound: true }))
    expect(t.handle.setPaused).toHaveBeenCalledExactlyOnceWith(true)
  })

  it("never mounts a game that was closed before it arrived", async () => {
    const t = fake()
    t.game.destroy()
    await t.arrive()
    expect(t.mount).not.toHaveBeenCalled()
    expect(t.onReady).not.toHaveBeenCalled()
  })

  it("passes on pause and sound once, and only when they change", async () => {
    const t = fake()
    await t.arrive()
    t.game.setPaused(false)
    t.game.setPaused(true)
    t.game.setPaused(true)
    t.game.setSound(false)
    t.game.setSound(true)
    expect(t.handle.setPaused.mock.calls).toEqual([[true]])
    expect(t.handle.setSound.mock.calls).toEqual([[true]])
  })

  it("waits for a game that has more to load, and clears it away if that fails", async () => {
    const box = {} as HTMLElement
    const destroy = vi.fn()
    let settle!: { yes: () => void; no: (e: Error) => void }
    const mount = () => ({ setPaused() {}, setSound() {}, destroy, ready: new Promise<void>((yes, no) => (settle = { yes, no })) })
    const load = async () => ({ contract: CONTRACT, meta: { id: "slow", title: "Slow", controls: "" }, mount })
    const open = () => {
      const onReady = vi.fn()
      const onFail = vi.fn()
      runGame({ cabinet: { id: "slow", load }, el: box, host: { reducedMotion: false, exit: () => {} }, onReady, onFail })
      return { onReady, onFail }
    }
    const good = open()
    await flush()
    expect(good.onReady).not.toHaveBeenCalled()
    settle.yes()
    await flush()
    expect(good.onReady).toHaveBeenCalledOnce()

    const bad = open()
    await flush()
    settle.no(new Error("offline"))
    await flush()
    expect(bad.onFail).toHaveBeenCalledOnce()
    expect(destroy).toHaveBeenCalledOnce()
  })

  it("destroys the game once", async () => {
    const t = fake()
    await t.arrive()
    t.game.destroy()
    t.game.destroy()
    expect(t.handle.destroy).toHaveBeenCalledOnce()
  })

  it("reports a game that won't load, won't mount or speaks another contract", async () => {
    const onFail = vi.fn()
    const lost = new Error("offline")
    runGame({ cabinet: { id: "lost", load: () => Promise.reject(lost) }, el, host: { reducedMotion: false, exit: () => {} }, onReady: vi.fn(), onFail })
    await flush()
    expect(onFail).toHaveBeenCalledWith(lost)

    const broken = fake({ mountError: new Error("no canvas") })
    await broken.arrive()
    expect(broken.onFail).toHaveBeenCalledOnce()

    const newer = fake({ contract: CONTRACT + 1 })
    await newer.arrive()
    expect(newer.mount).not.toHaveBeenCalled()
    expect(newer.onFail).toHaveBeenCalledOnce()
  })
})
