import { PALETTE as P } from "@/components/world/palette"

/** The chip's own paper, a little darker than its blocks. */
export const CARD = "#efe3c4"
const SHADOW = "2px 3px 0 rgb(31 51 80/.3)"

export const STYLE = `
:host{all:initial;display:block;position:relative}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.root{position:absolute;inset:0;overflow:hidden;container-type:size;background:${P.visor};color:${P.visor};outline:none;
  font:500 16px/1.35 var(--arcade-font,system-ui,sans-serif);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.outside{position:absolute;max-width:none}
.outside text{font-family:ui-rounded,"SF Pro Rounded",system-ui,sans-serif;font-weight:800}
.inside{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.names span{position:absolute;left:0;top:0;padding:1px 6px 2px;border-radius:5px;background:${CARD};font-weight:700;font-size:12px;line-height:1.3;white-space:nowrap;pointer-events:none}
.names b{position:absolute;left:0;top:0;padding:3px 9px 4px;border-radius:99px;background:${P.visor};color:${P.white};font-size:15px;line-height:1.2;white-space:nowrap;pointer-events:none}
.names b.on{background:${P.accent};color:${P.visor}}
header{position:absolute;top:10px;left:0;right:0;display:grid;justify-items:center;gap:5px;padding:0 14px;pointer-events:none}
.line{margin:0;padding:8px 16px 9px;border-radius:14px;background:${P.white};box-shadow:${SHADOW};font:800 clamp(16px,4.6cqw,22px)/1.15 ui-rounded,"SF Pro Rounded",system-ui,sans-serif;text-align:center;text-wrap:balance}
.clock{padding:4px 12px 5px;border-radius:99px;background:${P.visor};color:${P.sand};font-size:14px;line-height:1.2;font-variant-numeric:tabular-nums;transition:opacity .2s}
.rail{position:absolute;right:2px;top:84px;bottom:224px;width:48px;touch-action:none;cursor:grab;outline:none}
.rail i{position:absolute;left:19px;top:0;bottom:0;width:10px;border-radius:9px;background:${P.white};box-shadow:${SHADOW}}
.rail u{position:absolute;left:21px;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:${P.visor};opacity:.4}
.rail b{position:absolute;left:4px;width:40px;height:40px;margin-top:-20px;border-radius:50%;background:${P.accent};border:4px solid ${P.white};box-shadow:${SHADOW}}
footer{position:absolute;left:0;right:0;bottom:16px;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:end;gap:10px;padding:0 14px;pointer-events:none}
.small{width:min(100px,24cqw);aspect-ratio:4/3;image-rendering:pixelated;border:4px solid ${P.white};border-radius:8px;box-shadow:${SHADOW};opacity:0;transition:opacity .25s}
.small.shown{opacity:1}
button{pointer-events:auto;border:0;cursor:pointer;font:inherit;color:inherit}
.jump{width:104px;height:104px;border-radius:50%;background:${P.accent};font:800 22px/1 ui-rounded,"SF Pro Rounded",system-ui,sans-serif;box-shadow:0 8px 0 ${P.mesaDark},2px 13px 0 rgb(31 51 80/.2);touch-action:none}
.jump.down{transform:translateY(6px);box-shadow:0 2px 0 ${P.mesaDark},2px 5px 0 rgb(31 51 80/.2)}
.side{display:flex;flex-direction:column;gap:8px;align-items:flex-end}
.left{display:grid;justify-items:start;align-items:end}
.left>*{grid-area:1/1}
.side .pill{white-space:normal;text-wrap:balance;padding:6px clamp(9px,3.4cqw,14px)}
.side .wreck{min-height:56px;font-size:17px;background:${P.mesaDark}}
.pill{min-height:44px;padding:0 16px;border-radius:99px;background:${P.visor};color:${P.white};font-weight:700;font-size:15px;line-height:1;white-space:nowrap;box-shadow:0 0 0 2px ${P.white}}
.card{position:absolute;left:50%;bottom:140px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;width:min(360px,100cqw - 28px);padding:10px 10px 10px 16px;border-radius:14px;background:${P.white};box-shadow:${SHADOW}}
.card div{flex:1;min-width:0;font-size:15px;line-height:1.25}
.card strong{display:block}
.card .pill{box-shadow:none}
.around{background:none}
.around .outside{inset:0;width:100%;height:100%}
.around header{padding:0 66px;top:max(10px,env(safe-area-inset-top))}
.around footer{bottom:max(16px,env(safe-area-inset-bottom))}
.back{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));width:44px;height:44px;padding:9px;border-radius:50%;background:${P.white};box-shadow:${SHADOW}}
.back svg{display:block;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.around header,.around footer,.around .rail,.around .back{transition:opacity .25s}
.waiting header,.waiting footer,.waiting .rail,.waiting .back{opacity:0}
[hidden]{display:none!important}
button:focus-visible,.rail:focus-visible{outline:3px solid ${P.seaDeep};outline-offset:3px}
@container (min-width:760px) and (min-height:560px){.rail{right:20px;top:90px;bottom:160px}.small{width:176px}}
@container (max-height:559px){
  .rail{top:28px;bottom:140px}.jump{width:76px;height:76px;font-size:18px}.card{bottom:104px}header{gap:3px;top:6px}
}
@container (max-height:399px){.card{left:14px;transform:none;bottom:96px;width:300px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`
