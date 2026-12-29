import { arcade } from "@/content/arcade"
import { experience as allExperience } from "@/content/experience"
import { spotOf, type Landmark } from "@/content/map"
import { projects as allProjects } from "@/content/projects"
import { site as defaultSite } from "@/content/site"
import type { Experience, Project } from "@/content/types"

/**
 * The world's places, built from src/content and nothing else.
 * Pure. Every string here is copied from content, never written fresh,
 * so the world can't say anything the website doesn't.
 */

export type Biome = "meadow" | "mesa" | "coast"

export type { Landmark }

/** The arcade and the piano are places, not projects, so they have no ids of their own in the content. */
export const ARCADE_ID = "arcade"
export const PIANO_ID = "piano"

export type PlaceKind = "about" | "resume" | "contact" | "project" | "arcade" | "piano"

export type PlaceLink = { label: string; href: string; external?: boolean; download?: boolean }

export type Place = {
  id: string
  kind: PlaceKind
  landmark: Landmark
  /** Ground position on the island, in world units. y is up, so this is [x, z]. */
  position: [number, number]
  title: string
  /** Small line under the title. */
  eyebrow: string
  accent: string
  summary: string
  facts: { label: string; value: string }[]
  /** Extra sections, e.g. each job on the resume. */
  sections: { title: string; eyebrow: string; summary: string; bullets: string[] }[]
  bullets: string[]
  links: PlaceLink[]
  /** The same content on the website. */
  lameHref: string
}

/** Biomes are sectors around the landing spot. Angle 0 points away from the camera (-z), clockwise seen from above. */
export const BIOMES: Record<Biome, { center: number; spread: number; label: string }> = {
  meadow: { center: -Math.PI / 3, spread: Math.PI / 2.2, label: "Meadow" },
  mesa: { center: Math.PI / 3, spread: Math.PI / 2.2, label: "Red mesa" },
  coast: { center: Math.PI, spread: Math.PI / 1.8, label: "Coast" },
}

export const ISLAND_RADIUS = 24
/** How far from the island's centre the character may walk. */
export const WALK_RADIUS = ISLAND_RADIUS - 2.5

/** Which biome a ground point is in (the landing spot counts as meadow). */
export function biomeAt(x: number, z: number): Biome {
  if (Math.hypot(x, z) < 4) return "meadow"
  const a = Math.atan2(x, -z)
  let best: Biome = "meadow"
  let bestD = Infinity
  for (const [b, { center }] of Object.entries(BIOMES) as [Biome, (typeof BIOMES)[Biome]][]) {
    const d = Math.abs(Math.atan2(Math.sin(a - center), Math.cos(a - center)))
    if (d < bestD) {
      bestD = d
      best = b
    }
  }
  return best
}

type Sources = {
  site: Pick<typeof defaultSite, "name" | "role" | "email" | "resume" | "socials" | "about" | "remote">
  experience: Experience[]
  projects: Project[]
}

type Draft = Omit<Place, "position" | "landmark">

export function buildPlaces(
  sources: Sources = { site: defaultSite, experience: allExperience, projects: allProjects }
): Place[] {
  const { site, projects, experience } = sources
  const drafts: Draft[] = []

  drafts.push({
    id: "about",
    kind: "about",
    title: site.name,
    eyebrow: site.role,
    accent: "#f6d36b",
    summary: site.about[0] ?? "",
    facts: [],
    sections: [],
    bullets: site.about.slice(1),
    links: [],
    lameHref: "/#about-me",
  })

  if (site.resume || experience.length) {
    drafts.push({
      id: "resume",
      kind: "resume",
      title: "Resume",
      eyebrow: site.name,
      accent: "#7cc4d8",
      summary: "",
      facts: [],
      sections: experience.map((job) => ({
        title: job.role,
        eyebrow: `${job.org} · ${job.start} – ${job.end}`,
        summary: job.summary,
        bullets: job.points ?? [],
      })),
      bullets: [],
      links: site.resume ? [{ label: "Resume (PDF)", href: site.resume, download: true }] : [],
      lameHref: "/#experience",
    })
  }

  for (const p of projects) {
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
      sections: [],
      bullets: p.highlights,
      links: [
        ...(p.links.repo ? [{ label: "Code on GitHub", href: p.links.repo, external: true }] : []),
        ...(p.links.live ? [{ label: "Live", href: p.links.live, external: true }] : []),
        { label: "Case study", href: `/projects/${p.slug}` },
      ],
      lameHref: `/projects/${p.slug}`,
    })
  }

  drafts.push({
    id: ARCADE_ID,
    kind: "arcade",
    title: arcade.place.title,
    eyebrow: arcade.place.line,
    accent: arcade.place.accent,
    summary: "",
    facts: [],
    sections: [],
    bullets: [],
    links: [],
    lameHref: "/#arcade",
  })

  drafts.push({
    id: PIANO_ID,
    kind: "piano",
    title: arcade.games.piano.title,
    eyebrow: arcade.games.piano.line,
    accent: arcade.piano.accent,
    summary: arcade.piano.summary,
    facts: [],
    sections: [],
    bullets: [],
    links: [],
    lameHref: "/#arcade",
  })

  const socials = Object.entries(site.socials).filter(([, href]) => href)
  const contactLinks: PlaceLink[] = [
    ...(site.email ? [{ label: site.email, href: `mailto:${site.email}` }] : []),
    ...socials.map(([key, href]) => ({ label: SOCIAL_LABEL[key] ?? key, href, external: true })),
    ...(site.resume ? [{ label: "Resume (PDF)", href: site.resume, download: true }] : []),
  ]
  if (contactLinks.length) {
    drafts.push({
      id: "contact",
      kind: "contact",
      title: "Contact",
      eyebrow: site.remote,
      accent: "#e8915a",
      summary: "",
      facts: [],
      sections: [],
      bullets: [],
      links: contactLinks,
      lameHref: "/#contact",
    })
  }

  return drafts.map((d) => {
    const { landmark, position } = spotOf(d.id)
    return { ...d, landmark, position }
  })
}

const SOCIAL_LABEL: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn", x: "X" }

/** A place's name in buttons, labels and lists: the about note reads "About me", everything else its title. */
export function placeName(p: Pick<Place, "kind" | "title">) {
  return p.kind === "about" ? "About me" : p.title
}

/** Short label for the card's top line. */
export function placeKindLabel(p: Place) {
  switch (p.kind) {
    case "about":
      return "About · the note on the pole"
    case "resume":
      return "Resume · the printer"
    case "contact":
      return "Contact · the mailbox"
    case "arcade":
      return "Arcade · the big cabinet"
    case "piano":
      return "Piano · the paper roll"
    default:
      return `Project · the ${p.landmark}`
  }
}
