/**
 * Everything personal lives here. Edit freely.
 * Anything left as an empty string is hidden in the UI.
 */
export const site = {
  name: "Cameron Pool",
  initials: "CP",
  role: "Software Engineer",
  /** Shown under the name in the hero. Keep it to one line. */
  headline: "I design and build full-stack applications.",
  /** Part of the headline set in the accent serif. Must appear in `headline`. */
  headlineAccent: "full-stack applications.",
  /** Short supporting line under the headline. */
  subline:
    "TypeScript, Next.js and Python AI backends. Schema to interface, shipped to production.",

  /** Leave empty to hide. */
  location: "",
  /** IANA zone, e.g. "America/Chicago". Shows your local time. Leave empty to hide. */
  timezone: "",
  remote: "Open to remote, hybrid or on-site",

  availability: {
    open: true,
    label: "Open to full-time roles",
  },

  /** The roles you are targeting. Shown in the recruiter snapshot. */
  seeking: ["Full-stack Engineer", "Frontend Engineer", "Backend Engineer"],

  /** Industries and contract types you've worked in. Shown in the recruiter snapshot. Empty hides it. */
  domains: ["SBIR contracts", "Federal R&D", "AI / RAG systems"],

  /** The handful of technologies you most want a recruiter to see. */
  coreStack: ["TypeScript", "React", "Next.js", "Python", "PostgreSQL", "Neo4j"],

  /** Public contact email. Leave empty to hide the email buttons. */
  email: "cameronpool2019@gmail.com",
  /** Drop your résumé at /public/resume.pdf and set this to "/resume.pdf". Empty hides every résumé button. */
  resume: "/Cameron-Pool-Resume.pdf",
  /** Drop a portrait at /public/portrait.jpg and set this to "/portrait.jpg" */
  portrait: "",

  /** The live address. Social cards, the sitemap, robots.txt and the JSON-LD use it. Set NEXT_PUBLIC_SITE_URL to override it. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://3d-portfolio-beta-lemon.vercel.app",

  /** Source code for this site. Shown in the footer. */
  source: "https://github.com/CPoooo/3d-portfolio",

  socials: {
    github: "https://github.com/CPoooo",
    linkedin: "https://www.linkedin.com/in/cameron-pool-9b1a6b313/",
    x: "",
  },

  about: ["I build software end to end: data models, APIs, auth and interfaces."],

  /** The personal aside under the hero. Empty arrays hide each card. */
  offTheRecord: [] as string[],
  forDevs: [] as string[],

  /** What you are focused on right now. */
  now: [] as string[],

  education: [
    // { school: "University", degree: "B.S. Computer Science", year: "2025" },
  ] as { school: string; degree: string; year: string }[],

  certifications: [
    // { name: "AWS Certified Developer", issuer: "Amazon", year: "2026", href: "" },
  ] as { name: string; issuer: string; year: string; href?: string }[],
}

export type Site = typeof site
