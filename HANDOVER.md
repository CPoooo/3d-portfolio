# Handover: the Todo API you can play with (spec 27, row 6b)

Delete this file before merging.

## What works

`src/playable/` holds the whole panel. It is a normal arcade module (`contract: 1`, `mount(el, host)`), so spec 21's frame can hold it with no adapter: its own shadow root, its own styles, any element of definite height. The registry gives you the loader for a project's slug, or `undefined`.

## To connect it

1. `src/playable/contract.ts` repeats the frame's types. Once `src/arcade/contract.ts` is on main, delete it and import from there (three files import it: `registry.ts`, `todo-api/index.tsx`, `tests/playable/main.ts`).
2. In `place-card.tsx`, as the first action:
   ```tsx
   const load = getPlayable(place.id.replace(/^project-/, "")) // from "@/playable/registry"
   {load && <button onClick={() => openInFrame(load)}>Try it</button>}
   ```
   `openInFrame` stands for however the arcade's frame opens a module. Its title is `meta.title`.
3. The same button on the project's page. That page is a server component, so make a small `"use client"` button that takes the slug, calls `getPlayable(slug)` itself and shows nothing when there is none. Don't import the registry from a server component.
4. Move `tests/playable/todo-api.spec.ts` to `tests/e2e/`. Only `openPanel()` changes: open the card and press "Try it". `#game` in the markup test and `reopen` in the last-but-one test belong to the test page, so point them at the frame. Then delete the rest of `tests/playable/`.
5. `budgets.json`: 0 KB before opening, 40 KB after.

To look at it alone: `npx vite --config tests/playable/vite.config.ts`, then port 3200.
Its browser tests: `npx playwright test --config tests/playable/playwright.config.ts`.

## The spec's checks

- [x] Every kind of bad body gets the original's status and body. 53 requests, including the validation cases from the project's own tests. The expected answers were recorded by running the project's own Express app, handlers and Zod at the commit in `SOURCE.json`, with only the database replaced (`tests/unit/playable/original/record.test.ts.txt`).
- [x] The copied rules match the saved original word for word, and both name the commit. The sign over the gate is checked against it too.
- [ ] Browser: refused, fixed, lands. Proven on Android and desktop by touch, mouse and keyboard, on the test page. **Not run on Safari's engine**, which can't be downloaded in the build workspace. GitHub runs it once the test is in `tests/e2e/`.
- [x] Typed text is only ever text.
- [x] Size, measured in a production build with a throwaway route: 0 KB before opening, 38.0 KB after (React is already on the page). Zod is most of it, so there is little room left. `npm run budget` doesn't exist yet.

Also checked: axe finds no violations at 320, 390, 844 and 1440 px, but couldn't judge contrast on the few code pieces that overlap the lit one. No sideways scroll at 320 px, targets 44 px or more, still with reduced motion, and five opens and closes without an error.

## Good to know

- Only the four rules are copied. The Todo API repo was still private on Dec 22, 2026, so nothing else of its code is here. Cameron said they will make it public.
- `zod` was already in the lock file through another package, so only its line in `package.json` is new. The project's own lock has Zod 4.4.3 and ours 4.6.7. The recorded answers prove they word these errors alike.
- `api.ts` also answers `/auth/login` and `/auth/register`, because the spec asks for every handler to be tested. The panel doesn't offer them, so nobody is invited to type a password.
- Three things are read from the project's code and not run against a real Postgres: the columns in a returned todo, the 500 for an id too big for the column, and the 500 for a title with a zero character in it.
- `projects.ts` says "Zod validation on every body, param and query". The code validates bodies with Zod. Ids go through `Number()` and `isNaN`, and queries are read as they come. Row 10 (true words) should fix that line.
- `api.ts` and the sign import nothing from the world. The panel takes its colours from `components/world/palette.ts`, which has no three.js in it.
