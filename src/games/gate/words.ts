/** Everything the piece says. One short line for each stop. */
export const WORDS = {
  sign: "Go on, break it.",
  jump: "Jump",
  up: "Go up",
  mend: "Mend it",
  break: "Break it",
  find: "Which gate?",
  rail: "How deep to go: the beach at the top, one gate at the bottom",
  railInside: "How deep to go: the game at the top, one gate at the bottom",
  back: "Back to the island",
  screen: "The game, and inside it the computer that runs it",
  stops: (gates: number) => [
    "Go on, break it.",
    "Go on, break it.",
    "Every pixel is a number.",
    `${gates.toLocaleString("en-US")} gates are running this game.`,
    "This corner listens to your button.",
    "This gate is your button. Press it.",
  ],
  /** The same stops, once a gate has been broken from the outside. */
  wrecked: (gates: number) => [
    "One broken gate did that.",
    "One broken gate did that.",
    "Every pixel is a number.",
    `It's one of these ${gates.toLocaleString("en-US")} gates.`,
    "It's in this corner.",
    "This is the one.",
  ],
  tapAny: "Tap any gate.",
  dare: "Break it, or leave it alone.",
  heard: "There. That was you.",
  deaf: "It never heard you.",
  brokeButton: "Broken. Now go up and try to jump.",
  brokeOther: "Broken. Now go up and look.",
  mended: "Mended.",
  yours: "The gate your button goes to",
  rule: "0 only when both are 1",
  stuck: (at: number) => `Broken: always ${at}`,
  you: (bit: number) => `You: ${bit}`,
  asking: (bit: number) => `Game asking: ${bit}`,
  clock: (ticks: number) =>
    ticks >= 100
      ? `${(+ticks.toPrecision(ticks > 1e6 ? 3 : 2)).toLocaleString("en-US")} ticks a second`
      : ticks >= 1.8
        ? `${Math.round(ticks)} ticks a second`
        : "about one tick a second",
  /** Blocks whose own names say too little. */
  blocks: { Load: "Answers from memory", Store: "Orders to memory", Number: "Numbers in the code", Answer: "Choose the answer" } as Record<string, string>,
}
