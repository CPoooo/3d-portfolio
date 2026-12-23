> **2 Contributors!** Finally got a contributor on my open source software... Claude or not, I'll take it.

# 3d-portfolio

The portfolio of **Cameron Pool**, a full-stack software engineer. Built with Next.js 16, Tailwind CSS 4, shadcn/ui and React Three Fiber.

[LinkedIn](https://www.linkedin.com/in/cameron-pool-9b1a6b313/) · [GitHub](https://github.com/CPoooo) · [cameronpool2019@gmail.com](mailto:cameronpool2019@gmail.com) · [Resume (PDF)](public/Cameron-Pool-Resume.pdf)

## Resume

**Software Engineer, Knowledge Based Systems, Inc. (KBSI)** · Feb 2025 – Present

*Intern (Feb 2025) → Junior Software Engineer (Apr 2025) → Software Engineer (Aug 2026)*

- Retrieval-augmented generation (RAG)

**Projects**
- [Rabbit Holes](https://github.com/CPoooo/simple-blog-app): social blogging platform with OAuth, feeds, uploads and 15 Playwright E2E suites
- [Undead Horizon](https://github.com/CPoooo/undead-horizon): infinite 2.5D zombie wave survival in Rust and WebAssembly, [playable in the browser](https://cpoooo.github.io/undead-horizon/)
- Typesafe Todo API: strictly typed REST API with Express, Drizzle and Zod, and 48 API tests
- [Tic-Tac-Toe Minimax AI](https://github.com/CPoooo/tic-tac-toe-minimax-ai-game): Python and Pygame game against an unbeatable minimax AI

**Stack:** TypeScript, Python, Rust, SQL · React, Next.js, Vue · Node.js, Express, FastAPI, Flask · PostgreSQL · RAG, MCP, Ollama · Docker, Playwright, Vitest

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # unit tests (Vitest)
npm run test:e2e # end-to-end tests (Playwright: iPhone, Android, desktop)
```

`/play` is the 3D world version of the site: walk an explorer to the places that hold each project, the resume and contact details. The plan is in [`docs/specs/MASTER.md`](docs/specs/MASTER.md), and the decisions behind it in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Editing

All content lives in `src/content/`, so you shouldn't need to touch any components.

| File | What it controls |
| --- | --- |
| `site.ts` | Name, headline, availability, email, resume, socials, about |
| `projects.ts` | Projects: copy, stack, links, accent color, cover, gallery, case-study sections |
| `experience.ts` | Jobs, most recent first |

Empty strings and empty arrays are hidden.

- **Resume:** replace `public/Cameron-Pool-Resume.pdf`, keeping the same filename.
- **Project images:** put them in `public/projects/<slug>/`, then set `cover` and `gallery` in `projects.ts`. The project's own page shows them.
- **New project:** copy an entry in `projects.ts` and give it a unique `slug`. It joins the home page and gets its own place on the island. Each project gets its own page at `/projects/<slug>`.
- **Deploying:** set `NEXT_PUBLIC_SITE_URL` to the live URL. Social cards and the sitemap use it.

## Notes

- The website is the island cut from paper: plain HTML, SVG and CSS, laid out from the same map as the 3D one. It loads no 3D code, and it is complete without JavaScript.
- Nothing on it moves with the scroll. With `prefers-reduced-motion` nothing moves at all, menus included.
- Press ⌘K (Ctrl K) to search projects and sections.
