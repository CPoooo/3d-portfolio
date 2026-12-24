export type Vec = readonly [number, number]

export const TAU = Math.PI * 2
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** An angle folded into -PI..PI. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU)
/** How much of the way to a target to go in `dt`, whatever the frame rate. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
