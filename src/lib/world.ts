import { experience as allExperience } from "@/content/experience"
import { projects as allProjects } from "@/content/projects"
import { site as defaultSite } from "@/content/site"
import type { Experience, Project } from "@/content/types"

/**
 * The world's places, built from src/content and nothing else.
 * Pure. Every string here is copied from content, never written fresh,
 * so the world can't say anything the website doesn't.
 */

export type Biome = "meadow" | "mesa" | "coast"

export type Landmark = "pole" | "printer" | "mailbox" | "house" | "tree" | "cactus" | "windmill" | "lighthouse"

export type PlaceKind = "about" | "resume" | "contact" | "project"

export type PlaceLink = { label: string; href: string; external?: boolean; download?: boolean }

export type Place = {
  id: string
  kind: PlaceKind
  landmark: Landmark
  biome: Biome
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

/** Project landmarks, in the order they are handed out. Neighbours never repeat. */
export const PROJECT_LANDMARKS = ["house", "cactus", "tree", "windmill", "lighthouse"] as const

/** Which biome each landmark lives in. */
export const LANDMARK_BIOME: Record<Landmark, Biome> = {
  pole: "meadow",
  printer: "meadow",
  house: "meadow",
  tree: "meadow",
  cactus: "mesa",
  windmill: "mesa",
  lighthouse: "coast",
  mailbox: "coast",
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

/** Unit direction for an angle on the ground plane. */
export function dirAt(angle: number): [number, number] {
  return [Math.sin(angle), -Math.cos(angle)]
}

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

type Draft = Omit<Place, "position" | "biome">

export function buildPlaces(
  sources: Sources = { site: defaultSite, experience: allExperience, projects: allProjects }
): Place[] {
  const { site, projects, experience } = sources
  const drafts: Draft[] = []

  drafts.push({
    id: "about",
    kind: "about",
    landmark: "pole",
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
      landmark: "printer",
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

  projects.forEach((p, i) => {
    drafts.push({
      id: `project-${p.slug}`,
      kind: "project",
      landmark: PROJECT_LANDMARKS[i % PROJECT_LANDMARKS.length],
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
      landmark: "mailbox",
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

  return layout(drafts)
}

/** Fixed spots near the landing for the pole and printer; everything else spreads through its biome. */
function layout(drafts: Draft[]): Place[] {
  const byBiome = new Map<Biome, Draft[]>()
  for (const d of drafts) {
    if (d.landmark === "pole" || d.landmark === "printer") continue
    const b = LANDMARK_BIOME[d.landmark]
    byBiome.set(b, [...(byBiome.get(b) ?? []), d])
  }

  const pos = new Map<string, [number, number]>()
  pos.set("pole", [-3.4, -2.6])
  pos.set("printer", [3.4, -2.6])

  for (const [biome, list] of byBiome) {
    const { center, spread } = BIOMES[biome]
    list.forEach((d, i) => {
      const t = list.length === 1 ? 0.5 : i / (list.length - 1)
      const angle = center + (t - 0.5) * spread
      // Alternate near and far so places in one biome don't sit on one arc.
      const r = 10.5 + (i % 2) * 4.5
      const [dx, dz] = dirAt(angle)
      pos.set(d.id, [round(dx * r), round(dz * r)])
    })
  }

  return drafts.map((d) => {
    const position = pos.get(d.landmark === "pole" || d.landmark === "printer" ? d.landmark : d.id)!
    return { ...d, position, biome: LANDMARK_BIOME[d.landmark] }
  })
}

const round = (n: number) => Math.round(n * 100) / 100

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
    default:
      return `Project · the ${p.landmark}`
  }
}
