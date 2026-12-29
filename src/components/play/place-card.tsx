"use client"

import Link from "next/link"
import { ArrowRight, ArrowUpRight, Download, XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { Cabinets, PlayButton } from "@/arcade/cabinets"
import { gameSigns } from "@/arcade/game-sign"
import { cabinetOf } from "@/arcade/registry"
import { placeKindLabel, type Place } from "@/lib/world"
import { cn } from "@/lib/utils"

/**
 * One place's content. A bottom sheet on phones, a centered card on larger screens.
 * Everything shown comes from the place, which comes from src/content.
 */
export function PlaceCard({ place, onClose, aside = false }: { place: Place | null; onClose: () => void; /** Out of sight, because the piano it opened floats over the island. */ aside?: boolean }) {
  return (
    <DialogPrimitive.Root open={!!place} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className={cn("fixed inset-0 z-[80] bg-[oklch(0.3_0.06_250/0.35)] backdrop-blur-[3px] duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0", aside && "invisible")} />
        <DialogPrimitive.Popup
          data-testid="place-card"
          className={cn(
            "world-light fixed z-[90] flex flex-col overflow-hidden bg-card text-card-foreground shadow-[0_30px_80px_-20px_rgb(20_40_80/0.5)] ring-1 ring-foreground/10 outline-none",
            // Phone: bottom sheet that respects the home indicator.
            "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[1.75rem] pb-[env(safe-area-inset-bottom)]",
            "paper-card",
            aside && "invisible",
            // Larger screens: a centered card.
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[min(36rem,calc(100%-3rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[1.75rem] sm:pb-0"
          )}
          style={place ? ({ "--p": place.accent } as React.CSSProperties) : undefined}
        >
          {place && <CardBody place={place} />}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

const BUTTON = "inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors"
const MAIN = "bg-primary text-primary-foreground hover:bg-primary/85"
const PLAIN = "border border-border bg-background/40 hover:bg-muted"

function CardBody({ place }: { place: Place }) {
  const project = place.kind === "project" ? place.id.replace(/^project-/, "") : null
  const playable = !!project && !!cabinetOf(project)
  return (
    <>
      <div className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--p)_22%,transparent),transparent)]" />
      <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-foreground/15 sm:hidden" aria-hidden />

      <header className="relative flex items-start justify-between gap-4 px-6 pt-5 sm:px-8 sm:pt-7">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
            <span className="size-2 rounded-full bg-[var(--p)]" aria-hidden />
            {placeKindLabel(place)}
          </p>
          <DialogPrimitive.Title className="mt-3 text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
            {place.title}
          </DialogPrimitive.Title>
          {place.eyebrow && (
            <DialogPrimitive.Description className="mt-1.5 text-base leading-snug text-pretty text-muted-foreground">
              {place.eyebrow}
            </DialogPrimitive.Description>
          )}
        </div>
        <DialogPrimitive.Close
          className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <XIcon className="size-5" />
        </DialogPrimitive.Close>
      </header>

      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-6 sm:px-8 sm:pb-8">
        {place.summary && <p className="text-[15px] leading-relaxed text-pretty text-foreground/90">{place.summary}</p>}

        {place.facts.length > 0 && (
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border">
            {place.facts.map((f) => (
              <div key={`${f.label}-${f.value}`} className={cn("bg-card p-3.5", f.value.length > 28 && "col-span-2")}>
                <dt className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">{f.label}</dt>
                <dd className="mt-1 text-sm leading-snug">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {place.sections.map((sec) => (
          <section key={sec.title + sec.eyebrow} className="mt-6 first:mt-0">
            <h3 className="text-lg font-semibold tracking-[-0.02em]">{sec.title}</h3>
            <p className="mt-0.5 font-mono text-[11px] tracking-[0.08em] text-muted-foreground">{sec.eyebrow}</p>
            {sec.summary && <p className="mt-3 text-[15px] leading-relaxed text-pretty text-foreground/90">{sec.summary}</p>}
            {sec.bullets.length > 0 && (
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed">
                {sec.bullets.map((b) => (
                  <li key={b} className="flex gap-3">
                    <span className="mt-2.5 h-px w-3 shrink-0 bg-[var(--p)]" aria-hidden />
                    <span className="text-foreground/85">{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {/* The about note is a few short paragraphs, not a list of points. */}
        {place.kind === "about" &&
          place.bullets.map((b) => (
            <p key={b} className="mt-4 text-[15px] leading-relaxed text-pretty text-foreground/90">
              {b}
            </p>
          ))}

        {place.kind !== "about" && place.bullets.length > 0 && (
          <ul className="mt-6 space-y-3 text-sm leading-relaxed">
            {place.bullets.map((b) => (
              <li key={b} className="flex gap-3">
                <span className="mt-2.5 h-px w-3 shrink-0 bg-[var(--p)]" aria-hidden />
                <span className="text-foreground/85">{b}</span>
              </li>
            ))}
          </ul>
        )}

        {place.kind === "arcade" && <Cabinets signs={gameSigns} island />}
        {place.kind === "piano" && (
          <div className="mt-6">
            <PlayButton game={place.id} island className={cn(BUTTON, MAIN)} />
          </div>
        )}

        {place.links.length > 0 && (
          <div className="mt-7 flex flex-wrap gap-2">
            {project && <PlayButton project={project} island className={cn(BUTTON, MAIN)} />}
            {place.links.map((l, i) => {
              const cls = cn(BUTTON, i === 0 && !playable ? MAIN : PLAIN)
              if (l.external)
                return (
                  <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={cls}>
                    {l.label}
                    <ArrowUpRight className="size-4 opacity-70" />
                  </a>
                )
              if (l.download || l.href.startsWith("mailto:"))
                return (
                  <a key={l.href} href={l.href} download={l.download || undefined} className={cls}>
                    {l.download && <Download className="size-4" />}
                    {l.label}
                  </a>
                )
              return (
                <Link key={l.href} href={l.href} prefetch={false} className={cls}>
                  {l.label}
                  <ArrowRight className="size-4" />
                </Link>
              )
            })}
          </div>
        )}

        <Link
          href={place.lameHref}
          prefetch={false}
          className="mt-8 inline-flex min-h-11 items-center gap-2 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Same thing on the website
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </>
  )
}
