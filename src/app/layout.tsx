import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import { site } from "@/content/site"
import { arrivalScript } from "@/lib/arrival"
import { socialLinks } from "@/lib/links"
import { skyScript } from "@/lib/sky-time"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

const description = `${site.name}, ${site.role.toLowerCase()}. ${site.headline} ${site.subline}`

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — ${site.role}`, template: `%s — ${site.name}` },
  description,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  openGraph: {
    type: "website",
    url: "/",
    siteName: site.name,
    title: `${site.name} — ${site.role}`,
    description,
  },
  twitter: { card: "summary_large_image", title: `${site.name} — ${site.role}`, description },
}

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  jobTitle: site.role,
  url: site.url,
  ...(site.email && { email: `mailto:${site.email}` }),
  sameAs: socialLinks.map((l) => l.href),
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Spec 11: send a first-time player from "/" to the world before anything paints. */}
        <script dangerouslySetInnerHTML={{ __html: arrivalScript() }} />
        {/* The visitor's part of the day, so a loading screen at night never starts as a white flash. */}
        <script dangerouslySetInnerHTML={{ __html: skyScript() }} />
      </head>
      <body id="top" className="min-h-svh">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c") }}
        />
        <a
          href="#main"
          className="fixed top-3 left-3 z-[70] -translate-y-20 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground focus:translate-y-0"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  )
}
