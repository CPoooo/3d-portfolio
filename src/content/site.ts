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
  /** Short supporting line under the headline. */
  subline:
    "TypeScript, Next.js and Python AI backends. Schema to interface, shipped to production.",

  /** IANA zone, e.g. "America/Chicago". Shows your local time. Leave empty to hide. */
  timezone: "",
  remote: "Open to remote, hybrid or on-site",

  availability: {
    open: true,
    label: "Open to full-time roles",
  },

  /** Public contact email. Leave empty to hide the email buttons. */
  email: "cameronpool2019@gmail.com",
  /** Drop your resume at /public/resume.pdf and set this to "/resume.pdf". Empty hides every resume button. */
  resume: "/Cameron-Pool-Resume.pdf",
  /** The live address. Social cards, the sitemap, robots.txt and the JSON-LD use it. Set NEXT_PUBLIC_SITE_URL to override it. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://3d-portfolio-beta-lemon.vercel.app",

  /** Source code for this site. Shown in the footer. */
  source: "https://github.com/CPoooo/3d-portfolio",

  socials: {
    github: "https://github.com/CPoooo",
    linkedin: "https://www.linkedin.com/in/cameron-pool-9b1a6b313/",
    x: "",
  },

  /** Three short paragraphs, in Cameron's approved words (D34). The website and the note on the pole both show all of it. */
  about: [
    "I'm a full-stack engineer. At work I build web apps and RAG backends in TypeScript and Python.",
    "I'm most interested in how AI systems are designed: retrieval, memory, and agents that hand work to other agents.",
    "For fun I make games. This island is one, and the zombie game in Rust is another.",
  ],

  /** What the paper explorer says to a first-time visitor to the island, pointing at the website button (D37). */
  welcome: {
    line: ["Normal website this way.", "Eventually."],
    aside: "Your emergency exit, if you don't want to have fun.",
  },

  education: [
    // { school: "University", degree: "B.S. Computer Science", year: "2025" },
  ] as { school: string; degree: string; year: string }[],

  certifications: [
    // { name: "AWS Certified Developer", issuer: "Amazon", year: "2026", href: "" },
  ] as { name: string; issuer: string; year: string; href?: string }[],
}
