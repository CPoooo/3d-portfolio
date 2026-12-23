"use client"

import Link from "next/link"

import { storeMode, type Mode } from "@/lib/mode"

/**
 * A link that remembers the visitor's choice of Play or Lame mode before navigating.
 * The world never fetches the website ahead of time: a phone that is busy loading 3D
 * shouldn't also download a page the visitor may not ask for (spec 31).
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
  return (
    <Link href={href} className={className} onClick={() => storeMode(mode)} prefetch={mode === "lame" ? false : undefined} {...rest}>
      {children}
    </Link>
  )
}
