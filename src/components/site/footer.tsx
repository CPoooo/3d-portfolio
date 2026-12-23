import { ArrowUp } from "lucide-react"

import { site } from "@/content/site"
import { socialLinks } from "@/lib/links"
import { CurrentYear, LocalTime } from "./local-time"

const link = "inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline"

export function Footer() {
  return (
    <footer className="mx-auto mt-14 flex max-w-4xl flex-col gap-x-8 px-4 pb-8 text-[15px] md:mt-20 md:flex-row md:items-center md:justify-between md:px-8">
      <p>
        © <CurrentYear /> {site.name}
        {site.timezone && (
          <span className="ml-3">
            Local time <LocalTime timeZone={site.timezone} />
          </span>
        )}
      </p>
      <p className="flex flex-wrap items-center gap-x-5">
        {socialLinks.map((l) => (
          <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" className={link}>
            {l.label}
          </a>
        ))}
        {site.source && (
          <a href={site.source} target="_blank" rel="noopener noreferrer" className={link}>
            Source
          </a>
        )}
        <a href="#top" className={link}>
          Top <ArrowUp aria-hidden className="size-4" />
        </a>
      </p>
    </footer>
  )
}
