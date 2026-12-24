"use client"

import { useEffect, useState } from "react"
import { ArrowRight, Download, Mail } from "lucide-react"

import { site } from "@/content/site"
import { ARRIVAL_SLOW_MS, arrivalLines, STAGE_PROGRESS, type ArrivalStage } from "@/lib/arrival"
import { socialLinks } from "@/lib/links"
import { storeMode } from "@/lib/mode"
import { SocialIcon } from "@/components/site/social-icon"

/** Seconds each funny line stays up. */
const LINE_SECONDS = 2.6
/** How long the screen takes to fade once the world is ready. */
const FADE_MS = 500

const LINES = arrivalLines(site.name.split(" ")[0])
const github = socialLinks.find((l) => l.key === "github")

/**
 * Spec 11: the screen you see while the world loads. It is server-rendered
 * and animated with CSS only, so it shows before any JavaScript arrives. The
 * way out (the website, the resume, GitHub, email) works from the first
 * second; after ARRIVAL_SLOW_MS the website button speaks up.
 */
export function Arrival({ stage }: { stage: ArrivalStage }) {
  const ready = stage === "ready"
  const [slow, setSlow] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    if (ready) {
      const t = setTimeout(() => setGone(true), FADE_MS)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setSlow(true), ARRIVAL_SLOW_MS)
    return () => clearTimeout(t)
  }, [ready])

  if (gone) return null

  const pill =
    "pointer-events-auto flex h-12 items-center gap-2 rounded-full bg-white/90 px-4 text-sm font-semibold shadow-[0_8px_24px_-12px_rgb(20_40_80/0.5)] ring-1 ring-black/5 backdrop-blur-xl active:scale-95"

  return (
    <div
      data-testid="arrival"
      role="status"
      aria-live="polite"
      aria-busy={!ready}
      className={`world-sky absolute inset-0 z-[60] flex flex-col items-center justify-center gap-8 px-5 pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ${ready ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="flex flex-col items-center gap-5">
        <Explorer />
        <p className="text-center text-sm font-semibold tracking-wide text-[oklch(0.32_0.05_250)] uppercase">
          {site.name} · {site.role}
        </p>
        {/* All lines are in the HTML; CSS takes turns showing them. Screen readers get the first. */}
        <div className="relative h-14 w-[min(22rem,100%)] text-center text-lg leading-snug font-semibold text-balance text-[oklch(0.22_0.04_255)]">
          {LINES.map((line, i) => (
            <p
              key={line}
              aria-hidden={i > 0}
              className="arrival-line absolute inset-0 flex items-center justify-center"
              style={{ "--cycle": `${LINES.length * LINE_SECONDS}s`, "--delay": `${i * LINE_SECONDS}s` } as React.CSSProperties}
            >
              {line}
            </p>
          ))}
        </div>
        <div
          className="h-2 w-[min(16rem,80%)] overflow-hidden rounded-full bg-white/50"
          role="progressbar"
          aria-label="Loading the world"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(STAGE_PROGRESS[stage] * 100)}
        >
          <div
            data-stage={stage}
            className="arrival-bar h-full rounded-full bg-[oklch(0.62_0.17_250)]"
            style={{ transform: `scaleX(${STAGE_PROGRESS[stage]})` }}
          />
        </div>
      </div>

      <nav aria-label="Skip the world" className="flex w-full max-w-md flex-col items-center gap-3">
        {/*
          A plain link, on purpose. The browser follows it at once, however busy the page is setting up 3D, where a
          link through the router waits its turn. Nothing of the world is worth keeping alive yet.
        */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          onClick={() => storeMode("lame")}
          className={`pointer-events-auto flex items-center justify-center gap-2 rounded-full bg-[oklch(0.25_0.04_250)] font-semibold text-white shadow-[0_10px_28px_-10px_rgb(20_40_80/0.6)] transition-all duration-500 active:scale-95 ${slow ? "h-14 w-full px-6 text-base" : "h-12 px-5 text-sm"}`}
        >
          {slow ? "Taking a while? The website loads instantly" : "Take me to the website"}
          <ArrowRight className="size-4 shrink-0" />
        </a>
        <div className="flex flex-wrap justify-center gap-2">
          {site.resume && (
            <a href={site.resume} download className={pill}>
              <Download className="size-4" />
              Resume (PDF)
            </a>
          )}
          {github && (
            <a href={github.href} target="_blank" rel="noopener noreferrer" className={pill}>
              <SocialIcon name="github" className="size-4" />
              GitHub
            </a>
          )}
          {site.email && (
            <a href={`mailto:${site.email}`} className={pill}>
              <Mail className="size-4" />
              Email
            </a>
          )}
        </div>
      </nav>
    </div>
  )
}

/** The explorer, in a few CSS shapes, bobbing on a cloud while it waits. */
function Explorer() {
  return (
    <div aria-hidden className="relative h-28 w-32">
      <div className="arrival-bob absolute inset-x-0 top-0 mx-auto flex w-16 flex-col items-center">
        <div className="grid size-14 place-items-center rounded-full bg-white shadow-[inset_-4px_-6px_0_rgb(20_40_80/0.08)]">
          <div className="h-6 w-10 rounded-full bg-[oklch(0.25_0.05_260)] shadow-[inset_3px_3px_0_rgb(255_255_255/0.25)]" />
        </div>
        <div className="-mt-1 h-9 w-11 rounded-[45%] bg-white shadow-[inset_-4px_-5px_0_rgb(20_40_80/0.08)]" />
      </div>
      <div className="absolute inset-x-0 bottom-0 mx-auto h-9 w-32 rounded-full bg-white/95 shadow-[0_10px_24px_-14px_rgb(20_40_80/0.6)]" />
      <div className="absolute bottom-4 left-3 size-12 rounded-full bg-white/95" />
      <div className="absolute right-4 bottom-5 size-10 rounded-full bg-white/95" />
    </div>
  )
}
