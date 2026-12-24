import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { Footer } from "@/components/site/footer"
import { GitHubIcon } from "@/components/site/icons"
import { StandingPiece } from "@/components/site/paper/standing-piece"
import { sheet } from "@/components/site/section"
import { Status } from "@/components/site/status"
import { shareCard } from "@/lib/share"
import { projects } from "@/content/projects"
import { site } from "@/content/site"

const description = `Full-stack apps, an API and games by ${site.name}.`

export const metadata: Metadata = {
  title: "Projects",
  description,
  ...shareCard("Projects", description, "/projects"),
}

const icon = "relative z-10 grid size-11 place-items-center rounded-lg hover:bg-foreground/[0.07]"

export default function ProjectsIndex() {
  const newestFirst = projects.toSorted((a, b) => b.year.localeCompare(a.year))
  return (
    <>
      <div className="mx-auto max-w-4xl px-4 pt-28 md:px-8 md:pt-32">
        <h1 className="font-heading text-4xl tracking-[-0.02em] md:text-6xl">Projects</h1>
        <p className="mt-2 text-lg">{projects.length} projects, newest first.</p>
        <ul className="mt-8 space-y-3">
          {newestFirst.map((p) => (
            <li key={p.slug} className={`${sheet} relative flex items-center gap-4 py-4 pr-3 pl-4 md:gap-6 md:pl-6`}>
              <StandingPiece id={`project-${p.slug}`} className="w-11 shrink-0 md:w-14" />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg leading-tight font-bold">
                  <Link href={`/projects/${p.slug}`} className="underline-offset-4 after:absolute after:inset-0 hover:underline">
                    {p.title}
                  </Link>
                </h2>
                <p className="mt-1 flex flex-wrap gap-x-3 text-[15px] text-muted-foreground">
                  <span>{p.year}</span>
                  <span>{p.category}</span>
                  <Status status={p.status} />
                </p>
              </div>
              <div className="flex shrink-0">
                {p.links.live && (
                  <a href={p.links.live} target="_blank" rel="noopener noreferrer" aria-label={`${p.title} live site`} className={icon}>
                    <ArrowUpRight className="size-5" />
                  </a>
                )}
                {p.links.repo && (
                  <a href={p.links.repo} target="_blank" rel="noopener noreferrer" aria-label={`${p.title} source code`} className={icon}>
                    <GitHubIcon className="size-5" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Footer />
    </>
  )
}
