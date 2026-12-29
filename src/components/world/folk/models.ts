/** The three islanders, shape by shape, as sheet 4 drew them (spec 41, stage 5). All original (D11). */
import * as THREE from "three"

import { PALETTE } from "../palette"
import type { Piece, Vec3 } from "../parts/toy-kit"
import { ball, buildPuppet, cap, ring, rod, type Limb } from "./puppet"

const EYE = "#ffffff"
const PUPIL = PALETTE.visor
const SIDES = [-1, 1] as const

/** An eye on a stalk end: white, pupil, and a lid that turns down over it. The lid is a limb of its own, so they can look unimpressed. */
const eyeball = (x: number, y: number, z: number, r: number): Piece[] => [
  ball([x, y, z], r, EYE, [10, 7]),
  ball([x, y, z + r * 0.62], [r * 0.52, r * 0.56, r * 0.46], PUPIL, [8, 5]),
]
const lid = (x: number, y: number, z: number, r: number, color: string) => cap([x, y, z], r * 1.13, color, [8, 3])

/* ------------------------------------------------------------------- Pim */

const SHELL = "#ff8a5c"
const SHELL_DARK = "#e2673d"
const CHINA = PALETTE.white
const TEA = "#c98a4b"

export type PimLimb = "body" | "eyes" | "lids" | "cup" | "tea" | "clawL" | "clawR" | "legL0" | "legL1" | "legL2" | "legR0" | "legR1" | "legR2"

/** Where the cup rides on Pim's back, and how it tips. */
export const CUP_RIDE = { at: [0, 0.75, -0.35] as Vec3, turn: [-0.42, -0.3, 0] as Vec3 }
/** From the cup's joint down to the foot it stands on. */
export const CUP_FOOT = 0.29
/** And up to the rim. */
export const CUP_RIM = 1.17

/** The outline of the cup from foot to rim and back down inside, spun round. */
const CUP: [r: number, y: number][] = [
  [0, -CUP_FOOT],
  [0.4, -CUP_FOOT],
  [0.44, -0.17],
  [0.5, -0.1],
  [0.6, 0.06],
  [0.735, 0.55],
  [0.82, 1.13],
  [0.83, CUP_RIM],
  [0.78, 1.15],
  [0.72, 0.8],
]

export function pimPuppet() {
  const leg = (q: -1 | 1, i: number): Limb<PimLimb> => {
    const knee: Vec3 = [q * (0.75 + 0.05 * i), 0.38, 0.25 - i * 0.3]
    return {
      name: `leg${q < 0 ? "L" : "R"}${i}` as PimLimb,
      parent: "body",
      at: [q * 0.3, 0.35, 0.3 - i * 0.2],
      noShadow: true,
      pieces: [rod([q * 0.3, 0.35, 0.3 - i * 0.2], knee, 0.06, 0.055, SHELL, 5), rod(knee, [q * (0.95 + 0.05 * i), 0, 0.2 - i * 0.35], 0.055, 0.025, SHELL_DARK, 5)],
    }
  }
  const claw = (q: -1 | 1): Limb<PimLimb> => ({
    name: q < 0 ? "clawL" : "clawR",
    parent: "body",
    at: [q * 0.35, 0.4, 0.55],
    noShadow: true,
    pieces: [
      rod([q * 0.35, 0.4, 0.55], [q * 0.78, 0.42, 0.85], 0.1, 0.1, SHELL),
      ball([q * 0.82, 0.5, 1.0], [0.26, 0.2, 0.3], SHELL, [10, 6]),
      ball([q * 0.74, 0.56, 1.24], [0.09, 0.1, 0.2], SHELL_DARK, [6, 4]),
      ball([q * 0.95, 0.52, 1.22], [0.08, 0.08, 0.17], SHELL_DARK, [6, 4]),
    ],
  })
  return buildPuppet<PimLimb>([
    { name: "body", at: [0, 0.35, 0.2], pieces: [ball([0, 0.42, 0.35], [0.42, 0.3, 0.4], SHELL, [14, 8])] },
    {
      name: "cup",
      at: CUP_RIDE.at,
      local: true,
      pieces: [
        { shape: new THREE.LatheGeometry(CUP.map(([r, y]) => new THREE.Vector2(r, y)), 20), color: CHINA },
        // The blue band, a hair outside the china.
        { shape: new THREE.CylinderGeometry(0.808, 0.777, 0.18, 20, 1, true), color: "#4c90c4", at: [0, 0.88, 0] },
        ring([0.76, 0.5, 0], 0.3, 0.075, CHINA, [5, 9], [0, 0, -Math.PI / 2 + 0.12], Math.PI),
      ],
    },
    { name: "tea", parent: "cup", at: [0, 0, 0], local: true, noShadow: true, pieces: [{ shape: new THREE.CircleGeometry(0.745, 14), color: TEA, turn: [-Math.PI / 2, 0, 0] }] },
    {
      name: "eyes",
      at: [0, 0.6, 0.55],
      noShadow: true,
      pieces: SIDES.flatMap((q) => [rod([q * 0.16, 0.55, 0.55], [q * 0.24, 1.05, 0.66], 0.05, 0.045, SHELL), ...eyeball(q * 0.24, 1.13, 0.68, 0.155)]),
    },
    { name: "lids", parent: "eyes", at: [0, 1.13, 0.68], noShadow: true, pieces: SIDES.map((q) => lid(q * 0.24, 1.13, 0.68, 0.155, SHELL)) },
    ...SIDES.map(claw),
    ...SIDES.flatMap((q) => [0, 1, 2].map((i) => leg(q, i))),
  ])
}

/* ------------------------------------------------------------------ Mags */

const FEATHER = PALETTE.white
const FEATHER_SHADE = "#dfe6ef"
const FOOT = "#ffb03a"
const STRAP = PALETTE.bark
const SCARF = "#e8615a"

export type MagsLimb = "body" | "neck" | "head" | "jaw" | "lids" | "goggles" | "scarf" | "wingL" | "wingR" | "legL" | "legR"

export function magsPuppet() {
  const wing = (q: -1 | 1): Limb<MagsLimb> => ({
    name: q < 0 ? "wingL" : "wingR",
    parent: "body",
    at: [q * 0.5, 1.5, 0.12],
    pieces: [ball([q * 0.58, 1.2, -0.2], [0.13, 0.42, 0.72], FEATHER_SHADE, [10, 7], [-0.4, 0, 0])],
  })
  const leg = (q: -1 | 1): Limb<MagsLimb> => ({
    name: q < 0 ? "legL" : "legR",
    at: [q * 0.24, 0.6, 0.05],
    noShadow: true,
    pieces: [rod([q * 0.24, 0.65, 0.05], [q * 0.24, 0.03, 0.05], 0.06, 0.05, FOOT, 5), ball([q * 0.26, 0.05, 0.2], [0.19, 0.05, 0.27], FOOT, [7, 4])],
  })
  const puppet = buildPuppet<MagsLimb>([
    { name: "body", at: [0, 0.6, 0], pieces: [ball([0, 1.15, -0.1], [0.62, 0.66, 0.85], FEATHER, [14, 9], [-0.35, 0, 0]), ball([0, 1.0, -0.95], [0.3, 0.12, 0.42], FEATHER_SHADE, [7, 4], [0.3, 0, 0])] },
    wing(-1),
    wing(1),
    { name: "neck", parent: "body", at: [0, 1.55, 0.3], pieces: [rod([0, 1.45, 0.3], [0, 2.3, 0.34], 0.25, 0.19, FEATHER, 10)] },
    {
      name: "head",
      parent: "neck",
      at: [0, 2.35, 0.34],
      pieces: [ball([0, 2.45, 0.36], 0.34, FEATHER, [11, 8]), ball([0, 2.43, 1.05], [0.17, 0.08, 0.8], FOOT, [8, 5])],
    },
    { name: "jaw", parent: "head", at: [0, 2.38, 0.5], noShadow: true, pieces: [ball([0, 2.23, 0.95], [0.2, 0.25, 0.62], PALETTE.accent, [9, 6])] },
    { name: "lids", parent: "head", at: [0, 2.55, 0.5], noShadow: true, pieces: SIDES.map((q) => ball([q * 0.265, 2.55, 0.52], [0.075, 0.095, 0.09], PUPIL, [7, 5])) },
    {
      name: "goggles",
      parent: "head",
      at: [0, 2.62, 0.33],
      noShadow: true,
      pieces: [
        ...SIDES.flatMap((q) => [ring([q * 0.17, 2.8, 0.5], 0.155, 0.045, "#2f3d55", [4, 9], [-0.75, 0, 0]), cap([q * 0.17, 2.8, 0.49], 0.14, "#7fd6e8", [7, 2], [0.82, 0, 0])]),
        ring([0, 2.66, 0.35], 0.335, 0.045, STRAP, [4, 13], [Math.PI / 2 - 0.15, 0, 0]),
      ],
    },
    {
      name: "scarf",
      parent: "body",
      at: [0, 1.72, 0.32],
      noShadow: true,
      pieces: [ring([0, 1.72, 0.32], 0.245, 0.085, SCARF, [5, 12], [Math.PI / 2, 0, 0]), ball([0.12, 1.5, 0.56], [0.09, 0.24, 0.05], SCARF, [6, 4], [-0.25, 0, -0.2])],
    },
    leg(-1),
    leg(1),
  ])
  // Out to the side last, so a wing can be swung round first and then held away from the body.
  for (const wing of [puppet.limbs.wingL, puppet.limbs.wingR]) wing.rotation.order = "ZYX"
  return puppet
}

/* ------------------------------------------------------------------ Otto */

const SOFT = "#b9a3e3"
const TRAIL = "#e6f3ee"

export type OttoLimb = "foot" | "neck" | "head" | "eyes" | "lids" | "shell" | "swirls" | "flag" | "trail"

export function ottoPuppet() {
  return buildPuppet<OttoLimb>([
    { name: "foot", at: [0, 0, 0], pieces: [ball([0, 0.16, 0.05], [0.29, 0.18, 1.15], SOFT, [12, 7])] },
    { name: "neck", at: [0, 0.2, 0.75], pieces: [ball([0, 0.45, 0.95], [0.24, 0.42, 0.26], SOFT, [9, 7])] },
    { name: "head", parent: "neck", at: [0, 0.7, 1.0], pieces: [ball([0, 0.8, 1.05], [0.27, 0.25, 0.27], SOFT, [10, 7])] },
    {
      name: "eyes",
      parent: "head",
      at: [0, 0.95, 1.1],
      noShadow: true,
      pieces: SIDES.flatMap((q) => [rod([q * 0.1, 0.9, 1.1], [q * 0.2, 1.38, 1.18], 0.05, 0.04, SOFT, 5), ...eyeball(q * 0.2, 1.45, 1.2, 0.13)]),
    },
    { name: "lids", parent: "eyes", at: [0, 1.45, 1.2], noShadow: true, pieces: SIDES.map((q) => lid(q * 0.2, 1.45, 1.2, 0.13, "#9a82cf")) },
    {
      name: "shell",
      at: [0, 0.3, -0.15],
      pieces: [
        ball([0, 0.85, -0.15], [0.42, 0.72, 0.74], "#ff8a5c", [14, 9]),
        // Luggage: a trunk, and a bedroll across it.
        { shape: new THREE.BoxGeometry(0.5, 0.18, 0.42), color: PALETTE.bark, at: [0, 1.6, -0.2] },
        { shape: new THREE.CylinderGeometry(0.13, 0.13, 0.74, 8), color: "#59b7b9", at: [0, 1.79, -0.2], turn: [0, 0, Math.PI / 2] },
      ],
    },
    {
      name: "flag",
      parent: "shell",
      at: [0, 1.5, -0.45],
      pieces: [rod([0, 1.5, -0.45], [0, 2.55, -0.68], 0.035, 0.03, PALETTE.bark, 5), { shape: new THREE.BoxGeometry(0.03, 0.32, 0.5), color: SCARF, at: [0, 2.35, -0.38], turn: [-0.2, 0, 0] }],
    },
    // Today's stretch of the stair, behind them. One long here, and stretched to fit.
    {
      name: "trail",
      at: [0, 0, 0],
      noShadow: true,
      // Today's stretch of the stair behind them. It is one long, and stretched to fit.
      pieces: [{ shape: new THREE.BoxGeometry(0.42, 0.012, 1), color: TRAIL, at: [0, 0.012, -0.5] }],
    },
    {
      name: "swirls",
      parent: "shell",
      at: [0, 0.85, -0.15],
      noShadow: true,
      pieces: SIDES.flatMap((q) => [
        ring([q * 0.33, 0.85, -0.15], 0.47, 0.11, "#ffd07a", [5, 13], [0, Math.PI / 2, 0]),
        ring([q * 0.43, 0.85, -0.13], 0.22, 0.1, "#fff0cf", [5, 9], [0, Math.PI / 2, 0]),
      ]),
    },
  ])
}
