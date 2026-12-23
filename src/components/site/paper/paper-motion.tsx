"use client"

import { useEffect, useRef } from "react"

/** The furthest the stage leans toward the mouse, in degrees. */
const LEAN = 5
/** How long a piece takes to turn once. Matches `paper-turn` in paper.css. */
const TURN_MS = 520

/** The only script the paper island needs: lean with a mouse, and turn a piece before following its link. */
export function PaperMotion() {
  const mark = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const scene = mark.current?.parentElement
    if (!scene || matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const lean = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      const box = scene.getBoundingClientRect()
      scene.style.setProperty("--lean-y", `${((e.clientX - box.left) / box.width - 0.5) * 2 * LEAN}deg`)
      scene.style.setProperty("--lean-x", `${(0.5 - (e.clientY - box.top) / box.height) * LEAN}deg`)
    }
    const rest = () => {
      scene.style.removeProperty("--lean-y")
      scene.style.removeProperty("--lean-x")
    }
    const canHover = matchMedia("(hover: hover)").matches
    let turned = false
    const turn = (e: MouseEvent) => {
      const piece = (e.target as Element).closest<HTMLAnchorElement>("a[data-piece]")
      // A mouse has already turned the piece by pointing at it. A keyboard press has no `detail`.
      if (turned || !piece || (canHover && e.detail) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
      e.preventDefault()
      if (piece.dataset.turning) return
      piece.dataset.turning = "true"
      setTimeout(() => {
        delete piece.dataset.turning
        // The link's own click, so the browser scrolls, moves focus and keeps history, also the second time.
        turned = true
        piece.click()
        turned = false
      }, TURN_MS)
    }
    scene.addEventListener("pointermove", lean)
    scene.addEventListener("pointerleave", rest)
    scene.addEventListener("click", turn)
    return () => {
      scene.removeEventListener("pointermove", lean)
      scene.removeEventListener("pointerleave", rest)
      scene.removeEventListener("click", turn)
    }
  }, [])
  return <span ref={mark} hidden />
}
