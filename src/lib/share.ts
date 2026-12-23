import type { Metadata } from "next"

import { site } from "@/content/site"

/** What a shared link to one page of the website shows. A page's own card replaces the root's whole, so the picture is named again. */
export function shareCard(title: string, description: string, url: string): Pick<Metadata, "openGraph" | "twitter"> {
  const images = "/opengraph-image"
  return {
    openGraph: { type: "website", siteName: site.name, title, description, url, images },
    twitter: { card: "summary_large_image", title, description, images },
  }
}
