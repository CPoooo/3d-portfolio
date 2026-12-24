import { ArrowRight, ArrowUpRight, Download, Gamepad2 } from "lucide-react"
import Link from "next/link"

import { Cabinets, PlayButton } from "@/arcade/cabinets"
import { gameSigns } from "@/arcade/game-sign"
import { ModeLink } from "@/components/play/mode-link"
import { arcade } from "@/content/arcade"
import { projects } from "@/content/projects"
import { site } from "@/content/site"
import type { Project } from "@/content/types"
import { socialLinks } from "@/lib/links"
import { paperButton } from "./button"
import { EmailButton } from "./email-button"
import { PaperIsland } from "./paper/paper-island"
import { StandingPiece } from "./paper/standing-piece"
import { ResumeCard } from "./resume"
import { Card, Section, sheet } from "./section"
import { SocialIcon } from "./social-icon"
import { Status } from "./status"

/**
 * Website mode (specs 16 and 31): the paper island with who this is, then the resume, then project
 * after project, then how to get in touch. Every word comes from src/content. Drawn on the server,
 * so it is complete without script.
 */

function ResumeButton() {
  if (!site.resume) return null
  return (
    <a href={site.resume} download className={paperButton("main")}>
      <Download />
      Resume (PDF)
    </a>
  )
}

export function Intro() {
  return (
    <section id="about" className="paper-hero relative isolate overflow-hidden">
      <div className="pointer-events-none relative mx-auto max-w-6xl px-5 pt-[4.75rem] md:px-8 md:pt-28">
        <div className="pointer-events-auto w-fit max-w-lg">
          <h1 className="font-heading text-[clamp(2.6rem,6.4vw,5rem)] leading-[0.95] tracking-[-0.03em]">{site.name}</h1>
          <p className="mt-2 md:mt-3 md:text-lg">
            <span className="font-bold">{site.role}</span>
            {site.availability.open && <span> · {site.availability.label}</span>}
          </p>
          <p className="mt-3 leading-relaxed text-pretty md:mt-5 md:text-xl">
            {site.headline} <span>{site.subline}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 md:mt-7">
            <ResumeButton />
            <ModeLink mode="play" href="/play" className={paperButton()}>
              <Gamepad2 />
              Play the world
            </ModeLink>
          </div>
        </div>
      </div>
      {/* Last, so a keyboard and a screen reader meet the words first. It lies behind them. */}
      <PaperIsland />
    </section>
  )
}

export function AboutMe() {
  if (!site.about.length) return null
  return (
    <Section id="about-me" title="About me">
      <Card className="space-y-4 text-lg leading-relaxed">
        {site.about.map((p) => (
          <p key={p} className="max-w-[62ch] text-pretty">
            {p}
          </p>
        ))}
      </Card>
    </Section>
  )
}

export function Resume() {
  return (
    <Section id="experience" title="Resume" action={<ResumeButton />}>
      <ResumeCard />
    </Section>
  )
}

export function ProjectList() {
  return (
    <Section id="projects" title="Projects">
      <ol className="space-y-5 md:space-y-7">
        {projects.map((p) => (
          <li key={p.slug} id={`project-${p.slug}`} className="scroll-mt-24">
            <ProjectCard project={p} />
          </li>
        ))}
      </ol>
    </Section>
  )
}

function ProjectCard({ project: p }: { project: Project }) {
  return (
    <article className={`${sheet} relative px-5 py-6 md:px-8 md:py-8`}>
      <StandingPiece id={`project-${p.slug}`} className="float-right -mt-10 ml-4 w-20 md:-mt-16 md:ml-8 md:w-36" />
      <h3 className="font-heading text-2xl tracking-[-0.01em] md:text-3xl">{p.title}</h3>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[15px] text-muted-foreground">
        <span>{p.year}</span>
        <Status status={p.status} />
      </p>
      <p className="mt-3 text-lg leading-snug font-semibold text-pretty">{p.tagline}</p>
      <p className="mt-2 max-w-[62ch] leading-relaxed text-pretty">{p.summary}</p>
      <p className="mt-3 text-[15px] text-muted-foreground">{p.stack.join(", ")}</p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <PlayButton project={p.slug} className={paperButton("main")} />
        {p.links.live && (
          <a href={p.links.live} target="_blank" rel="noopener noreferrer" className={paperButton("main")}>
            Live <ArrowUpRight />
          </a>
        )}
        {p.links.repo && (
          <a href={p.links.repo} target="_blank" rel="noopener noreferrer" className={paperButton()}>
            Code <ArrowUpRight />
          </a>
        )}
        <Link href={`/projects/${p.slug}`} className={paperButton()}>
          Write-up <ArrowRight />
        </Link>
      </div>
    </article>
  )
}

/** The same games as in the arcade on the island, opened from here. */
export function Arcade() {
  return (
    <Section id="arcade" title={arcade.place.title}>
      <Card>
        <p className="mb-5 text-lg">{arcade.place.line}</p>
        <Cabinets signs={gameSigns} />
      </Card>
    </Section>
  )
}

export function Contact() {
  return (
    <Section id="contact" title="Contact">
      <Card>
        <p className="text-lg">{site.remote}.</p>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {site.email && <EmailButton email={site.email} />}
          <ResumeButton />
          {socialLinks.map((l) => (
            <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" className={paperButton()}>
              <SocialIcon name={l.key} className="size-4" />
              {l.label}
            </a>
          ))}
        </div>
      </Card>
    </Section>
  )
}
