/**
 * Their voices (spec 41, stage 5): a few blips each, never words, in the notation of sound-scores.ts.
 * Pim is quick, dry china. Mags is a nasal honk that tries to sound official. Otto is one long low
 * thought, though no lower than a phone can play. One take is played with each part of a line. All original (D11).
 */
import type { FolkId } from "@/content/folk"
import type { Score } from "../sound-scores"

/** Short blips, one after another, each sliding from one pitch to the next one given. */
const chatter = (pitches: readonly number[], gap: number, len: number): Score =>
  pitches.map((hz, i) => ({ at: i * gap, len, amp: 0.8 - i * 0.06, hz: [hz, hz * (i % 2 ? 0.86 : 1.12)] as const, body: "wood" as const, attack: 0.006 }))

const honk = (pitches: readonly number[], gap: number): Score =>
  pitches.flatMap((hz, i) => [
    { at: i * gap, len: 0.13, amp: 0.7, hz: [hz * 0.9, hz] as const, body: "bell" as const, attack: 0.02, fade: 1.4, wobble: 9 },
    { at: i * gap, len: 0.05, amp: 0.12, air: [500, 1500] as const, attack: 0.01 },
  ])

const hum = (from: number, to: number, len: number): Score => [
  { at: 0, len, amp: 0.8, hz: [from, to], body: "bell", attack: 0.09, fade: 1, wobble: 4 },
  { at: len * 0.5, len: len * 0.6, amp: 0.5, hz: [to, to * 0.94], body: "bell", attack: 0.08, fade: 1.2 },
]

export const FOLK_VOICES: Record<FolkId, readonly Score[]> = {
  pim: [chatter([740, 830, 698], 0.075, 0.07), chatter([784, 660, 740, 622], 0.07, 0.065), chatter([698, 880], 0.09, 0.08)],
  mags: [honk([311, 349, 294], 0.13), honk([349, 330], 0.15), honk([294, 311, 370], 0.12)],
  otto: [hum(311, 277, 0.42), hum(277, 330, 0.46), hum(294, 262, 0.5)],
}
