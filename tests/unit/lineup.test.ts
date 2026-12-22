import { describe, expect, it } from "vitest"

import { experience } from "@/content/experience"
import { projects } from "@/content/projects"
import { site } from "@/content/site"
import { skills } from "@/content/skills"
import { buildLineup, PITCH_ROTATION } from "@/lib/lineup"

const lineup = buildLineup()

/** Every string the content files hold, flattened. */
function contentStrings() {
  const out = new Set<string>()
  const walk = (v: unknown) => {
    if (typeof v === "string") out.add(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === "object") Object.values(v).forEach(walk)
  }
  walk([site, experience, projects, skills])
  return out
}

describe("buildLineup", () => {
  it("orders experience, featured projects, all projects, stack, about, contact", () => {
    const featured = projects.filter((p) => p.featured).map((p) => `project-${p.slug}`)
    expect(lineup.map((a) => a.id)).toEqual(["experience", ...featured, "projects", "stack", "about", "contact"])
  })

  it("numbers at-bats from 1 with unique ids", () => {
    expect(lineup.map((a) => a.order)).toEqual(lineup.map((_, i) => i + 1))
    expect(new Set(lineup.map((a) => a.id)).size).toBe(lineup.length)
  })

  it("never throws the same pitch twice in a row", () => {
    for (let i = 1; i < lineup.length; i++) expect(lineup[i].pitch).not.toBe(lineup[i - 1].pitch)
    for (const a of lineup) expect(PITCH_ROTATION).toContain(a.pitch)
  })

  it("only says things the content already says", () => {
    const known = contentStrings()
    const ok = (part: string) => known.has(part) || /^\d+ projects$/.test(part)
    const derived = (s: string) => {
      if (ok(s)) return true
      // Content strings joined with " · " or ", ", or a "Title: tagline" pair.
      if (s.split(" · ").every(ok) || s.split(", ").every(ok)) return true
      const at = s.indexOf(": ")
      return at > 0 && ok(s.slice(0, at)) && ok(s.slice(at + 2))
    }
    for (const a of lineup) {
      if (a.summary) expect(derived(a.summary), a.summary).toBe(true)
      for (const b of a.bullets) expect(derived(b), b).toBe(true)
      for (const f of a.facts) {
        expect(derived(f.value) || f.label === "Dates", `${f.label}: ${f.value}`).toBe(true)
      }
    }
  })

  it("points every at-bat at the same content on the regular site", () => {
    for (const a of lineup) expect(a.lameHref).toMatch(/^\/(#|projects)/)
  })

  it("drops what the content leaves empty", () => {
    const bare = buildLineup({
      site: { ...site, email: "", resume: "", socials: { github: "", linkedin: "", x: "" }, about: [], offTheRecord: [] },
      experience: [],
      projects: projects.map((p) => ({ ...p, featured: false })),
      skills: [],
    })
    expect(bare.map((a) => a.id)).toEqual(["projects"])
    for (const a of bare) for (const b of a.bullets) expect(b.trim()).not.toBe("")
  })
})
