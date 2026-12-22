import { experience } from "@/content/experience"
import { projects as allProjects } from "@/content/projects"
import { site as defaultSite } from "@/content/site"
import { skills as allSkills } from "@/content/skills"
import type { Experience, Project, SkillGroup } from "@/content/types"

/**
 * The batting order: every part of the portfolio as one at-bat.
 * Pure. Every string here is copied from src/content, never written fresh,
 * so the ballpark can't say anything the regular site doesn't.
 */

export const PITCH_ROTATION = [
  "four-seam",
  "slider",
  "curveball",
  "changeup",
  "sinker",
  "cutter",
  "knuckleball",
  "splitter",
] as const

export type PitchType = (typeof PITCH_ROTATION)[number]

export type AtBatKind = "experience" | "project" | "projects" | "stack" | "about" | "contact"

export type AtBatLink = { label: string; href: string; external?: boolean; download?: boolean }

export type AtBat = {
  id: string
  order: number
  kind: AtBatKind
  title: string
  /** Small line under the title, e.g. the employer or the tagline. */
  eyebrow: string
  pitch: PitchType
  accent: string
  summary: string
  facts: { label: string; value: string }[]
  bullets: string[]
  links: AtBatLink[]
  /** The same content on the regular site. */
  lameHref: string
}

type Sources = {
  site: Pick<typeof defaultSite, "name" | "role" | "email" | "resume" | "socials" | "about" | "offTheRecord" | "remote">
  experience: Experience[]
  projects: Project[]
  skills: SkillGroup[]
}

const EMBER = "#f0a060"
const IRIS = "#9b86f2"
const GLACIER = "#9fdcef"

type Draft = Omit<AtBat, "order" | "pitch">

export function buildLineup(sources: Sources = {
  site: defaultSite,
  experience,
  projects: allProjects,
  skills: allSkills,
}): AtBat[] {
  const { site, projects, skills } = sources
  const drafts: Draft[] = []

  const job = sources.experience[0]
  if (job) {
    drafts.push({
      id: "experience",
      kind: "experience",
      title: job.role,
      eyebrow: job.org,
      accent: EMBER,
      summary: job.summary,
      facts: [
        { label: "Dates", value: `${job.start} – ${job.end}` },
        ...(job.progression ?? []).map((p) => ({ label: p.date, value: p.role })),
      ],
      bullets: job.points ?? [],
      links: job.href ? [{ label: hostLabel(job.href), href: job.href, external: true }] : [],
      lameHref: "/#experience",
    })
  }

  for (const p of projects.filter((p) => p.featured)) {
    drafts.push({
      id: `project-${p.slug}`,
      kind: "project",
      title: p.title,
      eyebrow: p.tagline,
      accent: p.accent,
      summary: p.summary,
      facts: [
        { label: "Year", value: p.year },
        { label: "Status", value: p.status },
        { label: "Role", value: p.role },
        ...(p.metrics ?? []),
      ],
      bullets: p.highlights,
      links: [
        { label: "Case study", href: `/projects/${p.slug}` },
        ...(p.links.live ? [{ label: "Live", href: p.links.live, external: true }] : []),
        ...(p.links.repo ? [{ label: "Code", href: p.links.repo, external: true }] : []),
      ],
      lameHref: `/projects/${p.slug}`,
    })
  }

  if (projects.length) {
    drafts.push({
      id: "projects",
      kind: "projects",
      title: "Every project",
      eyebrow: `${projects.length} projects`,
      accent: GLACIER,
      summary: projects.map((p) => p.title).join(" · "),
      facts: [],
      bullets: projects.map((p) => `${p.title}: ${p.tagline}`),
      links: [{ label: "Project index", href: "/projects" }],
      lameHref: "/projects",
    })
  }

  const groups = skills.filter((g) => g.skills.length)
  if (groups.length) {
    drafts.push({
      id: "stack",
      kind: "stack",
      title: "Stack",
      eyebrow: groups.map((g) => g.label).join(" · "),
      accent: IRIS,
      summary: "",
      facts: groups.map((g) => ({ label: g.label, value: g.skills.join(", ") })),
      bullets: [],
      links: [],
      lameHref: "/#stack",
    })
  }

  if (site.about.length || site.offTheRecord.length) {
    drafts.push({
      id: "about",
      kind: "about",
      title: "About",
      eyebrow: `${site.name} · ${site.role}`,
      accent: EMBER,
      summary: site.about[0] ?? "",
      facts: [],
      bullets: [...site.about.slice(1), ...site.offTheRecord],
      links: [],
      lameHref: "/#about",
    })
  }

  const socials = Object.entries(site.socials).filter(([, href]) => href)
  const contactLinks: AtBatLink[] = [
    ...(site.email ? [{ label: site.email, href: `mailto:${site.email}` }] : []),
    ...(site.resume ? [{ label: "Résumé (PDF)", href: site.resume, download: true }] : []),
    ...socials.map(([key, href]) => ({ label: SOCIAL_LABEL[key] ?? key, href, external: true })),
  ]
  if (contactLinks.length) {
    drafts.push({
      id: "contact",
      kind: "contact",
      title: "Contact",
      eyebrow: site.remote,
      accent: EMBER,
      summary: "",
      facts: [],
      bullets: [],
      links: contactLinks,
      lameHref: "/#contact",
    })
  }

  return drafts.map((d, i) => ({ ...d, order: i + 1, pitch: PITCH_ROTATION[i % PITCH_ROTATION.length] }))
}

const SOCIAL_LABEL: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn", x: "X" }

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

/** Human label for a pitch type. */
export function pitchLabel(p: PitchType) {
  return p === "four-seam" ? "Four-seam fastball" : p[0].toUpperCase() + p.slice(1)
}
