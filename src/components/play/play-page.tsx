"use client"

import { useState } from "react"
import Link from "next/link"

import { buildLineup, type AtBat } from "@/lib/lineup"
import { site } from "@/content/site"
import { AtBatCard } from "./at-bat-card"
import { LineupCard } from "./lineup-card"
import { ModeLink } from "./mode-link"

const lineup = buildLineup()

export function PlayPage() {
  const [open, setOpen] = useState<AtBat | null>(null)

  return (
    <div className="ballpark relative min-h-dvh overflow-hidden">
      <Field />

      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8 sm:pt-5">
        <Link
          href="/"
          aria-label={`${site.name}, regular site`}
          className="grid size-11 place-items-center rounded-2xl bg-foreground/10 font-mono text-xs font-semibold backdrop-blur-xl transition-colors hover:bg-foreground/15"
        >
          {site.initials}
        </Link>
        <ModeToggle />
      </header>

      <main
        id="main"
        className="relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-end gap-8 px-4 pt-28 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-12 lg:max-w-5xl lg:flex-row lg:items-end lg:justify-between lg:gap-16"
      >
        <div className="animate-rise lg:mb-6 lg:max-w-md">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[oklch(0.86_0.08_150)] uppercase">Tonight</p>
          <h1 className="mt-3 text-[clamp(2.4rem,9vw,4.25rem)] leading-[0.95] font-semibold tracking-[-0.045em] text-balance">
            {site.name} is <em className="font-serif font-normal tracking-normal text-primary">on the mound.</em>
          </h1>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-pretty text-foreground/75">
            Every part of my work comes at you as a pitch. Pick a spot in the order and it&apos;s yours.
          </p>
          <p className="mt-3 max-w-sm font-mono text-[11px] leading-relaxed text-foreground/50">
            The 3D field is being built in the open. The lineup works today.
          </p>
        </div>

        <div className="animate-rise w-full lg:max-w-md" style={{ animationDelay: "120ms" }}>
          <LineupCard lineup={lineup} onPick={setOpen} />
        </div>
      </main>

      <AtBatCard atBat={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function ModeToggle() {
  return (
    <div
      role="group"
      aria-label="Site mode"
      className="flex h-11 items-center rounded-full bg-foreground/10 p-1 font-mono text-[11px] font-medium tracking-[0.12em] uppercase backdrop-blur-xl"
    >
      <span aria-current="page" className="grid h-9 place-items-center rounded-full bg-primary px-4 text-primary-foreground">
        Play
      </span>
      <ModeLink
        mode="lame"
        href="/"
        className="grid h-9 place-items-center rounded-full px-4 text-foreground/70 transition-colors hover:text-foreground"
      >
        Lame mode
      </ModeLink>
    </div>
  )
}

/**
 * The night ballpark from behind home plate, drawn as one SVG so it costs
 * nothing, scales to any screen and never fails to load.
 */
function Field() {
  // Mow stripes: bands that get thinner toward the wall, like real perspective.
  const stripes = Array.from({ length: 9 }, (_, i) => {
    const y0 = 262 + 340 * Math.pow(i / 9, 1.6)
    const y1 = 262 + 340 * Math.pow((i + 1) / 9, 1.6)
    return { y: y0, h: y1 - y0, dark: i % 2 === 1 }
  })

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,oklch(0.15_0.035_265)_0%,oklch(0.19_0.045_255)_55%,oklch(0.22_0.05_240)_100%)]" />
      <div className="night-stars absolute inset-x-0 top-0 h-1/2 opacity-70" />
      {/* Light towers wash the sky */}
      <div className="absolute -top-40 left-[-10%] size-[34rem] rounded-full bg-[radial-gradient(closest-side,oklch(0.96_0.04_90/0.28),transparent)] blur-2xl" />
      <div className="absolute -top-40 right-[-10%] size-[34rem] rounded-full bg-[radial-gradient(closest-side,oklch(0.96_0.04_90/0.24),transparent)] blur-2xl" />

      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[62%] w-full sm:h-[70%]"
      >
        <defs>
          <clipPath id="fair">
            <path d="M500 700 L-420 262 Q500 205 1420 262 Z" />
          </clipPath>
          <radialGradient id="lights" cx="50%" cy="10%" r="90%">
            <stop offset="0%" stopColor="oklch(0.98 0.03 95)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="oklch(0.98 0.03 95)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Stands and the outfield wall */}
        <path d="M-420 262 Q500 160 1420 262 L1420 230 Q500 120 -420 230 Z" fill="oklch(0.17 0.03 260)" />
        <path d="M-420 262 Q500 205 1420 262" fill="none" stroke="oklch(0.86 0.15 95)" strokeWidth="2" opacity="0.7" />

        {/* Grass with mow stripes */}
        <g clipPath="url(#fair)">
          <rect x="-500" y="200" width="2000" height="500" fill="oklch(0.43 0.1 148)" />
          {stripes.map((s) =>
            s.dark ? <rect key={s.y} x="-500" y={s.y} width="2000" height={s.h} fill="oklch(0.39 0.095 150)" /> : null
          )}
          {/* Infield dirt arc and the diamond of grass inside it */}
          <path d="M500 690 L60 440 Q500 300 940 440 Z" fill="oklch(0.56 0.085 52)" />
          <path d="M500 640 L770 488 L500 418 L230 488 Z" fill="oklch(0.45 0.1 148)" />
          {/* Mound */}
          <ellipse cx="500" cy="478" rx="52" ry="13" fill="oklch(0.6 0.09 52)" />
          <rect x="489" y="474" width="22" height="3" rx="1" fill="oklch(0.97 0.01 90)" />
          {/* Bases */}
          {[
            [770, 488],
            [500, 418],
            [230, 488],
          ].map(([x, y]) => (
            <path key={x} d={`M${x} ${y - 5} l12 5 l-12 5 l-12 -5 Z`} fill="oklch(0.97 0.01 90)" />
          ))}
          {/* Foul lines */}
          <path d="M500 700 L-420 262 M500 700 L1420 262" stroke="oklch(0.97 0.01 90)" strokeWidth="3" opacity="0.85" />
          <rect x="-500" y="200" width="2000" height="500" fill="url(#lights)" />
        </g>
      </svg>

      {/* Haze keeps the text readable */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,oklch(0.14_0.03_265/0.2)_0%,transparent_40%,oklch(0.14_0.03_265/0.55)_100%)] lg:bg-[radial-gradient(60%_55%_at_25%_80%,oklch(0.14_0.03_265/0.6),transparent_70%)]" />
    </div>
  )
}
