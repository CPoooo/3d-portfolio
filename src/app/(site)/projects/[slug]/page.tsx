import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeft, ArrowRight, ArrowUpRight, Play } from "lucide-react"

import { paperButton } from "@/components/site/button"
import { Footer } from "@/components/site/footer"
import { GitHubIcon } from "@/components/site/icons"
import { StandingPiece } from "@/components/site/paper/standing-piece"
import { Card } from "@/components/site/section"
import { Status } from "@/components/site/status"
import { shareCard } from "@/lib/share"
import { getProject, projects } from "@/content/projects"
import type { Project as ProjectContent } from "@/content/types"

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const project = getProject(slug)
  if (!project) return {}
  return {
    title: project.title,
    description: `${project.tagline} ${project.summary}`,
    ...shareCard(project.title, project.tagline, `/projects/${project.slug}`),
  }
}

export default function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  // Every slug is prerendered by generateStaticParams, so the fallback only
  // shows for a moment on an unknown URL before the 404.
  return (
    <Suspense fallback={<ProjectFallback />}>
      <Project params={params} />
    </Suspense>
  )
}

const page = "mx-auto max-w-4xl px-4 pt-24 md:px-8 md:pt-28"

function ProjectFallback() {
  return (
    <div aria-busy className={page}>
      <div className="h-64 rounded-lg bg-card" />
    </div>
  )
}

async function Project({ params }: { params: PageProps<"/projects/[slug]">["params"] }) {
  const { slug } = await params
  const project = getProject(slug)
  if (!project) notFound()

  const i = projects.indexOf(project)
  const prev = projects[(i - 1 + projects.length) % projects.length]
  const next = projects[(i + 1) % projects.length]

  const sections = [
    { label: "Problem", body: project.problem },
    { label: "Approach", body: project.approach },
    { label: "Outcome", body: project.outcome },
  ].filter((s): s is { label: string; body: string } => !!s.body)

  return (
    <>
      <article className={page}>
        <Link href="/#projects" className="inline-flex min-h-11 items-center gap-2 font-medium underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden className="size-4" />
          All projects
        </Link>

        <Card className="relative mt-14 md:mt-20">
          <StandingPiece id={`project-${project.slug}`} className="float-right -mt-20 ml-4 w-24 md:-mt-28 md:ml-8 md:w-44" />
          <h1 className="font-heading text-4xl leading-[1.05] tracking-[-0.02em] text-balance md:text-6xl">{project.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-3 text-muted-foreground">
            <span>{project.category}</span>
            <span>{project.year}</span>
            <Status status={project.status} />
          </p>
          <p className="mt-4 text-xl leading-snug font-semibold text-pretty">{project.tagline}</p>
          <p className="mt-3 max-w-[62ch] text-lg leading-relaxed text-pretty">{project.summary}</p>
          <ProjectLinks project={project} />

          <dl className="mt-8 grid gap-x-8 gap-y-3 border-t border-border pt-6 md:grid-cols-[8.5rem_1fr]">
            <Fact label="Role">{project.role}</Fact>
            <Fact label="Built with">{project.stack.join(", ")}</Fact>
            {project.metrics?.map((m) => (
              <Fact key={m.label} label={m.label}>
                <span className="font-bold tabular-nums">{m.value}</span>
              </Fact>
            ))}
          </dl>
        </Card>

        <Card className="mt-6 space-y-9 md:mt-8">
          {sections.map((s) => (
            <section key={s.label}>
              <h2 className="font-heading text-2xl">{s.label}</h2>
              <p className="mt-2 max-w-[62ch] text-lg leading-relaxed text-pretty">{s.body}</p>
            </section>
          ))}
          <section>
            <h2 className="font-heading text-2xl">Highlights</h2>
            <ul className="mt-3 max-w-[62ch] list-disc space-y-3 pl-5 text-lg leading-relaxed marker:text-input">
              {project.highlights.map((h) => (
                <li key={h} className="text-pretty">
                  {h}
                </li>
              ))}
            </ul>
          </section>
          <Pictures project={project} />
        </Card>

        <nav aria-label="More projects" className="mt-6 grid gap-3 md:mt-8 md:grid-cols-2 md:gap-5">
          <PagerLink project={prev} dir="prev" />
          <PagerLink project={next} dir="next" />
        </nav>
      </article>
      <Footer />
    </>
  )
}

function ProjectLinks({ project: { links } }: { project: ProjectContent }) {
  if (!links.live && !links.repo && !links.video) return null
  return (
    <div className="mt-6 flex flex-wrap gap-2.5">
      {links.live && (
        <a href={links.live} target="_blank" rel="noopener noreferrer" className={paperButton("main")}>
          Visit live site
          <ArrowUpRight />
        </a>
      )}
      {links.repo && (
        <a href={links.repo} target="_blank" rel="noopener noreferrer" className={paperButton()}>
          <GitHubIcon className="size-4" />
          Source code
        </a>
      )}
      {links.video && (
        <a href={links.video} target="_blank" rel="noopener noreferrer" className={paperButton()}>
          <Play />
          Watch demo
        </a>
      )}
    </div>
  )
}

/** Screenshots, when a project has any. */
function Pictures({ project }: { project: ProjectContent }) {
  const pictures = [...(project.cover ? [{ src: project.cover, alt: `${project.title} screenshot`, caption: undefined }] : []), ...(project.gallery ?? [])]
  return pictures.map((img) => (
    <figure key={img.src}>
      <Image src={img.src} alt={img.alt} width={1600} height={1000} sizes="(min-width: 1024px) 800px, 100vw" className="h-auto w-full rounded-lg border border-border" />
      {img.caption && <figcaption className="mt-3 text-muted-foreground">{img.caption}</figcaption>}
    </figure>
  ))
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-muted-foreground max-md:-mb-2">{label}</dt>
      <dd className="max-w-[62ch]">{children}</dd>
    </div>
  )
}

function PagerLink({ project, dir }: { project: ProjectContent; dir: "prev" | "next" }) {
  const next = dir === "next"
  return (
    <Link href={`/projects/${project.slug}`} className="group block">
      <Card className={`flex h-full items-center gap-4 py-4 md:py-5 ${next ? "md:flex-row-reverse md:text-right" : ""}`}>
        <StandingPiece id={`project-${project.slug}`} className="w-10 shrink-0" />
        <span>
          <span className={`flex items-center gap-1.5 text-muted-foreground ${next ? "md:justify-end" : ""}`}>
            {!next && <ArrowLeft aria-hidden className="size-4" />}
            {next ? "Next project" : "Previous project"}
            {next && <ArrowRight aria-hidden className="size-4" />}
          </span>
          <span className="text-lg font-bold underline-offset-4 group-hover:underline">{project.title}</span>
        </span>
      </Card>
    </Link>
  )
}
