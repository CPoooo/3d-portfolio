export const STYLES = `
:host { all: initial; display: block; }
* { box-sizing: border-box; }
.box {
  --ink: var(--arcade-ink, #1f3350);
  --panel: var(--arcade-panel, #fbfbf8);
  --accent: var(--arcade-accent, #ff8a3d);
  --round: var(--arcade-radius, 14px);
  position: relative; width: 100%; height: 100%; overflow: hidden;
  container-type: size;
  background: var(--arcade-bg, #eaf6fd); color: var(--ink);
  font: 600 13px/1.2 var(--arcade-font, ui-rounded, "Avenir Next", "Segoe UI", system-ui, sans-serif);
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
}
.lay { height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) auto auto; gap: 8px; padding: 8px; }
.stage { position: relative; min-height: 0; border-radius: 18px; overflow: hidden; touch-action: none; cursor: none; outline: none; box-shadow: 0 2px 0 rgba(31,51,80,.14), 0 5px 14px rgba(31,51,80,.14); }
.stage canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
.stage .world { left: 6px; top: 6px; width: calc(100% - 12px); height: calc(100% - 12px); }
.keys .stage:focus::after { content: ""; position: absolute; inset: 0; border: 3px solid var(--accent); border-radius: 18px; pointer-events: none; }
.ring { position: absolute; left: 0; top: 0; border: 2px solid var(--ink); border-radius: 50%; box-shadow: 0 0 0 1.5px rgba(255,255,255,.85); pointer-events: none; opacity: 0; will-change: transform; }
.ring.on { opacity: .75; }

button { font: inherit; color: inherit; margin: 0; border: 0; cursor: pointer; touch-action: manipulation; }
button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.tools { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; }
.tools button { height: 64px; padding: 6px 0 5px; background: var(--panel); border-radius: var(--round); display: grid; justify-items: center; align-content: space-between; box-shadow: 0 2px 0 rgba(31,51,80,.16); transition: transform .12s; white-space: nowrap; }
.tools svg { width: 32px; height: 32px; filter: drop-shadow(1px 2px 0 rgba(31,51,80,.2)); }
.tools button[aria-pressed=true] { background: var(--ink); color: #fff; transform: translateY(-4px); box-shadow: 0 6px 0 rgba(31,51,80,.2); }
.acts { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
.acts button { height: 46px; padding: 0 2px; background: transparent; border-radius: var(--round); display: grid; justify-items: center; align-content: center; gap: 2px; font-size: 12px; }
.acts svg { width: 22px; height: 22px; }
.size i { display: grid; place-items: center; width: 22px; height: 22px; }
.size i::before { content: ""; border-radius: 50%; background: currentColor; width: var(--dot); height: var(--dot); }

.say { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); width: max-content; max-width: calc(100% - 40px); background: var(--panel); border-radius: 12px; padding: 9px 14px; box-shadow: 0 2px 0 rgba(31,51,80,.18), 0 6px 16px rgba(31,51,80,.18); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity .25s, visibility .25s; z-index: 2; }
.say.on { opacity: 1; visibility: visible; }
.say b { display: block; font-size: 15px; font-weight: 800; }
.say span { font-weight: 500; }
.say button { pointer-events: auto; display: block; margin: 7px auto 0; min-height: 44px; min-width: 120px; padding: 0 16px; border-radius: 10px; background: var(--ink); color: #fff; font-weight: 700; }
.say b:empty, .say span:empty, .say button[hidden] { display: none; }
.live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.finds { position: absolute; inset: 0; z-index: 3; display: grid; place-items: center; padding: 12px; background: rgba(31,51,80,.34); }
.finds[hidden] { display: none; }
.card { width: min(100%, 420px); max-height: 100%; overflow: auto; background: var(--panel); border-radius: 18px; padding: 16px; box-shadow: 0 10px 30px rgba(31,51,80,.3); }
.card h2 { margin: 0 0 10px; font-size: 18px; font-weight: 800; }
.card ul { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 7px; }
.card li { display: grid; grid-template-columns: 24px 1fr; gap: 9px; align-items: start; font-weight: 500; }
.card li::before { content: ""; width: 20px; height: 20px; border-radius: 6px; border: 2px dashed rgba(31,51,80,.45); }
.card li.got::before { content: "✓"; border: 0; background: var(--accent); color: var(--ink); font-weight: 800; display: grid; place-items: center; }
.card li b { display: block; font-weight: 800; }
.card button { width: 100%; min-height: 46px; border-radius: 12px; background: var(--ink); color: #fff; font-weight: 700; }

@container (min-width: 720px) and (min-height: 440px) {
  .lay { grid-template: minmax(0, 1fr) auto / auto 1fr; padding: 12px; gap: 10px; }
  .stage { grid-column: 1 / -1; width: calc(100cqw - 24px); }
  .tools { grid-template-columns: repeat(6, 74px); }
  .acts { grid-template-columns: repeat(5, 58px); align-content: center; justify-self: end; }
  .acts button:hover { background: rgba(31,51,80,.08); }
  .tools button:hover { transform: translateY(-2px); }
  .tools button[aria-pressed=true] { transform: translateY(-4px); }
}
@container (max-height: 439px) and (min-width: 440px) {
  .lay { grid-template: minmax(0, 1fr) / 116px minmax(0, 1fr) 58px; }
  .tools { order: -1; grid-template-columns: 1fr 1fr; align-content: space-evenly; }
  .acts { grid-template-columns: 1fr; align-content: space-evenly; }
}
@container (max-width: 359px) {
  .tools button { font-size: 12px; }
}
.still * { transition: none !important; }
`
