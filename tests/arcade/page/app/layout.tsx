import type { ReactNode } from "react"
import type { Viewport } from "next"
import { Geist } from "next/font/google"

import "./page.css"

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>{children}</body>
    </html>
  )
}
