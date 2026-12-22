"use client"

import Link from "next/link"

import { storeMode, type Mode } from "@/lib/mode"

/** A link that remembers the visitor's choice of Play or Lame mode before navigating. */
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
    <Link href={href} className={className} onClick={() => storeMode(mode)} {...rest}>
      {children}
    </Link>
  )
}
