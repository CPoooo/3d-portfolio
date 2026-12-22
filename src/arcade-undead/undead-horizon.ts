/**
 * Undead Horizon in the arcade's frame (spec 21, part C).
 *
 * The game is a whole site of its own, so it can't be a module in our page. This wraps its live
 * address in an iframe and gives the arcade the same `mount` every other cabinet has.
 */

/** What the arcade's contract asks of a cabinet. Row 8a swaps this for the types in src/arcade/contract.ts. */
type Handle = { setPaused(paused: boolean): void; setSound(on: boolean): void; destroy(): void }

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

/** Every word comes from the caller, so it can come from src/content. */
export function undeadHorizon({ url, title, controls }: { url: string; title: string; controls: string }) {
  return {
    contract: 1 as const,
    meta: { id: "undead-horizon", title, controls },
    /** Fills `el`, which needs a definite height. Nothing is fetched before this runs. */
    mount(el: HTMLElement): Handle {
      const doc = el.ownerDocument
      assertElsewhere(url, doc.location.origin)

      const frame = doc.createElement("iframe")
      frame.title = title
      frame.setAttribute("sandbox", SANDBOX)
      frame.setAttribute("allow", ALLOW)
      frame.style.cssText = "display:block;width:100%;height:100%;border:0;background:#05060c"
      // Keys reach the game only while its frame has focus.
      frame.addEventListener("load", () => frame.focus(), { once: true })
      frame.src = url
      el.append(frame)

      return {
        // The game pauses itself when the tab is hidden or its frame loses focus.
        setPaused() {},
        // Another address can't be told to mute. The game has its own sound settings.
        setSound() {},
        destroy() {
          frame.remove()
        },
      }
    },
  }
}
