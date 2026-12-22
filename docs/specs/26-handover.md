# 26 · Handover: the history and photos (part B)

Branch `build/26b-history`, started before part A so the two could run at once. Row 4b rebases it, fills the one gap, and merges it. Then this file goes.

## What is here

| File | What it holds |
| --- | --- |
| `src/content/history.ts` | the ten stops, their titles, retold decisions and photo descriptions, the page's fixed lines, and Cameron's three (D31) |
| `scripts/history.mjs` → `history.generated.json` | date, author, message and line counts of each stop, from git |
| `scripts/photos.mjs` → `public/history/` | builds each old commit again and photographs it |
| `tests/unit/history.test.ts` | runs the script again and compares, asks git the same facts another way, and checks the words and photos |

## Add a stop

Once the commit is on main, add it to the end of `stopNotes` in `src/content/history.ts`, then:

```
PW_CHROMIUM_PATH=/tmp/chromium node scripts/photos.mjs && node scripts/history.mjs
```

`photos.mjs` takes only the missing photos. A photo of the world takes about four minutes without a graphics card. Look at each one before you commit it. The camera (`e5e6516`) was added this way. The arcade and the lever are still to come.

## Left for row 4b: the parts

`parts` is empty at every stop. In `scripts/history.mjs`, `partsFirstSeenIn` is the gap. Once `src/content/parts.ts` exists, import `parts` from it and put this in the gap's place. `stopFor` was tried on the real history with five proofs: clouds, sea and house land on `3633d2f`, the map on `129f66b`, and a text that never appears on no stop.

```js
/** The stop a part arrived at, or nothing if it is newer than the newest stop. */
function stopFor({ path, text }, commits) {
  const [first] = git("log", "--reverse", "--format=%H", `-S${text}`, commits.at(-1), "--", path).split("\n")
  // Most commits aren't stops. A part made in between belongs to the next stop.
  return first && commits.find((commit) => git("merge-base", first, commit) === first)
}
const partsFirstSeenIn = (commit, commits) =>
  parts.filter((part) => stopFor(part.proof, commits) === commit).map((part) => part.id)
```

Then test that every part has a stop or is newer than the newest one, and that `allAtOnce` is still true at `islandCommit`.

## Left for the safety net (files it holds)

- **`check.yml`, job `code`:** add `with: fetch-depth: 0` to the checkout. Without it the history test fails, on purpose, with a message that says so.
- **`package.json`:** `photos.mjs` imports `sharp`, which is only here because Next.js brings it. Add it as a development dependency, or `npm run unused` will report it. Two scripts would be handy: `"history": "node scripts/history.mjs"` and `"photos": "node scripts/photos.mjs"`.

## Different from the spec, and why

- **`35d286e` has no photo.** That commit doesn't build: it leaves out a prop that `2913653` adds. Both went live in the same release, so the next photo shows its look, and `noPhoto` says so.
- **`cd40c48` is photographed after walking to the printer** (`visit`), because standing still shows nothing of what it added.
- **`202ae1c` is photographed as a touch screen,** because the joystick only shows on one. `7f41c6e` is a photo of the loading screen, because that is what it added.
- **A decision is an id and a sentence,** not only an id. The sentence has to live somewhere, and `src/content` is where words go. A photo also has a description, for screen readers.

## For part C

- **Dates.** `date` is what git holds, with its own time zone. Commits made after 5 PM in Phoenix already carry the next day's date in UTC. Pick one time zone for the card and the page, or today's last stops will say December 23.
- **Cameron's job.** Nothing at the lever says more about it than the employer's name. The ballpark photo shows his title and employer. Check every new photo for this.
- **Old lines in the photos.** They show what the site said then: "Open to full-time roles" and "10 projects, 3 live" on the first site, and the Axum Todo API until D29 took it off. The caption says the photo is from that day. Spec 28 decides whether that is enough.
