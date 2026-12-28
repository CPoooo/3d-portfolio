/**
 * What the code lens says about the windmill (spec 40), and which lines of its file it shows. Each part's id is
 * also the `name` of its pieces in parts/windmill.tsx: that is how a tap finds its code.
 */
export type LensPart = {
  id: string
  name: string
  /** One short line, no more. Cameron: "Not much explanation at all really please". */
  say: string
  /** Stretches of the file, each from the line holding the first text to the next line holding the second. */
  code: readonly (readonly [from: string, to: string])[]
  /** Where the camera looks on a wide screen, in the windmill's own space, and how much it takes in. A tall one keeps the whole windmill in view. */
  look: readonly [x: number, y: number, z: number]
  reach: number
  /** How far round from its front the camera stands, in radians. All to the one side: a palm stands on the other. */
  turn: number
}

export const LENS_PARTS = [
  {
    id: "blades",
    name: "Blades",
    say: "One blade, repeated.",
    code: [["blades: ", "bladeLength: "], ["{Array.from({ length: blades }", "rotation-z"], ["name=\"blades\"", "args="]],
    look: [0, 5.3, 0.4],
    reach: 2.3,
    turn: -0.3,
  },
  { id: "speed", name: "Speed", say: "Eases up as you walk near.", code: [["// Eased", "if (rotor.current)"]], look: [0, 5.3, 0.4], reach: 2.5, turn: -0.45 },
  {
    id: "legs",
    name: "Legs",
    say: "One leg, copied four times.",
    code: [["lean: ", "lean: "], ["{[0, 1, 2, 3].map(", "const a ="], ["name=\"legs\"", "rotation="], ["<cylinderGeometry args={[0.07", "<cylinderGeometry"]],
    look: [0, 2.7, 0],
    reach: 3.1,
    turn: -0.55,
  },
  { id: "rings", name: "Rings", say: "Sized from the legs, so they always fit.", code: [["const legsAt", "const legsAt"], ["{[1.4, 2.8, 4.1].map(", "<torusGeometry"]], look: [0, 2.7, 0], reach: 2.7, turn: -0.55 },
  { id: "hub", name: "Hub", say: "A rounded box and a ball.", code: [["<RoundedBox name=\"hub\"", "<RoundedBox"], ["<mesh name=\"hub\"", "<sphereGeometry"]], look: [0, 5.3, 0.3], reach: 1.5, turn: -0.75 },
  { id: "tail", name: "Tail", say: "One thin box, in the project's color.", code: [["<RoundedBox name=\"tail\"", "<RoundedBox"]], look: [0, 5.35, -0.7], reach: 1.9, turn: -1.25 },
  { id: "base", name: "Base", say: "A flat disc with 24 sides.", code: [["<mesh name=\"base\"", "</mesh>"]], look: [0, 0.6, 0], reach: 2.1, turn: -0.4 },
] as const satisfies readonly LensPart[]

export type LensPartId = (typeof LENS_PARTS)[number]["id"]

/** The numbers in the shown code that a visitor can change, by the name they have there. */
export const LENS_NUMBERS: Record<string, { label: string; min: number; max: number; step: number }> = {
  blades: { label: "Blades", min: 1, max: 16, step: 1 },
  bladeLength: { label: "Blade length", min: 0.4, max: 2.2, step: 0.05 },
  lean: { label: "Lean", min: -0.3, max: 0.2, step: 0.01 },
}

export const lens = {
  open: "See the code it's made of",
  close: "Put the windmill back",
  hint: "See the windmill's code",
  near: "Walk near",
  away: "Walk away",
  push: "Push",
  source: "GitHub",
}
