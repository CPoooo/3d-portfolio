import { describe, expect, it } from "vitest"

import { experience } from "@/content/experience"
import { arcade } from "@/content/arcade"
import { projects } from "@/content/projects"
import { site } from "@/content/site"
import { biomeAt, buildPlaces, ISLAND_RADIUS, placeName, type Biome, type Landmark } from "@/lib/world"

const places = buildPlaces()

/** The ground each landmark looks right on. The pole and the printer stand by the plaza, wherever that is. */
const BIOME: Partial<Record<Landmark, Biome>> = { house: "meadow", tree: "meadow", cactus: "mesa", windmill: "mesa", piano: "meadow", lighthouse: "coast", mailbox: "coast" }

function contentStrings() {
  const out = new Set<string>()
  const walk = (v: unknown) => {
    if (typeof v === "string") out.add(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === "object") Object.values(v).forEach(walk)
  }
  walk([site, experience, projects, arcade])
  return out
}

describe("buildPlaces", () => {
  it("lists the pole, the printer, every project in order, the arcade, the piano, then the mailbox", () => {
    expect(places.map((p) => p.id)).toEqual(["about", "resume", ...projects.map((p) => `project-${p.slug}`), "arcade", "piano", "contact"])
    expect(places.map((p) => p.landmark).slice(0, 2)).toEqual(["pole", "printer"])
    expect(places.at(-1)!.landmark).toBe("mailbox")
  })

  it("gives projects landmarks so neighbours never match", () => {
    const lm = places.filter((p) => p.kind === "project").map((p) => p.landmark)
    for (let i = 1; i < lm.length; i++) expect(lm[i]).not.toBe(lm[i - 1])
  })

  it("only says things the content already says", () => {
    const known = contentStrings()
    const ok = (s: string) => known.has(s) || ["Resume", "Contact", "Resume (PDF)", "Code on GitHub", "Live", "Case study", "GitHub", "LinkedIn", "X"].includes(s)
    const derived = (s: string) => ok(s) || s.split(" · ").every((part) => ok(part) || part.split(" – ").every(ok))
    for (const p of places) {
      for (const s of [p.title, p.eyebrow, p.summary, ...p.bullets].filter(Boolean)) expect(derived(s), s).toBe(true)
      for (const f of p.facts) expect(derived(f.value), f.value).toBe(true)
      for (const sec of p.sections)
        for (const s of [sec.title, sec.eyebrow, sec.summary, ...sec.bullets]) expect(derived(s), s).toBe(true)
      for (const l of p.links) expect(ok(l.label) || l.label === site.email, l.label).toBe(true)
    }
  })

  it("keeps the about note to name, role and the about line", () => {
    const about = places.find((p) => p.kind === "about")!
    expect(about.title).toBe(site.name)
    expect(about.eyebrow).toBe(site.role)
    expect([about.summary, ...about.bullets]).toEqual(site.about)
    expect(about.sections).toEqual([])
  })

  it("puts every job on the resume and links the real PDF", () => {
    const resume = places.find((p) => p.kind === "resume")!
    expect(resume.sections.map((s) => s.title)).toEqual(experience.map((e) => e.role))
    expect(resume.links.some((l) => l.href === site.resume && l.download)).toBe(true)
  })

  it("spaces places out on the island, away from the landing spot", () => {
    for (const p of places) {
      const [x, z] = p.position
      expect(Math.hypot(x, z)).toBeLessThan(ISLAND_RADIUS - 4)
      expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(3)
      for (const q of places) {
        if (q === p) continue
        expect(Math.hypot(x - q.position[0], z - q.position[1]), `${p.id} vs ${q.id}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    const byDistance = [...places].sort((a, b) => Math.hypot(...a.position) - Math.hypot(...b.position))
    expect(byDistance.slice(0, 2).map((p) => p.landmark).sort()).toEqual(["pole", "printer"])
  })

  it("places each landmark inside its own biome", () => {
    for (const p of places) {
      if (BIOME[p.landmark]) expect(biomeAt(...p.position), p.id).toBe(BIOME[p.landmark])
    }
  })

  it("refuses a place nobody has put on the map, and says where to", () => {
    const [project] = projects
    expect(() => buildPlaces({ site, experience, projects: [{ ...project, slug: "brand-new" }] })).toThrow(/"project-brand-new".*LATER_PLACES/)
  })

  it("points every place at the same content on the website", () => {
    for (const p of places) expect(p.lameHref).toMatch(/^\/(#|projects\/)/)
  })
})

describe("placeName", () => {
  it("calls the note on the pole About me and everything else by its title", () => {
    expect(placeName({ kind: "about", title: "Cameron Pool" })).toBe("About me")
    expect(placeName({ kind: "project", title: "Rabbit Holes" })).toBe("Rabbit Holes")
    expect(placeName({ kind: "resume", title: "Resume" })).toBe("Resume")
  })
})
