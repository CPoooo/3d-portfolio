"use client"

import { useEffect } from "react"

import type { FolkId } from "@/content/folk"
import { nearest, onVoice, talkTo } from "@/components/world/folk/talk-store"

/**
 * E or Enter talks to whoever is close enough, as a press on their name does (spec 41, stage 5). A place
 * beside you has those keys first, and so has anything being read: that is `hidden`. Also where the voices come from.
 */
export function TalkKeys({ hidden, onSpeak }: { hidden: boolean; onSpeak: (who: FolkId) => void }) {
  useEffect(() => {
    onVoice(onSpeak)
    return () => onVoice(() => {})
  }, [onSpeak])
  useEffect(() => {
    if (hidden) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target !== document.body || !nearest() || (e.key !== "Enter" && e.key.toLowerCase() !== "e")) return
      e.preventDefault()
      talkTo(nearest())
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [hidden])

  return null
}
