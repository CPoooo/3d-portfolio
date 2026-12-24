import { PALETTE as P } from "@/components/world/palette"
import { GOLD } from "./art"

/** Styles for the words and buttons over the picture. They live in the game's own shadow root. */
export const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0}
[hidden]{display:none!important}
.game{--bg:var(--arcade-bg,${P.skyHorizon});--panel:var(--arcade-panel,#fffdf6);--ink:var(--arcade-ink,${P.visor});--accent:var(--arcade-accent,${P.accent});--round:var(--arcade-radius,14px);
position:relative;width:100%;height:100%;overflow:hidden;background:var(--bg);color:var(--ink);font:600 15px/1.35 var(--arcade-font,ui-rounded,"Hiragino Maru Gothic ProN",Nunito,"Segoe UI",system-ui,sans-serif);outline:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;container-type:size}
canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
button{font:inherit;color:inherit;border:0;cursor:pointer;min-height:44px;min-width:44px;touch-action:manipulation}
button:focus-visible{outline:3px solid ${P.seaDeep};outline-offset:3px}
.paper{background:var(--panel);border-radius:var(--round);box-shadow:0 4px 0 rgb(31 51 80/.22)}
.hud{position:absolute;inset:10px 10px auto;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}
.hud .paper{padding:7px 13px 8px;display:flex;gap:12px;align-items:baseline;border-radius:12px}
.hud .time{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;min-width:3.6em}
.hud .gap{display:block;padding:9px 13px;font-variant-numeric:tabular-nums;font-weight:800}
.gap[data-ahead=yes]{background:${P.visor};color:#fff}
.gap[data-ahead=no]{background:${P.white};color:#a33a16}
.hud button{pointer-events:auto;padding:0;display:grid;place-items:center;border-radius:12px}
.big{position:absolute;inset:26% 0 auto;text-align:center;font-size:76px;line-height:1;font-weight:900;color:#fff;-webkit-text-stroke:10px var(--ink);paint-order:stroke fill;pointer-events:none}
.hint{position:absolute;left:50%;transform:translateX(-50%);bottom:24%;padding:9px 16px;width:max-content;max-width:calc(100% - 24px);text-align:center;pointer-events:none;font-size:16px}
.hint b{color:#a33a16}
.wrap{position:absolute;inset:0;display:grid;place-items:center;overflow:auto;padding:14px;overscroll-behavior:contain}
.menu{width:min(100%,680px);display:grid;gap:12px;align-content:center}
h2{font-size:clamp(38px,11cqw,64px);line-height:.95;font-weight:900;letter-spacing:-.02em;color:#fff;-webkit-text-stroke:10px var(--ink);paint-order:stroke fill;text-align:center}
.sub{justify-self:center;padding:7px 15px;text-align:center}
.tracks{display:grid;gap:12px}
.track{display:grid;grid-template-columns:76px 1fr auto;gap:12px;align-items:center;text-align:left;padding:9px 14px 9px 9px;width:100%;transition:transform .12s}
.track svg{border-radius:9px;display:block;width:76px;height:76px}
.track strong{display:block;font-size:19px;font-weight:800;line-height:1.15}
.track span{font-weight:500;font-size:14px}
.track .best{text-align:right;font-weight:800;font-variant-numeric:tabular-nums;font-size:15px;white-space:nowrap}
@media (hover:hover){.track:hover,.go:hover{transform:translateY(-2px)}}
.track:active,.go:active{transform:translateY(2px)}
.row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.go{padding:10px 20px;font-weight:800;font-size:17px;transition:transform .12s}
.card .go{background:${P.skyHorizon};box-shadow:0 3px 0 ${P.cloudShade}}
.card .main{box-shadow:0 3px 0 ${P.mesaDark}}
.main,.card .main{background:var(--accent);color:${P.visor}}
.card{width:min(100%,370px);padding:20px 20px 22px;display:grid;gap:13px;text-align:center}
.card h3{font-size:25px;font-weight:900;line-height:1.1}
.card .best{font-size:46px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.laps{display:flex;justify-content:center;gap:7px;padding:0;list-style:none;font-variant-numeric:tabular-nums}
.laps li{padding:4px 10px;border-radius:8px;background:${P.skyHorizon};font-size:14px}
.laps li[data-best]{background:${GOLD};font-weight:800}
.stamp{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;font-weight:900;font-size:13px;color:${P.visor};border:2px solid #fff;box-shadow:0 0 0 1.5px rgb(31 51 80/.35);vertical-align:middle}
.stamp[data-m=gold]{background:${GOLD}}.stamp[data-m=silver]{background:${P.cloudShade}}.stamp[data-m=bronze]{background:${P.mesaLight}}
.card .stamp{width:62px;height:62px;font-size:16px;justify-self:center;animation:stamp .3s ease-out}
@keyframes stamp{from{transform:scale(2.2) rotate(-18deg);opacity:0}}
.still *{animation:none!important;transition:none!important}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container (min-width:640px){.tracks{grid-template-columns:repeat(3,1fr)}.track{grid-template-columns:1fr;text-align:center;justify-items:center;padding:14px 10px;gap:7px}.track svg{width:112px;height:112px}.track .best{text-align:center;min-height:28px}.big{font-size:110px}}
@container (min-aspect-ratio:1/1){.hint{bottom:5%}}
@container (max-height:560px){h2{font-size:34px}.menu{gap:8px}.tracks{gap:8px}.track svg{width:54px;height:54px}.track{padding-block:5px}.card{padding:12px;gap:8px}.card .stamp{width:44px;height:46px;font-size:13px}.card .best{font-size:34px}}
@container (max-width:374px){.hud{gap:5px}.hud .paper{padding-inline:9px;gap:7px;white-space:nowrap}.hud .time{font-size:19px;min-width:3.2em}.hud button{padding:0}}
@container (max-width:639px) and (max-height:560px){.track{grid-template-columns:54px 1fr auto}}
`
