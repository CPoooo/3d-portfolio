/**
 * Every word the arcade says. The games bring their own words for what happens inside them.
 * What it says about a project is copied from projects.ts and held to it by a test: importing that
 * file here would send every project's whole write-up along with the "Play it" button.
 */
export const arcade = {
  /** The building on the island, and the part of the website that says the same. */
  place: {
    title: "Arcade",
    line: "Games you can play right here.",
    accent: "#ffd84a",
  },
  /** What the piano on the island says besides its line below. The website lists it with the games. */
  piano: {
    summary: "It writes down every note as a hole in its paper, then plays you back. Use your fingers, or the letters on a keyboard.",
    accent: "#e3675a",
  },
  play: "Play it",
  games: {
    ticTacToe: {
      title: "Tic-tac-toe",
      line: "Four opponents who talk back, and a look at how they think.",
      project: "tic-tac-toe-minimax",
      page: "/projects/tic-tac-toe-minimax",
    },
    undeadHorizon: {
      title: "Undead Horizon",
      line: "Infinite 2.5D zombie wave survival in Rust and WebAssembly.",
      note: "To sign in and keep your saves, open the full game.",
      project: "undead-horizon",
      page: "https://cpoooo.github.io/undead-horizon/",
    },
    tide: {
      title: "Hold the Tide",
      line: "Keep the paper sea creatures off your sandcastles.",
    },
    sand: {
      title: "Paper Sandbox",
      line: "Pour sand, water, seeds and fire, and see what they do.",
    },
    fishing: {
      title: "Paper Bay",
      line: "Read the ripples and find twelve odd fish.",
    },
    cornerfold: {
      title: "Cornerfold",
      line: "Three paper kart tracks, and your own ghost to beat.",
    },
    flyer: {
      title: "Paper Weather",
      line: "Ride the wind between the pines and the paper clouds.",
    },
    piano: {
      title: "Piano",
      line: "Play it, and its paper plays you back.",
    },
    gate: {
      title: "Down to one gate",
      line: "A little game, and the 16,134 gates that run it. Find yours.",
    },
  },
  frame: {
    backToGames: "Back to all games",
    back: "Back",
    sound: "Sound",
    fullGame: "Open the full game",
    fullGameShort: "Full game",
    loading: "Warming up the cabinet",
    broken: "This cabinet is out of order",
    brokenDetail: "It wouldn't start this time. Everything else still works.",
    brokenLink: "Go to its own page",
  },
}
