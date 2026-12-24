import Link from "next/link"

import { paperButton } from "@/components/site/button"
import { headingFont } from "@/components/site/heading-font"
import { StandingPiece } from "@/components/site/paper/standing-piece"

export default function NotFound() {
  return (
    <main id="main" className={`${headingFont.variable} mx-auto flex min-h-svh max-w-md flex-col items-center justify-center px-5 py-16 text-center`}>
      <StandingPiece id="contact" className="w-28" />
      <h1 className="mt-8 font-heading text-4xl tracking-[-0.02em] md:text-5xl">Nothing here.</h1>
      <p className="mt-3 text-lg">The page you&apos;re after doesn&apos;t exist or has moved.</p>
      <Link href="/" className={paperButton("main", "mt-7")}>
        Back home
      </Link>
    </main>
  )
}
