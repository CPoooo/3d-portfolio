import { PALETTE as P } from "@/components/world/palette"

const ink = `var(--arcade-ink, ${P.visor})`
const panel = `var(--arcade-panel, ${P.white})`

export const CSS = `
:host { display: block; }
* { box-sizing: border-box; margin: 0; }
.stage {
  position: relative; width: 100%; height: 100%; overflow: hidden; outline: none;
  container-type: size; background: var(--arcade-bg, ${P.skyMid}); color: ${ink};
  font: 600 16px/1.35 var(--arcade-font, ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif);
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
}
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
button { font: inherit; color: inherit; border: 0; cursor: pointer; touch-action: manipulation; }
button:focus-visible { outline: 3px solid ${P.visor}; outline-offset: 3px; }
[hidden] { display: none !important; }
.bar { position: absolute; inset: 8px 10px auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; pointer-events: none; }
.tag { background: ${panel}; border-radius: 8px 10px 9px 11px; padding: 5px 12px; box-shadow: 2px 3px 0 rgba(31,51,80,.22); min-height: 40px; display: flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; }
.score { font-size: 21px; font-weight: 800; }
.times { font-size: 15px; font-weight: 800; color: ${P.white}; background: ${P.mesaDark}; border-radius: 7px; padding: 1px 7px; }
.pause { pointer-events: auto; width: 44px; height: 44px; justify-content: center; padding: 0; }
.dock { position: absolute; inset: auto 0 10px; display: flex; justify-content: center; pointer-events: none; }
.tow {
  pointer-events: auto; position: relative; overflow: hidden; min-width: 196px; height: 50px; border-radius: 12px 15px 13px 16px;
  background: ${panel}; box-shadow: 2px 4px 0 rgba(31,51,80,.26); font-weight: 800; font-size: 16px;
}
.tow i { position: absolute; inset: 0; background: ${P.seaShallow}; opacity: .55; transform-origin: 0 0; transform: scaleX(var(--full, 0)); transition: transform .25s; }
.tow span { position: relative; display: flex; align-items: center; justify-content: center; gap: 9px; }
.tow[aria-disabled=false] { background: ${P.visor}; color: ${P.white}; }
.tow[aria-disabled=false] i { opacity: 0; }
.motion .tow[aria-disabled=false] { animation: beckon .7s ease-in-out infinite alternate; }
@keyframes beckon { to { transform: translateY(-4px) rotate(-1deg); } }
.hint {
  position: absolute; left: 50%; top: 62px; transform: translateX(-50%); width: max-content; max-width: min(88%, 420px); text-align: center;
  background: ${panel}; padding: 8px 16px; border-radius: 9px 12px 10px 13px; box-shadow: 2px 4px 0 rgba(31,51,80,.24); pointer-events: none; font-size: 17px;
}
.veil { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 14px; overflow: auto; touch-action: pan-y; }
.sheet {
  margin: auto; width: min(100%, 400px); background: ${panel}; padding: 22px 20px 20px; text-align: center; border-radius: 16px 20px 15px 22px;
  box-shadow: 4px 7px 0 rgba(31,51,80,.3); display: grid; gap: 12px;
}
.motion .sheet { animation: drop .28s cubic-bezier(.2,1.4,.5,1); }
@keyframes drop { from { transform: translateY(-26px) rotate(-2deg); opacity: 0; } }
h2 { font-size: clamp(25px, 8vw, 34px); line-height: 1.05; font-weight: 800; letter-spacing: -.01em; }
.sheet p { text-wrap: balance; }
.quiet { font-weight: 500; font-size: 15px; opacity: .84; }
.big { font-size: 46px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.go { min-height: 54px; border-radius: 13px 16px 14px 17px; background: ${P.mesaDark}; color: ${P.white}; font-size: 19px; font-weight: 800; box-shadow: 2px 4px 0 rgba(31,51,80,.3); }
.go:active, .card:active, .tow:active { transform: translateY(2px); }
.cards { display: grid; gap: 9px; }
.card { display: grid; grid-template-columns: 46px 1fr; align-items: center; gap: 0 12px; text-align: left; min-height: 66px; padding: 8px 12px; background: ${P.skyHorizon}; border-radius: 10px 13px 11px 14px; box-shadow: 2px 3px 0 rgba(31,51,80,.2); }
.card svg { width: 46px; height: 46px; grid-row: span 2; }
.card b { font-size: 17px; align-self: end; }
.card span { font-size: 14px; font-weight: 500; align-self: start; line-height: 1.25; }
@media (hover: hover) { .card:hover, .pause:hover { background: ${P.sunDisc}; } }
.live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@container (max-height: 560px) { .dock { bottom: 5px; } .tow { height: 44px; } .sheet { padding: 14px; gap: 8px; } .big { font-size: 34px; } .card { min-height: 56px; } }
`
