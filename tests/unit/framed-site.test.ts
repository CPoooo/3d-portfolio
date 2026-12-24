import { afterEach, describe, expect, it, vi } from "vitest"

import { ALLOW, assertElsewhere, framedSite, PATIENCE_MS, SANDBOX } from "../../src/arcade/framed-site"
import { projects } from "../../src/content/projects"

const project = projects.find((p) => p.slug === "undead-horizon")!
const cabinet = { id: project.slug, url: project.links.live!, title: project.title }
const host = { sound: false, reducedMotion: false, storagePrefix: "", exit: () => {} }

/** Just enough of a page to mount into: these tests run without a browser. */
function fakePage(origin = "https://portfolio.example") {
  const children: unknown[] = []
  const makeFrame = () => {
    const attributes: Record<string, string> = {}
    const listeners: Record<string, () => void> = {}
    const frame = {
      attributes,
      listeners,
      style: { cssText: "" },
      title: "",
      src: "",
      focused: 0,
      setAttribute: (name: string, value: string) => void (attributes[name] = value),
      addEventListener: (name: string, run: () => void) => void (listeners[name] = run),
      focus: () => void (frame.focused += 1),
      remove: () => void children.splice(children.indexOf(frame), 1),
    }
    return frame
  }
  const el = {
    ownerDocument: { location: { origin }, createElement: makeFrame },
    append: (child: unknown) => void children.push(child),
  }
  return { el: el as unknown as HTMLElement, children: children as ReturnType<typeof makeFrame>[] }
}

describe("the frame around Undead Horizon", () => {
  afterEach(() => void vi.useRealTimers())

  it("opens the live game from src/content, sandboxed", () => {
    const { el, children } = fakePage()
    framedSite(cabinet).mount(el, host)
    expect(children).toHaveLength(1)
    expect(children[0].src).toBe(project.links.live)
    expect(children[0].title).toBe(project.title)
    expect(children[0].attributes).toEqual({ sandbox: SANDBOX, allow: ALLOW })
  })

  it("lets the game's own leave buttons work, and no more than it needs", () => {
    expect(SANDBOX.split(" ").sort()).toEqual(["allow-modals", "allow-same-origin", "allow-scripts"])
  })

  it("gives the game the keyboard once it has loaded", () => {
    const { el, children } = fakePage()
    framedSite(cabinet).mount(el, host)
    expect(children[0].focused).toBe(0)
    children[0].listeners.load()
    expect(children[0].focused).toBe(1)
  })

  it("is ready when its page arrives, and gives up on one that never does", async () => {
    vi.useFakeTimers()
    const { el, children } = fakePage()
    const good = framedSite(cabinet).mount(el, host)
    children[0].listeners.load()
    await expect(good.ready).resolves.toBeUndefined()

    const lost = framedSite(cabinet).mount(el, host)
    const outcome = expect(lost.ready).rejects.toThrow(/didn't answer/)
    vi.advanceTimersByTime(PATIENCE_MS)
    await outcome
  })

  it("leaves nothing behind after five opens and closes", () => {
    const { el, children } = fakePage()
    const game = framedSite(cabinet)
    for (let i = 0; i < 5; i++) game.mount(el, host).destroy()
    expect(children).toHaveLength(0)
  })

  it("refuses to frame a page on our own address, where the sandbox would mean nothing", () => {
    const game = new URL(project.links.live!)
    expect(() => assertElsewhere(game.href, game.origin)).toThrow()
    expect(() => assertElsewhere("http://example.com/", "https://portfolio.example")).toThrow()
    const { el, children } = fakePage(game.origin)
    expect(() => framedSite(cabinet).mount(el, host)).toThrow()
    expect(children).toHaveLength(0)
  })
})
