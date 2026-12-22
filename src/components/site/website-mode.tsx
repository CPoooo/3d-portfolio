import { ArrowRight, ArrowUpRight, Download, Gamepad2 } from "lucide-react"
import Link from "next/link"

import { ModeLink } from "@/components/play/mode-link"

import { buttonVariants } from "@/components/ui/button"
import { projects } from "@/content/projects"
import { site } from "@/content/site"
import { socialLinks } from "@/lib/links"
import { cn } from "@/lib/utils"
import { EmailButton } from "./email-button"
import { ExperienceSection } from "./experience-section"
import { Reveal } from "./reveal"
import { SectionHeading } from "./section-heading"
import { SocialIcon } from "./social-icon"
import { Chip, Status } from "./status"

/**
 * Website mode (spec 16): a paragraph, the résumé, then project after project.
 * Every word comes from src/content. Server-rendered, so crawlers get it all.
 */

const pill = "h-11 rounded-xl px-5 text-sm"
/** A secondary button that still reads as a button on the dark page. */
const quiet = "border border-foreground/15 bg-foreground/[0.05] hover:bg-foreground/[0.1]"

function ResumeButton({ className }: { className?: string }) {
  if (!site.resume) return null
  return (
    <a href={site.resume} download className={buttonVariants({ className: cn(pill, "gap-2", className) })}>
      <Download className="size-4" />
      Résumé (PDF)
    </a>
  )
}

export function Intro() {
  return (
    <section id="about" data-scene="hero" className="px-4 pt-32 pb-4 md:px-8 md:pt-40 md:pb-8">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl animate-rise">
          {site.availability.open && (
            <p className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-border bg-background/40 py-1 pr-3.5 pl-2.5 text-xs text-muted-foreground backdrop-blur">
              <span className="size-2 rounded-full bg-[oklch(0.8_0.15_160)]" />
              {site.availability.label}
            </p>
          )}
          <h1 className="text-[clamp(2.75rem,9vw,6rem)] leading-[0.92] font-semibold tracking-[-0.05em]">{site.name}</h1>
          <p className="mt-3 font-mono text-sm text-muted-foreground">{site.role}</p>
          <p className="mt-8 max-w-2xl text-xl leading-relaxed text-pretty md:text-2xl">
            {site.headline} <span className="text-muted-foreground">{site.subline}</span>
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <ResumeButton />
            <ModeLink mode="play" href="/play" className={buttonVariants({ variant: "outline", className: cn(pill, quiet, "group gap-2") })}>
              <Gamepad2 className="size-4" />
              Play the world
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </ModeLink>
            {socialLinks.map((l) => (
              <a
                key={l.key}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={l.label}
                className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "size-11 rounded-xl" })}
              >
                <SocialIcon name={l.key} className="size-5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Resume() {
  return (
    <ExperienceSection index="01" eyebrow="Résumé" title="Where I've worked">
      <ResumeButton className="self-start md:self-auto" />
    </ExperienceSection>
  )
}

export function ProjectList() {
  return (
    <section id="projects" data-scene="section" className="px-4 py-24 md:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading index="02" eyebrow="Projects" title="What I've built" />
        <ol className="border-t border-border">
          {projects.map((p) => (
            <Reveal as="li" key={p.slug}>
              <article
                data-scene="work"
                data-accent={p.accent}
                className="grid gap-4 border-b border-border py-10 md:grid-cols-[12rem_1fr] md:gap-10"
              >
                <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground tabular-nums md:flex-col md:items-start md:gap-2">
                  <span className="h-1 w-8 rounded-full" style={{ background: p.accent }} />
                  <span>{p.year}</span>
                  <Status status={p.status} />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">{p.title}</h3>
                  <p className="mt-2 text-lg text-pretty">{p.tagline}</p>
                  <p className="mt-3 max-w-2xl leading-relaxed text-pretty text-muted-foreground">{p.summary}</p>
                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {p.stack.map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {p.links.live && (
                      <a href={p.links.live} target="_blank" rel="noopener noreferrer" className={buttonVariants({ className: cn(pill, "gap-1.5") })}>
                        Live <ArrowUpRight className="size-4" />
                      </a>
                    )}
                    {p.links.repo && (
                      <a
                        href={p.links.repo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: "outline", className: cn(pill, quiet, "gap-1.5") })}
                      >
                        Code <ArrowUpRight className="size-4" />
                      </a>
                    )}
                    <Link href={`/projects/${p.slug}`} className={buttonVariants({ variant: "ghost", className: cn(pill, "group gap-1.5") })}>
                      Write-up <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Contact() {
  return (
    <section id="contact" data-scene="contact" className="px-4 py-24 md:px-8 md:py-32">
      <Reveal className="mx-auto flex max-w-6xl flex-col gap-6">
        <SectionHeading index="03" eyebrow="Contact" title="Get in touch" description={`${site.remote}.`} className="mb-0 md:mb-0" />
        <div className="flex flex-wrap items-center gap-3">
          {site.email && <EmailButton email={site.email} />}
          <ResumeButton />
          {socialLinks.map((l) => (
            <a
              key={l.key}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", className: cn(pill, quiet, "gap-2") })}
            >
              <SocialIcon name={l.key} className="size-4" />
              {l.label}
            </a>
          ))}
        </div>
      </Reveal>
    </section>
  )
}
