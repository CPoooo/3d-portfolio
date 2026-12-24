import { describe, expect, it } from "vitest"

import { makeHands } from "@/games/flyer/hands"

/** When losing focus should stop the paper glider, and when it must not. */

describe("the paper glider's hands", () => {
  it("never asks a finger to wait, however often it lifts and focus goes with it", () => {
    const hands = makeHands()
    for (let i = 0; i < 100; i++) {
      hands.down("pointer", i)
      expect(hands.held()).toBe(true)
      expect(hands.up("pointer", i)).toBe(true)
      expect(hands.loseFocus()).toBe(false)
      expect(hands.held()).toBe(false)
    }
  })

  it("keeps a finger's hold when focus goes in the middle of it", () => {
    const hands = makeHands()
    hands.down("pointer", 1)
    expect(hands.loseFocus()).toBe(false)
    expect(hands.held()).toBe(true)
  })

  it("lets keys go and asks to wait when a keyboard player loses focus", () => {
    const hands = makeHands()
    hands.down("key", "Space")
    expect(hands.loseFocus()).toBe(true)
    expect(hands.held()).toBe(false)
  })

  it("goes by whatever the player used last", () => {
    const hands = makeHands()
    hands.down("key", "Space")
    hands.up("key", "Space")
    hands.down("pointer", 1)
    hands.up("pointer", 1)
    expect(hands.loseFocus()).toBe(false)
  })
})
