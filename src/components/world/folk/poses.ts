/** From what an islander is doing (lib/folk.ts) to where their joints are (spec 41, stage 5). */
import type { Mags, Otto, Pim } from "@/lib/folk"
import { STAIR_RUN } from "@/lib/folk"
import type { Puppet } from "./puppet"
import { CUP_FOOT, CUP_RIDE, CUP_RIM, type MagsLimb, type OttoLimb, type PimLimb } from "./models"

const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Eyelids: wide open, their usual look, and shut. */
const LID = { open: -1.25, usual: -0.62, shut: 0.95, stare: -1.5 }
/** A blink every few seconds, never at the same time as anyone else's. */
const blink = (t: number, every: number, length = 0.16) => {
  const at = t % every
  return at < length ? Math.sin((at / length) * Math.PI) : 0
}
const LEGS = ["legL0", "legR0", "legL1", "legR1", "legL2", "legR2"] as const

/** How far the tea is from the cup's foot. */
const TEA_LEVEL = 0.97

export function posePim({ limbs: l, pose }: Puppet<PimLimb>, p: Pim, talk: number) {
  const d = p.duck
  const out = 1 - d
  const step = p.walked * 7.5
  const going = Math.min(1, p.speed / 1.4) * out
  const bob = Math.abs(Math.sin(step)) * 0.05 * going + Math.sin(p.time * 1.9) * 0.012
  const pant = Math.sin(p.time * 13) * 0.05 * p.puffed * out

  l.body.position.set(0, 0.35 + bob, mix(0.2, 0.02, d))
  l.body.scale.set(mix(1, 0.6, d) - pant * 0.4, mix(1, 0.6, d) + pant, mix(1, 0.6, d))
  l.body.rotation.z = Math.sin(step) * 0.05 * going

  const sway = Math.sin(p.time * 11) * 0.13 * p.slosh
  l.cup.position.set(CUP_RIDE.at[0], mix(CUP_RIDE.at[1] + bob * 1.4 + pant * 0.6, CUP_FOOT, d), mix(CUP_RIDE.at[2], 0.02, d))
  l.cup.rotation.set(mix(CUP_RIDE.turn[0], 0, d) + sway * 0.6, CUP_RIDE.turn[1], sway + Math.sin(step) * 0.05 * going)
  l.tea.position.set(0, TEA_LEVEL, 0)
  l.tea.rotation.set(0.1 * out - sway * 0.9, 0, -sway * 1.3)

  // Out in the open the eyes stand over the shell. Indoors they come up out of the tea.
  const lookAbout = Math.sin(p.time * 4.6) * p.peek
  const under = CUP_FOOT + TEA_LEVEL - 0.75
  l.eyes.position.set(0, mix(0.6 + bob, mix(under, CUP_FOOT + CUP_RIM - 0.36, p.peek), d), mix(0.55, 0.02, d))
  l.eyes.rotation.set(mix(-talk * 0.06, -p.gazeUp, p.gaze), mix(lookAbout * 0.7 + Math.sin(p.time * 0.7) * 0.12 * out, p.gazeYaw, p.gaze), Math.sin(p.time * 1.3) * 0.03 * (1 - p.gaze), "YXZ")
  l.lids.rotation.x = mix(mix(mix(LID.usual, LID.open, Math.max(p.peek, p.slosh * 0.9)), LID.shut, blink(p.time, 3.7)), LID.stare, p.gaze)

  const small = mix(1, 0.2, d)
  LEGS.forEach((name, i) => {
    const q = i % 2 ? 1 : -1
    const turn = step + i * 2.4
    l[name].scale.setScalar(small)
    l[name].rotation.set(0, Math.sin(turn) * 0.38 * going, q * Math.max(0, Math.cos(turn)) * 0.32 * going)
  })
  // One claw does the talking. The other keeps time.
  const point = talk * (0.5 + 0.5 * Math.sin(p.time * 5.2))
  l.clawL.scale.setScalar(small)
  l.clawR.scale.setScalar(small)
  l.clawL.rotation.set(-0.12 * Math.sin(p.time * 1.4) - going * 0.2, -0.15 * going, 0)
  l.clawR.rotation.set(-0.12 * Math.sin(p.time * 1.4 + 1) - point * 0.75 - going * 0.2, 0.15 * going - point * 0.2, 0)
  pose()
}

export function poseMags({ limbs: l, pose }: Puppet<MagsLimb>, m: Mags, talk: number) {
  const breath = Math.sin(m.time * 1.7) * 0.015
  const down = m.crouch * 0.16
  l.body.position.y = 0.6 - down + breath
  l.body.rotation.x = m.crouch * 0.2 - m.wings * 0.12
  l.legL.position.y = l.legR.position.y = 0.6 - down
  l.legL.scale.y = l.legR.scale.y = 1 - down / 0.6
  // In the air the feet dangle.
  const dangle = Math.min(1, m.hop * 6)
  l.legL.rotation.x = dangle * (0.35 + Math.sin(m.time * 15) * 0.3)
  l.legR.rotation.x = dangle * (0.35 - Math.sin(m.time * 15) * 0.3)

  // The neck does a third of the looking. In a stare it's all head, however far round that is.
  const g = m.gaze
  l.neck.rotation.set(mix(m.pitch * 0.35 + m.crouch * 0.25, 0, g), mix(m.yaw * 0.35, m.gazeYaw * 0.35, g), 0, "YXZ")
  l.head.rotation.set(mix(m.pitch * 0.65, -m.gazeUp, g), mix(m.yaw * 0.65, m.gazeYaw * 0.65, g), Math.sin(m.time * 0.9) * 0.04 * (1 - g), "YXZ")
  l.jaw.rotation.x = 0.03 + talk * (0.12 + 0.12 * Math.sin(m.time * 14)) + dangle * 0.18
  l.jaw.scale.y = 1 + Math.sin(m.time * 1.7) * 0.04
  l.lids.scale.y = mix(1 - 0.92 * blink(m.time, 4.3), 1.18, g)
  l.scarf.rotation.set(0, m.yaw * 0.25, m.scarf * Math.sin(m.time * 9) * 0.12)

  // The left wing goes up to the brow by way of the back. The right one comes round to the scarf.
  const flap = m.wings * 2.05
  l.wingL.position.y = 0.9 + m.brow * 0.14
  l.wingL.rotation.set(m.brow * 2.5, 0, -flap - m.brow * 0.28 - 0.02)
  l.wingR.rotation.set(m.scarf * -2.7, m.scarf * -0.8, flap + talk * 0.16 * Math.max(0, Math.sin(m.time * 4)) + 0.02)
  pose()
}

/** Metres of stair behind Otto today, and where that puts them. */
export function poseOtto({ limbs: l, pose }: Puppet<OttoLimb>, o: Otto, talk: number, today: number) {
  const h = o.hidden
  const ripple = Math.sin(o.time * 0.8) * 0.02
  l.foot.scale.set(1 - ripple * 0.6, 1, mix(1, 0.62, h) + ripple)
  l.neck.position.set(0, mix(0.2, 0.32, h), mix(0.75, 0.0, h) + ripple)
  l.neck.scale.setScalar(mix(1, 0.62, h))
  l.neck.rotation.set(ripple * 2 - talk * 0.05, o.yaw * 0.25, 0)
  l.head.rotation.set(talk * Math.sin(o.time * 3.2) * 0.05, o.yaw * 0.3, 0)
  // Stalks go down first, then the rest follows.
  const down = Math.min(1, h * 3)
  l.eyes.scale.set(1, 1 - down * 0.7, 1)
  l.eyes.rotation.set(mix(down * 0.4, -o.gazeUp, o.gaze), o.yaw * 0.45, Math.sin(o.time * 0.7) * 0.05, "YXZ")
  l.lids.rotation.x = mix(mix(mix(LID.usual + 0.12, LID.shut, down), LID.shut, blink(o.time, 7.5, 0.9)), LID.stare, o.gaze * (1 - down))
  l.shell.rotation.set(ripple, 0, Math.sin(o.time * 0.8) * 0.012)
  l.shell.position.y = mix(0.3, 0.2, h)
  l.flag.rotation.set(Math.sin(o.time * 2.1) * 0.05, Math.sin(o.time * 3.3) * 0.16, 0)
  l.trail.scale.z = Math.max(0.001, today * STAIR_RUN + 0.6)
  pose()
}
