import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

import { STILLS } from "@/components/world/sky/still-sky"

it("the flash of colour on the way to the world matches the middle of each still sky", () => {
  const css = readFileSync("src/app/globals.css", "utf8")
  for (const phase of ["dawn", "dusk", "night"] as const) {
    const [l, c, h] = STILLS[phase].stops[1][0]
    expect(css).toContain(`html[data-arriving][data-sky="${phase}"] {\n  background: oklch(${l} ${c} ${h});`)
  }
})
