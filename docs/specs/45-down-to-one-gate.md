# 45 · Down to one gate

Cameron, Dec 24, 2026: "something that's like 'can your slop do this' to the portfolio. Something that will require real engineering and make someone go okay well that was nuts". He picked this one from three drawn options on Dec 28.

## What a visitor sees

1. An arcade cabinet on a beach, with a small game and one button.
2. A slider that goes inside. The screen becomes pixels, the pixels become numbers, and in the explorer's visor there is a chip: 16,134 NAND gates that are running the game at that moment.
3. At the bottom, the one gate their button goes to. Press the button and watch the gate hear it.
4. "Break it". Go back up, and the button is dead. Mend it, or break any other gate and see what happens.

One short line at each stop. Nothing plays a recording: the picture on the cabinet is what the gates put in memory.

## How it works

- `hdl.ts` is a small language for circuits with two parts in it, a NAND and a flip-flop. Every part is up to 32 gates in a row.
- `cpu.ts` is a RISC-V processor (RV32I) written in it. One instruction a tick.
- `engine.ts` runs the gates. A processor can NAND 32 bits in one instruction, so a part is one `and` and one `xor` of WebAssembly. `wasm.ts` writes those bytes. No gate is skipped. To break a gate, the program is written again with that gate stuck.
- `game/game.rs` is the game, in Rust with no library. `game/build.sh` compiles it for the processor and writes `program.ts`.
- `layout.ts` gives every gate a place on the chip and routes every wire. `draw.ts` draws it with WebGL.
- `dive.ts` is the way down, and the clock: 1.6 million ticks a second at the top, about one at the bottom. Down there a press skips ahead to the tick in which the game looks at its button.
- `computer.ts` puts the game on the processor. `index.ts` is the piece itself. `words.ts` has every word.

## The way in from the island

He picked "Through the big screen" on Dec 28: the arcade's own screen plays the real game, and a tap flies into it without a cut.

- `components/world/big-screen/` has all of it. `big-screen.tsx` shows the still picture until the visitor has moved and is within 30 of the arcade, and only then fetches the rest.
- `live-screen.tsx` runs the computer and puts its picture on the screen: one plane in place of the still one, so no extra draw. It stops when out of view. Jump beside it, and the game's explorer jumps too.
- `pose.ts` works out where the camera has to be for the game's pixels to fall exactly where the page will draw them. `flight.ts` takes it there and hands over, with a picture of the island round the game. It knows the arcade's place only from the screen itself, so the arcade can stand anywhere.
- `door.ts` lets the arcade's list take the same way in. On the website the list opens the game in its frame.

## Checks

- [x] 42 official RISC-V tests pass. The one left out is about addresses the standard makes optional.
- [x] Working out 32 gates at once gives what one at a time gives, on every wire, also with gates broken.
- [x] For the whole first picture, 26,171 instructions, every register agrees with a separate emulator.
- [x] Every wire on the chip joins the gates it should, and none lies on another.
- [x] Works by touch, mouse and keyboard. Fits 320 × 568 and 844 × 390. Under 40 KB, and only downloaded when opened.
- [ ] The way in: tests, and pictures at phone and desktop size.
- [ ] Smooth on Cameron's iPhone.

**May change:** `tests/e2e/arcade-games.spec.ts`: the piece makes no sound, so the step that presses the sound button is left out for silent games, and the browser's own notes about drawing without a graphics card don't count as problems.

Tests: `tests/unit/games/gate/`, `tests/e2e/arcade-games.spec.ts`. The official tests are from riscv-software-src/riscv-tests, with their license beside them.

If the game changes, the digest in `game.test.ts` has to be made again: run the new program on any other RV32I emulator, and before each instruction, until the first load from 0x40000000, feed SHA-256 with the program counter and x1 to x31, 32 bits each, lowest byte first.
