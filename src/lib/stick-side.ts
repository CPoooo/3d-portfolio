/** Which side of the screen the joystick sits on (spec 17). The other hand turns the camera. */
import { browserStorage, readChoice, storeChoice, type StorageLike } from "./storage"

export type StickSide = "right" | "left"

export const STICK_SIDE_KEY = "cp-stick-side"

export function otherSide(side: StickSide): StickSide {
  return side === "right" ? "left" : "right"
}

/** Right unless the visitor has flipped it. */
export function readStickSide(s: StorageLike | null = browserStorage()): StickSide {
  return readChoice<StickSide>(STICK_SIDE_KEY, ["right", "left"], s) ?? "right"
}

export function storeStickSide(side: StickSide, s: StorageLike | null = browserStorage()) {
  storeChoice(STICK_SIDE_KEY, side, s)
}
