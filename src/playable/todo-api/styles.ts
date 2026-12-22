import { PALETTE as C } from "@/components/world/palette"

/**
 * The panel's own styles, for its shadow root. Flat cut-paper shapes on light ground (WORLD.md, spec 31).
 * The frame can set the --arcade-* colours and font. The values here are what it falls back to.
 */
export const STYLES = /* css */ `
:host { display: block; }
.panel {
  --ink: var(--arcade-ink, ${C.visor});
  --soft: #4a5a75;
  --paper: var(--arcade-panel, #ffffff);
  --ground: var(--arcade-bg, #eef7fd);
  --blue: var(--arcade-accent, #0f5fae);
  --no: #a83a16;
  --no-ground: #ffe9dd;
  --yes: #1f6b1c;
  --yes-ground: #e6f6da;
  --edge: #c9d9e8;
  --round: var(--arcade-radius, 16px);
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  /* The flight: to the gate, then on or back. The answer appears as it lands. */
  --fly: 0.9s;
  --land: 0.55s;
  height: 100%;
  overflow: hidden auto;
  overscroll-behavior: contain;
  container-type: inline-size;
  background: var(--ground);
  color: var(--ink);
  font-size: 16px; line-height: 1.45; font-family: var(--arcade-font, inherit);
}
* { box-sizing: border-box; margin: 0; }
.page { max-width: 1080px; margin: 0 auto; padding: 12px 16px 24px; }
h3 { font-size: 17px; font-weight: 700; letter-spacing: -0.01em; }
h4 { font-size: 14px; font-weight: 700; margin-top: 12px; }
pre, code { font-family: var(--mono); }
pre { white-space: pre-wrap; overflow-wrap: anywhere; }
button, input, textarea { font: inherit; color: inherit; }
button { cursor: pointer; touch-action: manipulation; }
:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }

.heard { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* The gate */
.stage { border-radius: var(--round); overflow: hidden; background: ${C.skyHorizon}; }
.sky { position: relative; display: grid; align-items: end; padding: 10px 6px 0; }
.clouds { position: absolute; left: 0; top: 10px; width: 100%; height: 60px; }
.sign { grid-area: 1 / 1; position: relative; z-index: 1; min-width: 0; visibility: hidden; }
.sign[data-up] { visibility: visible; }
.sign p { padding: 0 6px 6px; font-size: 14px; line-height: 1.3; color: var(--soft); }
.sign p code { font-weight: 700; color: var(--ink); }
.sign pre {
  background: ${C.white}; border: 3px solid ${C.bark}; border-radius: 10px;
  padding: 7px 5px; font-size: 12px; line-height: 1.5;
}
.verdict { background: var(--paper); padding: 10px 12px; min-height: 64px; font-size: 15px; line-height: 1.45; }
.verdict p { animation: appear 0.25s var(--land) backwards; }
.verdict b { color: var(--no); }
.verdict [data-ok] b { color: var(--yes); }
mark { background: var(--no); color: #fff; border-radius: 4px; padding: 1px 3px; margin: 0 -3px; box-decoration-break: clone; -webkit-box-decoration-break: clone; animation: light 0.35s var(--land) backwards; }
.road { position: relative; height: 96px; container-type: inline-size; }
.road svg { position: absolute; display: block; }
.hills { inset: 0; width: 100%; height: 100%; }
.post { left: 3cqw; bottom: 8px; height: 58px; }
.gate { left: 50cqw; bottom: 6px; height: 92px; margin-left: -39px; }
.arm { transform-origin: 11px 50px; }
.house { right: 3cqw; bottom: 8px; height: 76px; }
.letter { position: absolute; left: 0; bottom: 14px; width: 52px; height: 36px; }
.letter svg { inset: 0; width: 100%; height: 100%; }
.letter b {
  position: absolute; left: 50%; top: 50%; translate: -50% -50%; rotate: -6deg;
  font-size: 15px; line-height: 1; padding: 4px 6px; border-radius: 6px; background: var(--no); color: #fff;
  animation: stamp 0.25s var(--land) backwards;
}
[data-way="through"] .letter b { background: var(--yes); }
[data-way="through"] .letter { transform: translate(calc(97cqw - 66px), 2px) scale(0.85); animation: through var(--fly) both; }
[data-way="bounce"] .letter { transform: translate(24cqw, 0) rotate(-14deg); animation: bounce var(--fly) both; }
[data-way="back"] .letter { transform: translate(62cqw, 0) rotate(12deg); animation: back var(--fly) both; }
[data-way="through"] .arm, [data-way="back"] .arm { animation: lift var(--fly); }
[data-way="bounce"] .arm { animation: shudder 0.35s 0.38s; }

@keyframes through {
  0% { transform: translate(5cqw, 0); animation-timing-function: ease-in; }
  45% { transform: translate(calc(50cqw - 26px), -8px); animation-timing-function: ease-out; }
  78% { transform: translate(calc(97cqw - 66px), -30px) scale(0.95); }
}
@keyframes bounce {
  0% { transform: translate(5cqw, 0); animation-timing-function: ease-in; }
  42% { transform: translate(calc(50cqw - 80px), -6px); animation-timing-function: ease-out; }
  68% { transform: translate(34cqw, -40px) rotate(-60deg); animation-timing-function: ease-in; }
}
@keyframes back {
  0% { transform: translate(5cqw, 0); animation-timing-function: linear; }
  58% { transform: translate(calc(97cqw - 118px), -4px); animation-timing-function: ease-out; }
  78% { transform: translate(70cqw, -36px) rotate(50deg); animation-timing-function: ease-in; }
}
@keyframes lift { 25%, 70% { transform: rotate(-78deg); } }
@keyframes shudder { 25% { transform: translateX(5px); } 60% { transform: translateX(-3px); } }
@keyframes stamp { from { opacity: 0; scale: 2; } }
@keyframes light { from { background: transparent; color: var(--ink); } }
@keyframes appear { from { opacity: 0; transform: translateY(6px); } }

/* Request, answer, list */
.columns { display: grid; gap: 14px; margin-top: 14px; }
.presets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.presets button {
  flex: 1 0 auto; min-height: 44px; padding: 0 14px; border-radius: 12px;
  background: var(--paper); border: 2px solid var(--edge); font-weight: 600; font-size: 15px;
}
form { margin-top: 8px; }
fieldset { border: 0; padding: 0; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.route { position: relative; display: block; cursor: pointer; }
.route input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.route span {
  display: flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 11px; border-radius: 12px;
  border: 2px solid var(--edge); background: var(--paper); font: 400 14px/1 var(--mono); white-space: nowrap;
}
.route input:checked + span { border-color: var(--blue); background: #e3f0fd; }
.route input:focus-visible + span { outline: 3px solid var(--blue); outline-offset: 2px; }
.id, textarea { border: 2px solid #7c8ca6; border-radius: 12px; background: var(--paper); font-family: var(--mono); font-size: 16px; }
.id { width: 52px; min-height: 44px; text-align: center; padding: 0; }
.body-label { display: block; margin-top: 10px; font-size: 14px; font-weight: 700; }
textarea { display: block; width: 100%; min-height: 64px; margin-top: 4px; padding: 10px 12px; resize: vertical; }
.send {
  width: 100%; min-height: 48px; margin-top: 10px; border: 2px solid transparent; border-radius: 12px;
  background: var(--blue); color: #fff; font-weight: 700; font-size: 17px;
}
.reply, .store { background: var(--paper); border-radius: var(--round); padding: 14px 16px; min-width: 0; }
.quiet { color: var(--soft); margin-top: 6px; }
.answer { margin-top: 8px; animation: appear 0.25s var(--land) backwards; }
.status { font-size: 17px; font-weight: 600; color: var(--no); }
[data-ok] .status { color: var(--yes); }
.status span { display: block; font: 400 14px/1.5 var(--mono); color: var(--soft); }
.answer pre { margin: 8px 0; padding: 10px 12px; border-radius: 10px; font-size: 14px; background: var(--no-ground); }
[data-ok] pre { background: var(--yes-ground); }
.issues { padding: 0; list-style: none; }
.issues code { font-size: 14px; font-weight: 700; }
.store ul { padding: 0; margin-top: 8px; list-style: none; display: grid; gap: 6px; }
.store li { display: flex; align-items: baseline; gap: 10px; padding: 9px 12px; border-radius: 10px; background: #f0f5fa; }
.store li[data-new] { background: var(--yes-ground); animation: appear 0.25s var(--land) backwards; }
.store .number { font: 700 14px/1.4 var(--mono); }
.store .title { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.store .state, .store [data-theirs] { color: var(--soft); }
.store .state { font-size: 14px; }
.truth { margin-top: 14px; font-size: 14px; color: var(--soft); }

@container (min-width: 760px) {
  .page { padding: 20px 24px 28px; }
  .columns { grid-template: "ask reply" auto "own reply" auto "own store" 1fr / 1fr 1fr; gap: 16px 20px; align-items: start; }
  .ask { grid-area: ask; } .reply { grid-area: reply; } .own { grid-area: own; } .store { grid-area: store; }
  .sky { padding-top: 14px; }
  .sign { width: 100%; max-width: 760px; margin: 0 auto; }
  .sign pre { font-size: 14px; padding: 8px 10px; }
  .verdict { min-height: 0; text-align: center; font-size: 16px; }
}
@container (min-width: 1000px) {
  .columns { grid-template: "ask reply store" auto "own reply store" 1fr / 1.1fr 1.2fr 0.8fr; }
}
@media (forced-colors: active) {
  .route input:checked + span { border: 4px solid Highlight; }
  mark { outline: 2px solid Highlight; }
}
@media (hover: hover) {
  .presets button:hover { border-color: var(--blue); }
  .send:hover { filter: brightness(1.12); }
}

[data-paused] * { animation-play-state: paused !important; }
[data-still] * { animation: none !important; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
`
