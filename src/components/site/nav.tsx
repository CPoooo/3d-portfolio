"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Command, Download, Gamepad2, Mail, Menu } from "lucide-react"

import { Kbd } from "@/components/ui/kbd"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { site } from "@/content/site"
import { sections, socialLinks } from "@/lib/links"
import { cn } from "@/lib/utils"
import { ModeLink } from "@/components/play/mode-link"
import { MusicButton } from "@/components/play/sound-button"
import { paperButton } from "./button"
import { openCommandMenu } from "./command-key"
import { headingFont } from "./heading-font"
import { SocialIcon } from "./social-icon"

function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) return
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => !!el)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: "-45% 0px -50% 0px" }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [enabled])
  return enabled ? active : null
}

/** A button with no card under it. */
const quiet = "inline-flex h-11 min-w-11 items-center justify-center rounded-lg font-medium hover:bg-foreground/[0.07]"

/** Play is the way into the world, so it is the one sunny yellow card in the bar. */
const playCard = "gap-2 bg-[#ffd873] px-3 text-[#1b2a44] shadow-[1px_2px_0_rgb(31_51_80/0.22)] hover:bg-[#ffe39b]"

export function Nav() {
  const pathname = usePathname()
  const home = pathname === "/"
  const active = useActiveSection(home)
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const href = (id: string) => (home ? `#${id}` : `/#${id}`)

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-2 pt-2 md:px-4 md:pt-3">
      <nav
        aria-label="Main"
        className={cn(
          "flex h-14 w-full max-w-6xl items-center justify-between rounded-lg pr-1.5 pl-3 transition-[background-color,box-shadow] duration-300 md:px-4",
          scrolled && "bg-card shadow-[2px_3px_0_rgb(31_51_80/0.16)]"
        )}
      >
        <Link href="/" className="flex h-11 items-center gap-2.5">
          <span aria-hidden className="grid size-8 place-items-center rounded-md bg-foreground font-heading text-xs text-background">{site.initials}</span>
          <span className={cn("sr-only font-semibold transition-opacity sm:not-sr-only", home && !scrolled && "opacity-0")}>{site.name}</span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={href(s.id)}
                aria-current={active === s.id ? "location" : undefined}
                className="flex h-11 items-center rounded-lg px-3 font-medium decoration-primary decoration-[3px] underline-offset-[6px] hover:underline aria-[current]:underline"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-0.5 md:gap-1">
          <button type="button" onClick={openCommandMenu} className={cn(quiet, "hidden gap-2 px-3 lg:inline-flex")}>
            Search
            <Kbd aria-hidden className="gap-0.5 text-xs">
              <Command className="size-3" />K
            </Kbd>
          </button>
          {socialLinks.map((l) => (
            <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className={cn(quiet, "hidden sm:inline-flex")}>
              <SocialIcon name={l.key} className="size-5" />
            </a>
          ))}
          {site.email && (
            <a href={`mailto:${site.email}`} aria-label={`Email ${site.email}`} className={quiet}>
              <Mail className="size-5" />
            </a>
          )}
          <MusicButton className={quiet} />
          <ModeLink mode="play" href="/play" aria-label="Play: explore the work as a small 3D world" className={cn(quiet, playCard)}>
            <Gamepad2 className="size-5" />
            Play
          </ModeLink>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger render={<button type="button" className={cn(quiet, "lg:hidden")} aria-label="Open menu" />}>
              <Menu className="size-6" />
            </SheetTrigger>
            <SheetContent side="right" className={cn(headingFont.variable, "w-full max-w-xs p-6")}>
              <SheetTitle className="font-heading text-2xl">Menu</SheetTitle>
              <ul className="mt-2 flex flex-col">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={href(s.id)} onClick={() => setMenuOpen(false)} className="flex min-h-14 items-center border-b border-border text-xl font-semibold">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3">
                {site.resume && (
                  <a href={site.resume} download className={paperButton("main")}>
                    <Download />
                    Resume (PDF)
                  </a>
                )}
                {site.email && (
                  <a href={`mailto:${site.email}`} className={paperButton()}>
                    <Mail />
                    {site.email}
                  </a>
                )}
                {socialLinks.map((l) => (
                  <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" className={paperButton()}>
                    <SocialIcon name={l.key} className="size-4" />
                    {l.label}
                  </a>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  )
}
