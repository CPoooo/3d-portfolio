"use client"

import { useEffect, useSyncExternalStore } from "react"
import { MessageCircle } from "lucide-react"

import { FOLK, talkTo as words } from "@/content/folk"
import { nearest, onVoice, talkStore, talkTo } from "@/components/world/folk/talk-store"
import type { FolkId } from "@/content/folk"

/**
 * "Talk to Pim", for whoever is close enough, and the same by E or Enter (spec 41, stage 5). It has the
 * place of a place's Open button, so it steps aside (`hidden`) when there is one, or something is being read.
 */
export function TalkButton({ hidden, className = "", onSpeak }: { hidden: boolean; className?: string; onSpeak: (who: FolkId) => void }) {
  const { near, who } = useSyncExternalStore(talkStore.subscribe, talkStore.get, talkStore.get)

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

  if (hidden || who || !near) return null
  return (
    <button
      type="button"
      onClick={() => talkTo(near)}
      className={`pointer-events-auto mx-3 flex min-h-14 max-w-[calc(100%-1.5rem)] animate-in items-center gap-3 rounded-full bg-white py-2 pr-6 pl-2 text-left text-base font-semibold shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 duration-200 zoom-in-95 fade-in-0 active:scale-95 ${className}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ background: FOLK[near].color }}>
        <MessageCircle className="size-5" />
      </span>
      <span>{words(near)}</span>
      <kbd className="ml-1 hidden rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] font-medium text-black/50 sm:inline">E</kbd>
    </button>
  )
}
