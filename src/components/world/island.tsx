"use client"

import { useLayoutEffect, useMemo } from "react"
import { useFrame } from "@react-three/fiber"

import { BIOMES, type Place } from "@/lib/world"
import { PALETTE } from "./palette"
import { BeachBall } from "./parts/beach-ball"
import { Clock } from "./parts/clock"
import { Clouds } from "./parts/clouds"
import { FarIslands } from "./parts/far-islands"
import { Flowers } from "./parts/flowers"
import { GrassTufts } from "./parts/grass-tufts"
import { Ground } from "./parts/ground"
import { GroundShadows } from "./parts/ground-shadows"
import { Mesas } from "./parts/mesas"
import { Palms } from "./parts/palms"
import { Plaza } from "./parts/plaza"
import { Rocks } from "./parts/rocks"
import { Sea } from "./parts/sea"
import { Signpost } from "./parts/signpost"
import { Sky } from "./parts/sky"
import { SmallCacti } from "./parts/small-cacti"
import { Surf } from "./parts/surf"
import { Trails } from "./parts/trails"
import { Trees } from "./parts/trees"
import { Places } from "./places"
import { scatter, solid, tall } from "./scatter"
import { world } from "./store"
import type { Pad } from "./terrain"
import { Toys } from "./toys"
import { wind } from "./wind"

/** One arm of the signpost for each biome, in its colour. */
const ARMS = [
  { color: PALETTE.grass, angle: BIOMES.meadow.center },
  { color: PALETTE.mesa, angle: BIOMES.mesa.center },
  { color: PALETTE.seaShallow, angle: BIOMES.coast.center },
]

/** The whole island, part by part. src/content/parts.ts says what each part is and when it came. */
export function Island({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const scenery = useMemo(() => scatter(places, pads), [places, pads])

  useLayoutEffect(() => {
    world.props = solid(scenery)
    world.tall = tall(scenery)
    return () => {
      world.props = []
      world.tall = []
    }
  }, [scenery])

  useFrame((_, dt) => {
    wind.uTime.value += Math.min(dt, 0.1)
  })

  return (
    <>
      <Sky />
      <Clouds />
      <FarIslands />
      <Sea />
      <Surf pads={pads} />
      <Ground pads={pads} />
      <Plaza pads={pads} />
      <Trails stones={scenery.stones} />
      <Trees trunks={scenery.trunks} canopies={scenery.canopies} />
      <Palms trunks={scenery.palms} fronds={scenery.fronds} />
      <SmallCacti items={scenery.cacti} />
      <Rocks items={scenery.rocks} />
      <Flowers items={scenery.flowers} />
      <GrassTufts items={scenery.tufts} />
      <Mesas items={scenery.mesas} />
      <GroundShadows items={scenery.shadows} />
      <Signpost arms={ARMS} />
      <Clock pads={pads} />
      <BeachBall places={places} pads={pads} />
      <Places places={places} pads={pads} />
      <Toys flowers={scenery.flowers} pads={pads} />
    </>
  )
}
