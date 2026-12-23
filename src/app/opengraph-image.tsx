import { readFileSync } from "node:fs"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { site } from "@/content/site"

export const alt = `${site.name}, ${site.role}: an island cut from paper`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/** A picture of the paper island as the website draws it, because this image format has no 3D of its own. */
const island = readFileSync(join(process.cwd(), "src/app/_preview/island.png"), "base64")
const rounded = readFileSync(join(process.cwd(), "src/app/_preview/rounded-800.ttf"))

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "44px 60px",
          color: "#1b2a44",
          backgroundImage: `url(data:image/png;base64,${island})`,
          backgroundSize: "1200px 630px",
          fontFamily: "Rounded",
        }}
      >
        <div style={{ fontSize: 112, letterSpacing: -4, lineHeight: 1 }}>{site.name}</div>
        <div style={{ fontSize: 42, marginTop: 12 }}>{site.role}</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Rounded", data: rounded, weight: 800, style: "normal" }] }
  )
}
