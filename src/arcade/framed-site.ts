/**
 * A game that is a whole site of its own, such as Undead Horizon, inside the arcade (spec 21, part C).
 * It can't be a module in our page, so this wraps its live address in an iframe and gives the arcade
 * the same `mount` every other game has.
 */
import { CONTRACT, type ArcadeModule } from "./contract"

/**
 * - scripts: it is a game.
 * - same-origin: without it the game has no storage and can't start its saves. Safe only because
 *   the game lives on another address than this site. `assertElsewhere` holds that line.
 * - modals: "Abandon run" and leaving the Home Base ask through `confirm()`. In a sandbox without
 *   this, `confirm()` quietly answers no, so those buttons would do nothing.
 *
 * Left out on purpose: pointer lock (the game never asks for it), popups, top navigation, forms.
 */
export const SANDBOX = "allow-scripts allow-same-origin allow-modals"

/** No camera or microphone, whatever the game's voice chat asks for. */
export const ALLOW = "camera 'none'; microphone 'none'; geolocation 'none'"

export function assertElsewhere(gameUrl: string, siteOrigin: string) {
  const url = new URL(gameUrl)
  if (url.protocol !== "https:") throw new Error(`The game must be on https: ${gameUrl}`)
  if (url.origin === siteOrigin) throw new Error("A framed game may never share this site's address")
}

/** Longest wait for the game's page. A page can't see that a frame failed, only that it never arrived. */
export const PATIENCE_MS = 20_000

/** Every word comes from the caller, so it can come from src/content. */
export function framedSite({ id, url, title }: { id: string; url: string; title: string }): ArcadeModule {
  return {
    contract: CONTRACT,
    meta: { id, title, controls: "" }, // The game explains itself.
    /** Fills `el`, which needs a definite height. Nothing is fetched before this runs. */
    mount(el) {
      const doc = el.ownerDocument
      assertElsewhere(url, doc.location.origin)

      const frame = doc.createElement("iframe")
      frame.title = title
      frame.setAttribute("sandbox", SANDBOX)
      frame.setAttribute("allow", ALLOW)
      frame.style.cssText = "display:block;width:100%;height:100%;border:0;background:#05060c"
      let timer: ReturnType<typeof setTimeout>
      const ready = new Promise<void>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${url} didn't answer`)), PATIENCE_MS)
        frame.addEventListener(
          "load",
          () => {
            clearTimeout(timer)
            // Keys reach the game only while its frame has focus.
            frame.focus()
            resolve()
          },
          { once: true }
        )
      })
      frame.src = url
      el.append(frame)

      return {
        // The game pauses itself when the tab is hidden or its frame loses focus.
        setPaused() {},
        setSound() {},
        ready,
        destroy() {
          clearTimeout(timer)
          frame.remove()
        },
      }
    },
  }
}
