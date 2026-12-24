"use client"

import { useEffect, type MouseEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { arrived, cross } from "@/lib/crossing"
import { storeMode, type Mode } from "@/lib/mode"
import { say } from "@/lib/sound"

/**
 * A link that remembers the visitor's choice of Play or Lame mode before navigating.
 * The world never fetches the website ahead of time: a phone that is busy loading 3D
 * shouldn't also download a page the visitor may not ask for (spec 31).
 *
 * Paper slides over while the pages change (spec 33). With reduced motion it is an ordinary link.
 */
export function ModeLink({
  mode,
  href,
  className,
  children,
  ...rest
}: { mode: Mode; href: string; className?: string; children: React.ReactNode } & Omit<
  React.ComponentProps<typeof Link>,
  "href" | "onClick"
>) {
  const router = useRouter()
  // This link goes when its page does, which is when the other one is there.
  useEffect(() => arrived, [])

  const go = (e: MouseEvent) => {
    storeMode(mode)
    // A new tab, a new window or a download is the browser's own business.
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    say(mode === "lame" ? "to-website" : "to-world")
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    e.preventDefault()
    router.prefetch(href)
    cross(mode, () => router.push(href))
  }

  return (
    <Link href={href} className={className} onClick={go} prefetch={mode === "lame" ? false : undefined} {...rest}>
      {children}
    </Link>
  )
}
