import type { Experience } from "./types"

/**
 * Most recent first: employer, titles, dates, one line and the tools. Keep it this short (D32).
 */
export const experience: Experience[] = [
  {
    role: "Software Engineer",
    org: "Knowledge Based Systems, Inc. (KBSI)",
    href: "https://www.kbsi.com",
    start: "Feb 2025",
    end: "Present",
    progression: [
      { role: "Software Engineer Intern", date: "Feb 2025" },
      { role: "Junior Software Engineer", date: "Apr 2025" },
      { role: "Software Engineer", date: "Aug 2026" },
    ],
    summary: "Retrieval-augmented generation (RAG).",
    stack: [
      "TypeScript",
      "Next.js",
      "React",
      "Vue",
      "Express",
      "Python",
      "FastAPI",
      "Flask",
      "Neo4j",
      "PostgreSQL",
      "MCP",
      "Ollama",
      "Docker",
    ],
  },
]
