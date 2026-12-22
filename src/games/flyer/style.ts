import { PALETTE as P } from "@/components/world/palette"

export const STYLE = `
:host{all:initial;display:block;position:relative}
.root{position:absolute;inset:0;overflow:hidden;container-type:size;background:var(--arcade-bg,${P.skyMid});
  color:var(--arcade-ink,${P.visor});font-family:var(--arcade-font,ui-rounded,"SF Pro Rounded",system-ui,sans-serif);
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.air{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:none;
  touch-action:none;cursor:pointer;font:inherit;color:inherit}
.air{outline:none}
.air.ring{outline:3px solid ${P.visor};outline-offset:-5px}
.top{position:absolute;left:0;right:0;top:max(8px,1.2cqh);display:flex;justify-content:center;pointer-events:none}
.tag{background:var(--arcade-panel,${P.white});border-radius:4px 4px 14px 14px;padding:4px 18px 7px;text-align:center;
  box-shadow:0 5px 0 rgba(31,51,80,.2);min-width:92px}
.far{font-size:clamp(30px,5.2cqh,46px);font-weight:800;line-height:1.05;font-variant-numeric:tabular-nums}
.far small{font-size:.5em;font-weight:700;margin-left:2px}
.kit{display:flex;gap:6px;align-items:center;justify-content:center;font-size:15px;font-weight:700;min-height:20px}
.kit svg{display:block}
.meter{width:62px;height:8px;border-radius:4px;background:${P.cloudShade};overflow:hidden}
.meter i{display:block;height:100%;width:100%;background:var(--arcade-accent,${P.accent});transform-origin:left;transition:transform .15s}
.spare{width:17px;height:13px;background:${P.white};border:2px solid ${P.visor};clip-path:none;border-radius:2px;opacity:.22}
.spare.on{opacity:1;background:${P.mesaCap}}
.note{position:absolute;left:50%;top:calc(max(8px,1.2cqh) + clamp(84px,13cqh,112px));transform:translate(-50%,-8px) rotate(-1deg);
  max-width:min(86cqw,420px);width:max-content;background:${P.sunDisc};color:${P.visor};padding:8px 14px;border-radius:5px;font-size:clamp(15px,4.3cqw,18px);font-weight:700;
  line-height:1.3;text-align:center;box-shadow:0 4px 0 rgba(31,51,80,.2);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.note.show{opacity:1;transform:translate(-50%,0) rotate(-1deg)}
.card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(82cqw,340px);max-height:92cqh;overflow:auto;box-sizing:border-box;
  background:var(--arcade-panel,${P.white});border-radius:10px;padding:20px 22px;text-align:center;box-shadow:0 8px 0 rgba(31,51,80,.22);pointer-events:none}
.card.low{top:auto;bottom:4cqh;transform:translateX(-50%)}
.card[hidden]{display:none}
.card h2{margin:0;font-size:30px;line-height:1.1;font-weight:800}
.card p{margin:8px 0 0;font-size:17px;line-height:1.4;font-weight:600}
.card .big{font-size:58px;font-weight:800;line-height:1;margin:4px 0 0;font-variant-numeric:tabular-nums}
.card .best{display:inline-block;margin-top:8px;padding:3px 12px;border-radius:99px;background:${P.cloudShade};color:${P.visor};font-size:16px;font-weight:700}
.card .best.new{background:${P.accent}}
.card button{pointer-events:auto;margin-top:16px;min-height:52px;width:100%;border:0;border-radius:var(--arcade-radius,14px);
  background:var(--arcade-ink,${P.visor});color:var(--arcade-panel,${P.white});transition:opacity .2s;font:800 19px/1 var(--arcade-font,ui-rounded,system-ui,sans-serif);cursor:pointer}
.card button:disabled{opacity:.45;cursor:default}
.card button:focus-visible{outline:3px solid ${P.accent};outline-offset:3px}
.demo{display:flex;justify-content:center;gap:22px;margin-top:14px;font-size:16px;font-weight:800}
.grain{position:absolute;inset:0;pointer-events:none;opacity:.5}
.say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container (max-height:520px){.card{padding:12px 18px}.card .big{font-size:42px}.card h2{font-size:24px}.card button{margin-top:10px;min-height:46px}.card p{margin-top:5px;font-size:16px}.demo{margin-top:4px}.demo svg{height:34px}}
@media (prefers-reduced-motion:reduce){.note,.meter i{transition:none}}
`
