"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { Volume2, VolumeX } from "lucide-react"

import { soundSwitch } from "@/components/world/sound-switch"

/** The speaker in the world. Silent until it is pressed, and it remembers (spec 09). */
export function SoundButton({ className }: { className: string }) {
  const on = useSyncExternalStore(soundSwitch.subscribe, soundSwitch.chosen, () => false)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    soundSwitch.visit("world")
    if (!soundSwitch.chosen() || soundSwitch.running()) return
    // They had it on last time. A browser only allows sound after a tap, so their first one starts it.
    const first = (e: Event) => {
      done()
      // Unless that tap is on the speaker itself, which means off.
      if (!button.current?.contains(e.target as Node)) soundSwitch.set(true)
    }
    const done = () => {
      window.removeEventListener("pointerup", first)
      window.removeEventListener("keydown", first)
    }
    window.addEventListener("pointerup", first)
    window.addEventListener("keydown", first)
    return done
  }, [])

  const Icon = on ? Volume2 : VolumeX
  return (
    <button ref={button} type="button" aria-label={on ? "Turn sound off" : "Turn sound on"} data-testid="sound" onClick={() => soundSwitch.set(!on)} className={className}>
      <Icon className="size-5" />
    </button>
  )
}

/** The same speaker on the website. It is there only while the island's music has come along. */
export function MusicButton({ className }: { className: string }) {
  const on = useSyncExternalStore(soundSwitch.subscribe, soundSwitch.running, () => false)
  useEffect(() => soundSwitch.visit("website"), [])
  if (!on) return null
  return (
    <button type="button" aria-label="Turn sound off" data-testid="sound" onClick={() => soundSwitch.set(false)} className={className}>
      <Volume2 className="size-5" />
    </button>
  )
}
