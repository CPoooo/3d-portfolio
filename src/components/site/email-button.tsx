"use client"

import { Check, Copy } from "lucide-react"

import { useCopy } from "@/hooks/use-copy"
import { paperButton } from "./button"

/** Opens the mail client, with a small button beside it that copies the address. */
export function EmailButton({ email }: { email: string }) {
  const { copied, copy } = useCopy()
  return (
    <div className="inline-flex max-w-full items-center">
      <a
        href={`mailto:${email}`}
        className={paperButton("plain", "min-w-0 rounded-r-none px-3.5")}
      >
        {email}
      </a>
      <button
        type="button"
        onClick={() => copy(email)}
        aria-label={copied ? "Copied" : "Copy email address"}
        className={paperButton("plain", "-ml-px w-11 rounded-l-none px-0")}
      >
        {copied ? <Check /> : <Copy />}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Email address copied" : ""}
      </span>
    </div>
  )
}
