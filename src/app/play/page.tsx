import type { Metadata } from "next"

import { PlayPage } from "@/components/play/play-page"

export const metadata: Metadata = {
  title: "Night Game",
  description: "Cameron Pool's portfolio as a night game: every part of the work is a pitch in the lineup.",
}

export default function Play() {
  return <PlayPage />
}
