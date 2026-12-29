import { PALETTE as P } from "@/components/world/palette"

const ink = `var(--arcade-ink, ${P.visor})`
/** The piano's own paper: the case, its shaded side, the ivory of the keys and the roll. */
export const PAPER = { case: "#ff8f80", side: "#e3675a", ivory: "#fffdf4", you: "#ffd36b", itself: "#8fd2ff", wood: "#c98f58", lane: "#e9e2cc", octave: "#cfc6a8" } as const
const drop = "rgba(27,42,68,.24)"

export const CSS = `
:host { display: block; }
* { box-sizing: border-box; margin: 0; }
.stage {
  position: relative; width: 100%; height: 100%; overflow: hidden; outline: none; color: ${ink};
  font: 700 16px/1.3 var(--arcade-font, ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif);
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
}
button { font: inherit; color: inherit; border: 0; padding: 0; background: none; cursor: pointer; touch-action: manipulation; }
button:focus-visible { outline: 3px solid ${P.visor}; outline-offset: 2px; }
[hidden] { display: none !important; }
svg { display: block; }

.case { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 10px; padding: 0 12px 10px; background: ${PAPER.case}; }
.grab { display: none; }

/* ---- the paper */
.roll { position: relative; flex: 1 1 0; min-height: 56px; margin: 0 -12px; padding: 0 12px; background: ${PAPER.side}; }
.sky { position: relative; height: 100%; overflow: hidden; background: linear-gradient(${P.skyTop}, ${P.seaShallow} 50%, ${P.sand} 78%, ${P.accent}); box-shadow: 0 0 0 1px ${drop}; }
.sky canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.hint { position: absolute; inset: 0; display: grid; place-content: center; padding: 56px 24px 20px; text-align: center; font-size: 17px; opacity: .72; pointer-events: none; text-wrap: balance; }
.bar { position: absolute; inset: auto 8px -8px; height: 15px; border-radius: 8px; background: linear-gradient(#e6b98a 0 5px, ${PAPER.wood} 5px); box-shadow: 0 4px 0 ${drop}; }
.bar::before, .bar::after { content: ""; position: absolute; top: -3px; width: 21px; height: 21px; border-radius: 50%; background: ${P.sunDisc}; background: #ffd84a; box-shadow: 0 0 0 2px #fff; }
.bar::before { left: -6px; } .bar::after { right: -6px; }
.dots { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 3; }

/* ---- the buttons */
.head { display: contents; }
.tools { position: absolute; top: 12px; left: 20px; right: 20px; display: flex; gap: 6px; z-index: 2; }
.reach { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
.pill { height: 44px; min-width: 44px; flex: none; border-radius: 22px; background: #fff; box-shadow: 0 3px 0 ${drop}; display: inline-flex; align-items: center; justify-content: center; gap: 5px; font-size: 15px; white-space: nowrap; }
.pill:active { transform: translateY(2px); box-shadow: 0 1px 0 ${drop}; }
.pill.wide { padding: 0 14px 0 10px; }
.pill.dark { background: ${ink}; color: #fff; }
.pill:disabled { opacity: .45; cursor: default; }
.pill[aria-pressed=true] { background: ${PAPER.you}; }
.zoom { margin-left: auto; }
@media (max-width: 359px) { .tunes { padding: 0 !important; } .tunes span { display: none; } }
.mini { position: relative; flex: 1 1 0; min-width: 0; height: 44px; border-radius: 11px; background: ${ink}; padding: 5px; cursor: grab; touch-action: none; }
.mini svg { width: 100%; height: 100%; }
.mini i { position: absolute; top: 2px; bottom: 2px; border-radius: 8px; border: 4px solid ${PAPER.you}; pointer-events: none; }
.mini:focus-visible { outline: 3px solid ${P.visor}; outline-offset: 2px; }

/* ---- the keys */
.bed { position: relative; flex: 0 0 clamp(120px, 34%, 250px); overflow: hidden; margin-top: 2px; }
.bed.upper { display: none; }
.strip { position: absolute; inset: 0; will-change: transform; }
.key { position: absolute; top: 0; pointer-events: none; }
.key.w { left: calc(var(--k) * var(--i) * 1px + 1.5px); width: calc(var(--k) * 1px - 3px); height: calc(100% - 7px); border-radius: 0 0 calc(var(--k) * .2px) calc(var(--k) * .2px); background: ${PAPER.ivory}; box-shadow: 0 7px 0 rgba(27,42,68,.26); }
.key.b { left: calc(var(--k) * var(--i) * 1px - var(--k) * .3px); width: calc(var(--k) * .6px); height: 61%; border-radius: 0 0 calc(var(--k) * .14px) calc(var(--k) * .14px); background: ${ink}; box-shadow: inset 0 0 0 calc(var(--k) * .07px) ${ink}, inset 0 -14px 0 ${ink}, inset 0 0 0 100px #36455f, 2px 6px 0 rgba(27,42,68,.3); }
.key.w.on { transform: translateY(5px); box-shadow: 0 2px 0 rgba(27,42,68,.26); background: ${PAPER.you}; }
.key.b.on { transform: translateY(3px); background: #ff8a3d; box-shadow: inset 0 0 0 calc(var(--k) * .07px) #e0702a, inset 0 -14px 0 #e0702a, 2px 2px 0 rgba(27,42,68,.3); }
.key.w.self { background: ${PAPER.itself}; }
.key.b.self { background: #4aa8ee; box-shadow: inset 0 0 0 calc(var(--k) * .07px) #2f8ff0, inset 0 -14px 0 #2f8ff0, 2px 2px 0 rgba(27,42,68,.3); }
.key.ask::after { content: ""; position: absolute; left: 50%; bottom: 34px; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%; background: ${P.accent}; }
.key.b.ask::after { bottom: 10px; box-shadow: 0 0 0 2px #fff; }
.key b { position: absolute; inset: auto 0 10px; text-align: center; font-size: 13px; color: #8a93a5; }
.key.b b { color: #fff; bottom: 12px; font-size: 15px; }
.typed .key.w b.t { font-size: 19px; color: ${ink}; bottom: 12px; }
.motion .key { transition: transform .05s, background-color .09s; }

/* ---- a phone on its side: one row for everything above the keys */
.low .case { gap: 6px; padding-bottom: 6px; }
.low .head { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
.low .tools { position: static; flex: none; }
.low .reach { flex: 1 1 0; min-width: 0; margin: 0; }
.low .zoom { margin: 0; }
.low .bed { flex-basis: 52%; }
.low .hint { padding: 4px; font-size: 15px; }

/* ---- only the piano, over the island */
.only .case { inset: auto 0 calc(env(safe-area-inset-bottom) + 10px); margin: 0 auto; width: min(100% - 16px, 1180px); padding: 0 10px 12px; gap: 8px; border-radius: 30px;
  background: rgba(250,251,253,.74); -webkit-backdrop-filter: blur(26px) saturate(1.7); backdrop-filter: blur(26px) saturate(1.7);
  box-shadow: 0 0 0 .5px rgba(27,42,68,.2), inset 0 1px 0 rgba(255,255,255,.8), 0 24px 60px -12px rgba(16,32,64,.5); }
.motion.only .case { animation: rise .42s cubic-bezier(.2,.9,.25,1.08) backwards; }
.motion:not(.only).back .case { animation: settle .3s ease-out backwards; }
@keyframes rise { from { opacity: 0; transform: translate(var(--dx,0), calc(var(--dy,0px) + 60px)) scale(.94); } }
@keyframes settle { from { opacity: 0; transform: scale(1.04); } }
.only .case { transform: translate(var(--dx, 0), var(--dy, 0)); }
.only .roll, .only .hint, .only .dots { display: none; }
.only .grab { display: block; height: 22px; margin: 0 -10px -4px; cursor: grab; touch-action: none; }
.only .grab::before { content: ""; display: block; width: 40px; height: 5px; margin: 9px auto 0; border-radius: 3px; background: rgba(27,42,68,.28); }
.only .tools { position: static; }
.only .reach { margin: 0; }
.only .pill { box-shadow: none; background: rgba(27,42,68,.08); font-weight: 650; }
.only .pill.dark { background: ${ink}; }
.only .pill[aria-pressed=true] { background: ${PAPER.you}; }
.only .bed { flex: none; height: min(30vh, 188px); margin: 0; border-radius: 10px 10px 16px 16px; background: #10192b; padding: 0; }
.only .bed.upper { display: block; }
.only .key.w { left: calc(var(--k) * var(--i) * 1px + .75px); width: calc(var(--k) * 1px - 1.5px); height: calc(100% - 3px); border-radius: 0 0 8px 8px; background: linear-gradient(#e9ebf0, #fff 14%, #fff 88%, #eceef3); box-shadow: none; }
.only .key.b { box-shadow: inset 0 -9px 0 #05090f, inset 2px 0 0 #39465c, inset -2px 0 0 #0a101b, 0 4px 7px rgba(0,0,0,.45); background: linear-gradient(#141d2e, #2b374c); border-radius: 0 0 7px 7px; }
.only .key.w.on { transform: none; background: linear-gradient(#f0c65c, #ffe19a); }
.only .key.w.self { background: linear-gradient(#79c3fb, #c3e6ff); }
.only .key.b.on { transform: none; background: linear-gradient(#c96a20, #ff9a4d); box-shadow: inset 0 -4px 0 #b85a14, 0 2px 4px rgba(0,0,0,.4); }
.only .key.b.self { background: linear-gradient(#1d6fc4, #4aa8ee); box-shadow: inset 0 -4px 0 #195fa8, 0 2px 4px rgba(0,0,0,.4); }
.only.wide .bed { height: min(38vh, 270px); }
.only.low .bed { height: min(54vh, 210px); }
.only.wide .bed.upper, .only.low .bed.upper { display: none; }
.only.wide .head { display: flex; gap: 8px; align-items: center; margin: 0; }
.only.wide .tools { flex: none; }
.only.wide .reach { flex: 1 1 0; min-width: 0; }
.only.wide .zoom { margin: 0; }

/* ---- the drawer of tunes */
.veil { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; padding: 12px; background: rgba(27,42,68,.42); overflow: auto; }
.sheet { width: min(100%, 440px); background: ${PAPER.ivory}; border-radius: 22px; padding: 18px 18px 8px; box-shadow: 0 10px 0 ${drop}; touch-action: auto; }
.sheet header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.sheet h2 { font-size: 24px; letter-spacing: -.02em; }
.tune { display: grid; grid-template-columns: 1fr auto auto; gap: 2px 8px; align-items: center; padding: 11px 0; border-top: 2px dashed ${PAPER.octave}; }
.tune p { grid-column: 1 / -1; font-size: 14px; font-weight: 600; opacity: .75; order: -1; }
.tune h3 { font-size: 18px; order: -2; grid-column: 1 / -1; }
.tune .pill { font-size: 14px; padding: 0 16px; background: #f1ecd9; box-shadow: none; }
.tune .pill.dark { background: ${ink}; }
.live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`
