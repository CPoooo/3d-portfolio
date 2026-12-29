"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Map as MapIcon, XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { coastline, fromMap, GROUND_CELLS, groundPixels, headingToDegrees, MAP_EXTENT, MAP_SIZE, mixColours, onMap, pathFrom, pickAt, toMap } from "@/lib/minimap"
import { clampToIsland, type Vec2 } from "@/lib/walk"
import { placeName, type Biome, type Place } from "@/lib/world"
import { PALETTE } from "@/components/world/palette"
import { beachAt, biomeWeights, heightAt, SEA_LEVEL, shoreRadius } from "@/components/world/terrain"
import { walkToPoint, world, worldStore } from "@/components/world/store"
import { LANDMARK_ICON } from "./places-rail"

/** Ground colour for each biome on the map, from the world's own palette. */
const BIOME_FILL: Record<Biome, string> = { meadow: PALETTE.grass, mesa: PALETTE.mesa, coast: PALETTE.coast }
/** The landing plaza's radius in world units, drawn as a pale clearing. */
const PLAZA_RADIUS = 3

/** Built once: the coastline and biome wedges never change. Pads only flatten the ground, so they don't move the shore. */
const ISLAND_PATH = pathFrom(coastline((a) => shoreRadius(a)).map((p) => toMap(p)))
const CENTRE = MAP_SIZE / 2

/** The ground colour at a point, blended exactly as the island blends its biomes. The coastline clip trims it to the shore. */
function groundColour(x: number, z: number): [number, number, number] {
  if (heightAt(x, z) <= SEA_LEVEL) return mixColours([{ colour: PALETTE.sand, weight: 1 }])
  const w = biomeWeights(x, z)
  const beach = beachAt(x, z)
  // Soft-edged clearing in the middle, fading out over one unit.
  const plaza = Math.min(1, Math.max(0, PLAZA_RADIUS - Math.hypot(x, z)))
  return mixColours([
    ...(Object.keys(BIOME_FILL) as Biome[]).map((b) => ({ colour: BIOME_FILL[b], weight: w[b] * (1 - beach) * (1 - plaza) })),
    { colour: PALETTE.sand, weight: beach },
    { colour: PALETTE.path, weight: plaza },
  ])
}

/** The ground image, painted once on first use (client only) and shared by both maps. */
let groundUrl: string | null = null
function groundImage() {
  if (groundUrl) return groundUrl
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = GROUND_CELLS
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""
  ctx.putImageData(new ImageData(groundPixels(groundColour), GROUND_CELLS, GROUND_CELLS), 0, 0)
  return (groundUrl = canvas.toDataURL())
}

/**
 * Keeps an SVG group on the explorer, pointing the way it faces. Reads the
 * shared world store each animation frame and writes the transform directly,
 * so the map never re-renders React while you walk.
 */
function useExplorerMarker() {
  const ref = useRef<SVGGElement>(null)
  useEffect(() => {
    let id = 0
    let last = ""
    const tick = () => {
      const [x, y] = onMap(toMap(world.pos))
      const t = `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${headingToDegrees(world.heading).toFixed(1)})`
      if (t !== last && ref.current) {
        ref.current.setAttribute("transform", t)
        last = t
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return ref
}

/** The island, its biomes and its places, drawn in map space. Shared by the corner map and the big map. */
function MapArt({ places, detail }: { places: Place[]; detail: boolean }) {
  const marker = useExplorerMarker()
  const clipId = detail ? "minimap-island-big" : "minimap-island"
  const [ground] = useState(groundImage)
  return (
    <svg viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`} className="block size-full" aria-hidden>
      <defs>
        <radialGradient id={`${clipId}-sea`}>
          <stop offset="0.55" stopColor={PALETTE.seaShallow} />
          <stop offset="1" stopColor={PALETTE.seaDeep} />
        </radialGradient>
        <clipPath id={clipId}>
          <path d={ISLAND_PATH} />
        </clipPath>
      </defs>
      <circle cx={CENTRE} cy={CENTRE} r={CENTRE} fill={`url(#${clipId}-sea)`} />
      <image href={ground} width={MAP_SIZE} height={MAP_SIZE} preserveAspectRatio="none" clipPath={`url(#${clipId})`} />
      <path d={ISLAND_PATH} fill="none" stroke={PALETTE.foam} strokeWidth={detail ? 0.8 : 1.4} />
      {places.map((p) => {
        const [x, y] = toMap(p.position)
        return (
          <circle
            key={p.id}
            cx={x}
            cy={y}
            r={detail ? 2.2 : 3.4}
            fill={p.accent}
            stroke={PALETTE.white}
            strokeWidth={detail ? 0.8 : 1.2}
          />
        )
      })}
      <g ref={marker}>
        {/* An arrow pointing up, rotated to the explorer's heading. */}
        <path
          d={detail ? "M0 -3.6L2.8 2.8L0 1.4L-2.8 2.8Z" : "M0 -5L4 4L0 2L-4 4Z"}
          fill={PALETTE.accent}
          stroke={PALETTE.white}
          strokeWidth={detail ? 0.7 : 1.1}
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}

/**
 * Spec 18: a small round map in the corner (north-up, like the camera) showing
 * the island, every place and where the explorer is facing. Tapping it opens a
 * big map where every place is a real button that walks you there, and tapping
 * the ground walks you to that spot.
 */
export function Minimap({ places, onPick, hidden }: { places: Place[]; onPick: (p: Place) => void; hidden: boolean }) {
  const [open, setOpenState] = useState(false)
  const setOpen = (next: boolean) => {
    setOpenState(next)
    worldStore.setCovered(next)
  }
  // Never leave the world paused if the map unmounts while open.
  useEffect(() => () => worldStore.setCovered(false), [])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        aria-label="Open the map"
        data-testid="minimap"
        inert={hidden}
        className={`pointer-events-auto absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3.75rem)] right-3 z-40 size-[5.5rem] overflow-hidden rounded-full bg-white/90 p-1 shadow-[0_10px_28px_-10px_rgb(20_40_80/0.55)] ring-1 ring-black/5 backdrop-blur-xl animate-in transition-[opacity,transform] duration-500 fade-in-0 zoom-in-90 active:scale-95 sm:right-6 sm:size-28 short:size-[5.5rem] ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
      >
        <span className="block size-full overflow-hidden rounded-full">
          <MapArt places={places} detail={false} />
        </span>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[80] bg-[oklch(0.3_0.06_250/0.45)] backdrop-blur-[3px] duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          data-testid="world-map"
          className="world-light fixed top-1/2 left-1/2 z-[90] flex max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 sm:w-[min(48rem,calc(100vw-3rem))] -translate-y-1/2 flex-col gap-3 rounded-[1.75rem] bg-card p-3 text-card-foreground shadow-[0_30px_80px_-20px_rgb(20_40_80/0.5)] ring-1 ring-foreground/10 outline-none duration-200 data-open:animate-in data-open:zoom-in-95 data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <div className="flex items-center justify-between gap-3 pl-2">
            <DialogPrimitive.Title className="flex items-center gap-2 text-base font-semibold">
              <MapIcon className="size-4 text-[oklch(0.62_0.17_250)]" />
              Map
            </DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close the map" className="grid size-11 place-items-center rounded-full bg-black/5 active:scale-95">
              <XIcon className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">
            Pick a place to walk there.
          </DialogPrimitive.Description>
          <BigMap
            places={places}
            onPick={(p) => {
              setOpen(false)
              onPick(p)
            }}
            onGround={(point) => {
              setOpen(false)
              walkToPoint(point)
            }}
          />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/**
 * The opened map. Places are pins on the island (a tap near one walks there, a
 * tap on open ground walks to that spot) and, below, a list of real buttons, so
 * every place has a 44px target even where pins sit close together.
 */
function BigMap({ places, onPick, onGround }: { places: Place[]; onPick: (p: Place) => void; onGround: (p: Vec2) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const pins = useMemo(() => places.map((p) => ({ place: p, at: toMap(p.position) })), [places])

  const onMapClick = (e: React.MouseEvent) => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    const point = fromMap([((e.clientX - r.left) / r.width) * MAP_SIZE, ((e.clientY - r.top) / r.height) * MAP_SIZE])
    const hit = pickAt(point, places)
    if (hit) onPick(hit)
    else onGround(clampToIsland(point, MAP_EXTENT))
  }

  return (
    <div className="flex min-h-0 flex-col gap-3 sm:flex-row">
      {/* Pointer-only shortcut; keyboard and screen readers use the list of buttons. */}
      <div
        ref={box}
        onClick={onMapClick}
        aria-hidden
        className="relative aspect-square w-full shrink-0 cursor-pointer overflow-hidden rounded-[1.25rem] sm:w-[60%]"
      >
        <MapArt places={places} detail />
        {pins.map(({ place, at }) => {
          const Icon = LANDMARK_ICON[place.landmark]
          return (
            <span
              key={place.id}
              className="pointer-events-none absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--p)] text-white shadow-[0_4px_12px_-4px_rgb(20_40_80/0.7)] ring-2 ring-white"
              style={{ left: `${(at[0] / MAP_SIZE) * 100}%`, top: `${(at[1] / MAP_SIZE) * 100}%`, "--p": place.accent } as React.CSSProperties}
            >
              <Icon className="size-3.5" />
            </span>
          )
        })}
      </div>
      <ul aria-label="Places on the map" className="grid min-h-0 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-1">
        {places.map((place) => {
          const Icon = LANDMARK_ICON[place.landmark]
          return (
            <li key={place.id}>
              <button
                type="button"
                onClick={() => onPick(place)}
                className="flex min-h-11 w-full items-center gap-2 rounded-full bg-black/[0.04] py-1 pr-3 pl-1 text-left text-sm font-semibold active:scale-95"
                style={{ "--p": place.accent } as React.CSSProperties}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--p)] text-white">
                  <Icon className="size-4" />
                </span>
                <span className="truncate">{placeName(place)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
