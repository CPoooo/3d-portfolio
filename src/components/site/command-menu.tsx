"use client"

import { useRouter } from "next/navigation"
import { ArrowUpRight, Copy, CornerDownLeft, FileText, Hash, Layers, Rocket } from "lucide-react"

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { projects } from "@/content/projects"
import { site } from "@/content/site"
import { useCopy } from "@/hooks/use-copy"
import { sections, socialLinks } from "@/lib/links"
import { storeMode } from "@/lib/mode"
import { SocialIcon } from "./social-icon"

/** The ⌘K menu itself. Loaded the first time someone opens it (command-key.tsx). */
export default function CommandMenu({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const router = useRouter()
  const { copy } = useCopy()

  const run = (fn: () => void) => {
    setOpen(false)
    fn()
  }
  const external = (href: string) => window.open(href, "_blank", "noopener,noreferrer")
  const download = (href: string) => {
    const a = document.createElement("a")
    a.href = href
    a.download = ""
    a.click()
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Command menu"
      description="Jump to a section, open a project or copy contact details."
      className="sm:max-w-lg"
    >
      <Command loop>
        <CommandInput placeholder="Search projects, sections, links…" />
        <CommandList className="max-h-[min(60vh,420px)]">
          <CommandEmpty>No results.</CommandEmpty>

          <CommandGroup heading="Play">
            <CommandItem
              value="play world 3d explore game"
              onSelect={() =>
                run(() => {
                  storeMode("play")
                  router.push("/play")
                })
              }
            >
              <Rocket />
              Explore the world
              <span className="truncate text-muted-foreground">The work as places in 3D</span>
            </CommandItem>
          </CommandGroup>

          <CommandGroup heading="Sections">
            {sections.map((s) => (
              <CommandItem key={s.id} value={`section ${s.label}`} onSelect={() => run(() => router.push(`/#${s.id}`))}>
                <Hash />
                {s.label}
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandGroup heading="Projects">
            {projects.map((p) => (
              <CommandItem
                key={p.slug}
                value={`project ${p.title} ${p.stack.join(" ")} ${p.category}`}
                onSelect={() => run(() => router.push(`/projects/${p.slug}`))}
              >
                <span className="size-2 rounded-full" style={{ background: p.accent }} />
                {p.title}
                <span className="truncate text-muted-foreground">{p.tagline}</span>
              </CommandItem>
            ))}
            <CommandItem value="all projects archive" onSelect={() => run(() => router.push("/projects"))}>
              <Layers />
              All projects
            </CommandItem>
          </CommandGroup>

          <CommandGroup heading="Contact">
            {site.email && (
              <CommandItem value="copy email address" onSelect={() => run(() => copy(site.email))}>
                <Copy />
                Copy email
                <CommandShortcut>{site.email}</CommandShortcut>
              </CommandItem>
            )}
            {site.resume && (
              <CommandItem value="resume cv download" onSelect={() => run(() => download(site.resume))}>
                <FileText />
                Download resume
                <CommandShortcut>PDF</CommandShortcut>
              </CommandItem>
            )}
            {socialLinks.map((l) => (
              <CommandItem key={l.key} value={`social ${l.label}`} onSelect={() => run(() => external(l.href))}>
                <SocialIcon name={l.key} />
                {l.label}
                <CommandShortcut>
                  <ArrowUpRight className="size-3.5" />
                </CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <span>{site.name}</span>
          <span className="flex items-center gap-1">
            <CornerDownLeft className="size-3" /> to select
          </span>
        </div>
      </Command>
    </CommandDialog>
  )
}
