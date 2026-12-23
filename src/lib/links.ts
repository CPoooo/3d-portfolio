import { site } from "@/content/site"

export type SocialLink = { label: string; href: string; key: "github" | "linkedin" | "x" }

/** Socials that have a URL filled in, in display order. */
export const socialLinks: SocialLink[] = (
  [
    { key: "github", label: "GitHub", href: site.socials.github },
    { key: "linkedin", label: "LinkedIn", href: site.socials.linkedin },
    { key: "x", label: "X", href: site.socials.x },
  ] as SocialLink[]
).filter((l) => l.href)

/** Home page sections, used by the nav and the command menu. */
export const sections = [
  { id: "experience", label: "Resume" },
  { id: "projects", label: "Projects" },
  { id: "contact", label: "Contact" },
] as const
