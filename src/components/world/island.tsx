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
import { Land } from "./parts/land"
import { Mesas } from "./parts/mesas"
import { Needle } from "./parts/needle"
import { Palms } from "./parts/palms"
import { Plaza } from "./parts/plaza"
import { Rocks } from "./parts/rocks"
import { Sea } from "./parts/sea"
import { Signpost } from "./parts/signpost"
import { Sky } from "./parts/sky"
import { SmallCacti } from "./parts/small-cacti"
import { Sparks } from "./parts/sparks"
import { Springs } from "./parts/springs"
import { Stream } from "./parts/stream"
import { Surf } from "./parts/surf"
import { Trails } from "./parts/trails"
import { Trees } from "./parts/trees"
import { Wilds } from "./parts/wilds"
import { plantWilds } from "./land-scatter"
import { Places } from "./places"
import { scatter, solid, tall } from "./scatter"
import { world } from "./store"
import type { Pad } from "./terrain"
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
  const planted = useMemo(() => plantWilds(pads), [pads])
  const stones = useMemo(() => scenery.stones.concat(planted.stones), [scenery, planted])
  const mesas = useMemo(() => scenery.mesas.concat(planted.mesas), [scenery, planted])

  useLayoutEffect(() => {
    world.props = solid(scenery).concat(planted.solid)
    world.tall = tall(scenery).concat(planted.tall)
    return () => {
      world.props = []
      world.tall = []
    }
  }, [scenery, planted])

  useFrame((_, dt) => {
    wind.uTime.value += Math.min(dt, 0.1)
  })

  return (
    <>
      <Sky />
      <Clouds />
      <FarIslands />
      <Sea pads={pads} />
      <Surf pads={pads} />
      <Ground pads={pads} />
      <Land pads={pads} />
      <Needle />
      <Stream pads={pads} />
      <Wilds planted={planted} />
      <Plaza pads={pads} />
      <Trails stones={stones} />
      <Trees trunks={scenery.trunks} canopies={scenery.canopies} />
      <Palms trunks={scenery.palms} fronds={scenery.fronds} />
      <SmallCacti items={scenery.cacti} />
      <Rocks items={scenery.rocks} />
      <Flowers items={scenery.flowers} />
      <GrassTufts items={scenery.tufts} />
      <Mesas items={mesas} />
      <GroundShadows items={scenery.shadows} />
      <Signpost arms={ARMS} />
      <Clock pads={pads} />
      <BeachBall places={places} pads={pads} />
      <Springs pads={pads} />
      <Sparks pads={pads} />
      <Places places={places} pads={pads} />
    </>
  )
}
