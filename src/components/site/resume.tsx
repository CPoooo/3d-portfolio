import { ArrowUpRight } from "lucide-react"

import { experience } from "@/content/experience"
import { site } from "@/content/site"
import type { Experience } from "@/content/types"
import { Card } from "./section"

/** The resume: the quietest thing on the page. Dates in one column, words in the other. */
export function ResumeCard() {
  return (
    <Card>
      <ol className="space-y-10">
        {experience.map((job) => (
          <Job key={`${job.org}-${job.start}`} job={job} />
        ))}
      </ol>
      <Facts label="Education" rows={site.education.map((e) => ({ title: e.degree, detail: e.school, year: e.year }))} />
      <Facts label="Certifications" rows={site.certifications.map((c) => ({ title: c.name, detail: c.issuer, year: c.year }))} />
    </Card>
  )
}

const grid = "grid gap-x-8 md:grid-cols-[10rem_1fr]"
const date = "text-sm text-muted-foreground tabular-nums md:text-base"

function Job({ job }: { job: Experience }) {
  const titles = job.progression?.toReversed() ?? [{ role: job.role, date: job.start }]
  return (
    <li>
      <div className={`${grid} items-baseline gap-y-1`}>
        <p className={date}>
          {job.start} – {job.end}
        </p>
        <h3 className="text-xl leading-snug font-bold">
          {job.href ? (
            <a href={job.href} target="_blank" rel="noopener noreferrer" className="-my-2.5 inline-block py-2.5 underline-offset-4 hover:underline">
              {job.org}
              <ArrowUpRight aria-hidden className="ml-0.5 inline size-4 align-baseline" />
            </a>
          ) : (
            job.org
          )}
        </h3>
      </div>
      <ol aria-label="Titles, newest first" className="mt-4 space-y-1.5">
        {titles.map((t, i) => (
          <li key={t.role} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-3 md:grid-cols-[10rem_1fr] md:gap-x-8">
            <span className={date}>{t.date}</span>
            <span className={i === 0 ? "font-semibold" : undefined}>{t.role}</span>
          </li>
        ))}
      </ol>
      <div className={`${grid} mt-5`}>
        <span aria-hidden className="hidden md:block" />
        <div className="max-w-[62ch] leading-relaxed">
          <p className="text-pretty">{job.summary}</p>
          {job.points && (
            <ul className="mt-4 list-disc space-y-2 pl-5 marker:text-input">
              {job.points.map((pt) => (
                <li key={pt} className="text-pretty">
                  {pt}
                </li>
              ))}
            </ul>
          )}
          {job.stack && <p className="mt-4 text-[15px] text-muted-foreground">{job.stack.join(", ")}</p>}
        </div>
      </div>
    </li>
  )
}

function Facts({ label, rows }: { label: string; rows: { title: string; detail: string; year: string }[] }) {
  if (!rows.length) return null
  return (
    <div className="mt-10">
      <h3 className="text-xl font-bold">{label}</h3>
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r.title} className={grid}>
            <span className={date}>{r.year}</span>
            <span>
              <span className="font-semibold">{r.title}</span>, {r.detail}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
