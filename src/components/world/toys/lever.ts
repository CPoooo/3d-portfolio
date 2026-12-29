import { NOZZLE, type Lever } from "@/lib/soft-serve"

/** What the finger on the soft-serve lever asks for. The panel writes it and the cart reads it every frame. */
export const lever: Lever & { full: boolean } = { held: false, x: 0, height: NOZZLE.rest, full: false }

export const resetLever = () => void Object.assign(lever, { held: false, x: 0, height: NOZZLE.rest, full: false })
