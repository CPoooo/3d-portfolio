import { createRoot } from "react-dom/client"

import type { ArcadeModule } from "../contract"
import { Panel } from "./panel"
import { STYLES } from "./styles"

/** The panel as something the arcade's frame can hold: its own shadow root, so no styles leak either way. */
export const todoApi: ArcadeModule = {
  contract: 1,
  meta: {
    id: "typesafe-todo-api",
    title: "Typesafe Todo API",
    controls: "Pick a request, or write your own and send it",
  },
  mount(el, host) {
    const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" })
    const style = document.createElement("style")
    style.textContent = STYLES
    const box = document.createElement("div")
    box.className = "panel"
    box.toggleAttribute("data-still", host.reducedMotion)
    shadow.replaceChildren(style, box)

    const root = createRoot(box)
    root.render(<Panel />)

    return {
      setPaused: (paused) => box.toggleAttribute("data-paused", paused),
      // It makes no sound.
      setSound: () => {},
      destroy() {
        style.remove()
        box.remove()
        // React refuses to unmount one tree while it is rendering another, and the frame may be.
        queueMicrotask(() => root.unmount())
      },
    }
  },
}
