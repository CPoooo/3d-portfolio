/** The game lives in a shadow root, so these names can't meet the site's. */
export const CSS = `
:host{display:block}
*{box-sizing:border-box;margin:0}
.root{--paper:var(--arcade-panel,#fffdf6);--ink:var(--arcade-ink,#1b2a44);--go:var(--arcade-accent,#ff8a3d);--r:var(--arcade-radius,14px);--quiet:#51607a;
position:relative;width:100%;height:100%;min-height:320px;overflow:hidden;background:var(--arcade-bg,#d8f2ff);color:var(--ink);
font:600 15px/1.35 var(--arcade-font,ui-rounded,"SF Pro Rounded","Nunito",system-ui,sans-serif);
outline:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.stage{position:absolute;inset:0;touch-action:none;cursor:crosshair}
canvas{display:block}
.stage canvas{width:100%;height:100%}
.root.keys:focus::after{content:"";position:absolute;inset:3px;border:3px solid var(--go);border-radius:var(--r);pointer-events:none}
.hud{position:absolute;inset:10px 10px auto;display:flex;align-items:flex-start;gap:8px;pointer-events:none}
.slip{background:var(--paper);border-radius:var(--r);box-shadow:2px 3px 0 #1f335040;padding:6px 11px}
.score{font-size:22px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}
.hud .slip,.push{white-space:nowrap}
.small{font-size:12.5px;color:var(--quiet);font-weight:650}
.wish{display:flex;flex-direction:column;justify-content:center;min-height:44px}
.wish b{font-weight:800}
.wish.met{background:#fff0bd}
.push{margin-left:auto}
button{font:inherit;font-weight:750;color:var(--ink);background:var(--paper);border:0;border-radius:var(--r);min-height:44px;min-width:44px;padding:8px 14px;box-shadow:2px 3px 0 #1f335040;cursor:pointer;pointer-events:auto;touch-action:manipulation}
button:active{translate:1px 2px;box-shadow:1px 1px 0 #1f335040}
button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.card button:not(.go){background:#e3f4ff;box-shadow:2px 3px 0 #1f335026}
button.go{background:var(--go);font-size:17px;min-height:52px;padding:10px 22px}
.hint{position:absolute;left:50%;top:70px;translate:-50% 0;width:max-content;max-width:calc(100% - 24px);text-align:center;text-wrap:balance;pointer-events:none;font-size:16px;font-weight:750;padding:8px 15px;transition:opacity .2s}
.hint:empty,.hint.off{opacity:0}
.hint.hot{background:#e8453c;color:#fff}
.veil{position:absolute;inset:0;display:grid;place-items:center;padding:12px;pointer-events:none}
.veil[hidden]{display:none}
.panel{pointer-events:auto;background:#1f335059}
.card{background:var(--paper);border-radius:calc(var(--r) + 4px);box-shadow:4px 6px 0 #1f335040;padding:16px 20px;text-align:center;max-width:100%}
.catch{width:300px;position:relative;animation:turn .42s ease-out}
.catch canvas{width:240px;height:170px;margin:0 auto}
.catch h2,.day h2,.book h2{font-size:23px;font-weight:850;line-height:1.15}
.catch p{margin-top:5px}
.stamp{position:absolute;top:12px;right:12px;rotate:9deg;background:#e8453c;color:#fff;font-weight:850;padding:5px 11px;border-radius:8px}
.why{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:10px}
.why span{background:#e3f4ff;border-radius:99px;padding:3px 11px;font-size:13.5px;font-weight:750}
.why .sum{background:#dff5cf;font-size:15px;font-weight:850}
.catch .small{margin-top:10px}
@keyframes turn{0%{transform:perspective(700px) rotateY(90deg) scale(.8)}60%{transform:perspective(700px) rotateY(-12deg)}100%{transform:none}}
.day{width:360px;max-height:100%;overflow:auto}
.big{font-size:46px;font-weight:900;line-height:1.1;margin-top:4px;font-variant-numeric:tabular-nums}
.haul{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin:10px 0}
.haul canvas{width:52px;height:40px}
.next{background:#e3f4ff;border-radius:var(--r);padding:9px 12px;margin:12px 0;font-size:14.5px}
.row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.book{width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;padding:12px}
.head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px 10px 8px;text-align:left}
.pages{overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(113px,1fr));gap:8px;padding:2px;overscroll-behavior:contain;list-style:none}
.pages:focus-visible{outline:3px solid var(--ink)}
.pages li{background:#eef8ff;border-radius:var(--r);padding:8px 8px 10px;font-size:12.5px;line-height:1.3}
.pages li.none{background:#f1f0ea;color:var(--quiet)}
.pages canvas{width:108px;height:78px;margin:0 auto}
.pages h3{font-size:15px;font-weight:800;line-height:1.2;margin-bottom:2px}
.say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.still .catch{animation:none}
.still .hint{transition:none}
@media (prefers-reduced-motion:reduce){.catch{animation:none}}
`
