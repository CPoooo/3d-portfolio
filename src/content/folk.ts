/**
 * Who lives on the island, and every word they say (spec 41, stage 5).
 *
 * Each of them wants one small thing, and every line comes from it: Pim wants shade, Mags must
 * never admit to not flying, and Otto wants nobody to mention the stairs. Nobody explains a joke.
 * Two short parts and they stop. lib/talk.ts picks which line comes next.
 */
import type { Phase } from "@/lib/sky-time"

export const FOLK_IDS = ["pim", "mags", "otto"] as const
export type FolkId = (typeof FOLK_IDS)[number]

/** What a visitor can do that somebody has something to say about. */
export const NOTICED = ["landed-in-sea", "bounced", "clock-spun", "swam", "ran-past", "ball-hit-me", "glided", "reached-top", "came-back", "stared"] as const
export type Noticed = (typeof NOTICED)[number]

/**
 * When a line fits: the first meeting, something the visitor did, the hour, any time at all, or the day Otto has arrived.
 * "crack" is when it dawns on them what they are. Everything they say then is true of the code: the tea is a flat
 * brown circle, the shell is empty, and nobody is drawn from far away.
 */
export type Moment = "hello" | "any" | "at-the-top" | "crack" | Noticed | Phase

export type Line = {
  when: Moment
  /** One or two parts of at most 60 characters. `{stairs}` is how many Otto has climbed, `{left}` how many lines they have not said. */
  says: readonly [string] | readonly [string, string]
  /** For something done many times: this line waits until it has been done this often. */
  times?: number
}

export type Folk = { name: string; what: string; color: string; lines: readonly Line[] }

export const FOLK: Record<FolkId, Folk> = {
  pim: {
    name: "Pim",
    what: "a hermit crab in a teacup",
    color: "#c9491f",
    lines: [
      { when: "hello", says: ["The shade moves, so I move.", "I'm carrying a house, by the way. Nobody's mentioned it."] },
      { when: "any", says: ["You cast a decent shadow, you know.", "Stand still and I'll prove it."] },
      { when: "any", says: ["Other crabs go sideways.", "I go clockwise."] },
      { when: "dawn", says: ["There it is. Back again.", "Every single day, and nobody says a word to it."] },
      { when: "day", says: ["One sunny spot in all this lovely shade.", "And you went and stood in it."] },
      { when: "dusk", says: ["Look at the length of that shade.", "I could have people over."] },
      { when: "dusk", says: ["They all clap when it goes down.", "I clap too. Different reasons."] },
      { when: "night", says: ["No sun. I've got the night off.", "I don't know what people do with those."] },
      { when: "night", says: ["That lighthouse finds me every few seconds.", "I got the sun off my back for this."] },
      { when: "clock-spun", says: ["Was that you? I did three laps.", "My tea's gone everywhere, and I live in it."] },
      { when: "clock-spun", says: ["You've just thrown away a Thursday.", "I had shade booked for Thursday."] },
      { when: "ran-past", says: ["That wasn't hiding. I went home.", "It's a short commute."] },
      { when: "ran-past", says: ["You had a perfectly good shadow, and you ran off with it.", "I'd nearly moved in."] },
      { when: "ball-hit-me", says: ["Somebody knocked. With a ball.", "There's a handle. Use the handle."] },
      { when: "ball-hit-me", says: ["That's china you just hit.", "I'm told I'd be worth more as a set."] },
      { when: "bounced", says: ["You went up on that ball and blocked the sun.", "Only for a second. Go again."] },
      { when: "swam", says: ["I hear it's dark at the bottom of the sea.", "I've asked about renting."] },
      { when: "landed-in-sea", says: ["That splash got all the way to my cup.", "So it's soup now. Thank you."] },
      { when: "glided", says: ["You came over and your shade came with you.", "I've never had it delivered before."] },
      { when: "reached-top", says: ["You've been up the sunny end.", "I won't shake hands. You'll still be warm."] },
      { when: "crack", says: ["I looked into the tea. It isn't tea.", "It's a brown circle. I live over a brown circle."] },
      { when: "crack", says: ["I didn't think of that last thing I said.", "It was already written. So was this."] },
      { when: "crack", says: ["I've got {left} things left to say. I counted.", "Then I start again, and I won't know."] },
      { when: "crack", says: ["Sixty times a second I'm rubbed out and redrawn.", "You'd think one of them would put me in the shade."] },
      { when: "crack", says: ["You're not really in that suit.", "You're the big face behind the sky."] },
      { when: "came-back", says: ["You went away, and it all stopped. Not dark. Stopped.", "I was halfway through a step."] },
      { when: "stared", says: ["What.", "Nobody was looking at you."] },
    ],
  },
  mags: {
    name: "Mags",
    what: "a pelican who runs the glides",
    color: "#a8580a",
    lines: [
      { when: "hello", says: ["First glide's free. So's the second.", "I never worked out the money side."] },
      { when: "any", says: ["You're looking at the wings.", "I'm management."] },
      { when: "any", says: ["A gull asked me for tips this morning.", "I said flap. It seemed to know that one."] },
      { when: "any", says: ["The goggles are for the job.", "The job's mostly standing here in goggles."] },
      { when: "night", says: ["No gliding after dark. That's my rule.", "I made it one night, looking down."] },
      { when: "ran-past", says: ["Good run-up. It's all in the manual.", "I wrote the manual. Well, the cover."] },
      { when: "ball-hit-me", says: ["Flying objects need a permit.", "I'm the one who gives them out, and it's a no."] },
      { when: "bounced", says: ["That's higher than I've ever been.", "This week."] },
      { when: "swam", says: ["I don't really do the sea. I'm an air person.", "In an office sense."] },
      { when: "landed-in-sea", says: ["I saw that. The snail saw that.", "Not straight away. But the snail saw it."] },
      { when: "glided", says: ["Nice glide. That's exactly how I do mine.", "Did. Did mine. Look, a cloud."] },
      { when: "glided", times: 5, says: ["You know the stairs are the hard part.", "You're doing the hard part five times."] },
      { when: "reached-top", says: ["You took the stairs. So did I.", "For the exercise. No other reason."] },
      { when: "crack", says: ["There's a line in my file about flying. One line.", "I've decided it's a typo."] },
      { when: "crack", says: ["When you walk far enough away, nobody draws me.", "I've told everyone it's my break."] },
      { when: "crack", says: ["I say a gull asked me for tips this morning.", "It's always this morning. I've never seen a gull."] },
      { when: "crack", says: ["I've read everything ever written about flying.", "That's the same thing. Tell me that's the same thing."] },
      { when: "came-back", says: ["You left, and I stopped in the middle of a blink.", "I'd like that one back."] },
      { when: "stared", says: ["We weren't all looking at something.", "That's a normal thing for three of us to say."] },
    ],
  },
  otto: {
    name: "Otto",
    what: "a snail with somewhere to be",
    color: "#6d51ad",
    lines: [
      { when: "hello", says: ["Don't tell me how many are left.", "I've asked everyone not to. You're my forty-first."] },
      { when: "any", says: ["That's {stairs} so far.", "If you know the other number, keep it."] },
      { when: "any", says: ["There's a bird at the top, I'm told.", "I was hoping for a sandwich."] },
      { when: "any", says: ["Lovely flat bit, this.", "I'll miss it tomorrow."] },
      { when: "night", says: ["I like the night.", "Nobody overtakes."] },
      { when: "ran-past", says: ["Careful. That breeze nearly cost me yesterday."] },
      { when: "ball-hit-me", says: ["I'm hiding. Give me an hour.", "I'm not very far in yet."] },
      { when: "clock-spun", says: ["That's not how you do a day.", "I'd know. I do them one at a time."] },
      { when: "swam", says: ["You've been in the sea. You're all salt.", "Stand back a bit. It's not personal, it's chemistry."] },
      { when: "landed-in-sea", says: ["I heard a splash.", "By the time I turn round you'll be dry."] },
      { when: "glided", says: ["You came past me, going down.", "Nobody told me there was a down."] },
      { when: "reached-top", says: ["You've seen the top. Don't say a word.", "I can see it in your visor."] },
      { when: "reached-top", times: 2, says: ["You've been up twice since breakfast.", "I'm not upset. I packed a flag."] },
      { when: "crack", says: ["I've been climbing since the 28th of December.", "I can't find a 27th."] },
      { when: "crack", says: ["I went all the way into my shell once.", "There's no inside. I came out and said nothing."] },
      { when: "crack", says: ["I know the day I get there. It's a Wednesday.", "Nobody's written the Thursday."] },
      { when: "crack", says: ["I don't climb. I've watched myself, and I don't.", "I'm just higher up whenever somebody looks."] },
      { when: "came-back", says: ["You were gone. I didn't notice.", "That's the part I keep thinking about."] },
      { when: "stared", says: ["Did I miss it.", "I was still on my way round."] },
      { when: "at-the-top", says: ["Oh.", "It's quite windy."] },
      { when: "at-the-top", says: ["The bird takes the stairs too, it turns out.", "We don't talk about it."] },
    ],
  },
}

/** What the buttons say. */
export const talkTo = (id: FolkId) => `Talk to ${FOLK[id].name}`
export const TALK_WORDS = { more: "Go on", done: "Bye for now" }
