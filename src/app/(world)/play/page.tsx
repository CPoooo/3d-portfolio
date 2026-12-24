import type { Metadata } from "next"

import { PlayPage } from "@/components/play/play-page"
import { stillSkyCss } from "@/components/world/sky/still-sky"

export const metadata: Metadata = {
  title: "The world",
  description: "Cameron Pool's work as places in a small 3D world. Walk to a place to open it, or switch to website mode.",
}

export default function Play() {
  return (
    <>
      <style>{stillSkyCss()}</style>
      <PlayPage />
    </>
  )
}
