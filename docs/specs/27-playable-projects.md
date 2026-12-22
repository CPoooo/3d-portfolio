# 27 · Projects you can play with

## Outcome

At the Typesafe Todo API's place, you don't read that it validates requests. You throw it a bad one and watch it bounce. Approved in D23. One project for Version 1, done well. The pattern must fit the next one.

## The honest way to do it

The project is a server with a database and isn't deployed, so there is no live API to call. Running a pretend one and calling it real would break rule 1. What can really run in the browser is the part worth showing: **the project's own validation rules**, the same Zod definitions, copied from its code.

- From `CPoooo/typesafe-todo-api`, `src/handlers/todoHandlers.ts` and `src/handlers/authHandlers.ts`: `CreateTodoPayload`, `UpdateTodoPayload`, `LoginPayload`, `RegisterPayload`, and the exact status codes and error bodies each handler answers with.
- Keep the copy in `src/playable/todo-api/rules.ts`, with `SOURCE.json` holding the repo, commit and line ranges. A test compares the copy with a saved excerpt of the original.
- The panel says plainly: "These are the project's real validation rules, running in your browser. The database is a pretend one that forgets when you close this."

## The design

```
src/playable/registry.ts          project slug → how to load it. place-card.tsx reads only this
src/playable/todo-api/rules.ts    the copied definitions
src/playable/todo-api/api.ts      pure: (state, request) → { state, status, body }. No clock, no network
src/playable/todo-api/panel.tsx   the panel, inside the arcade's frame (spec 21 part A)
```

- The card gets a "Try it" button as its first action. It opens the frame. Nothing loads before that.
- Left: a method and path, and a body you can edit. Right: the answer, with its status.
- Five ready-made requests, so nobody needs to type: a good todo, an empty title, a title that is only spaces, an update with nothing in it, and someone else's todo.
- A request visibly flies to a gate. A good one goes through and lands in the list. A bad one bounces off, and the rule that stopped it lights up. The bounce is a CSS animation, off with reduced motion.
- Answer with exactly what the handler returns. A bad create really answers `400 {"error":"Invalid request body"}`, without saying which field. Show that as it is, then show Zod's own detail beside it, labelled "what the rule saw".

**Demo only what the code does.** Request bodies go through Zod. The id in the address is checked with `Number()` and `isNaN`, and the query filters are read as they come. So the panel is about bodies.

## Must stay true

- `zod` is a new dependency that only this panel loads. With it, the panel stays at 40 KB or less. If it doesn't fit, use `zod/mini` only if the definitions still behave the same, and prove that with the tests.
- Works in website mode too: the project's page gets the same button.

Look changes: the card for the Todo API, and its project page.

## Checks

- [ ] Unit: for each handler, each kind of bad body gives the status and body in the original code. Use the cases from the project's own tests (`__tests__/todo.test.ts`, `auth.test.ts`) that concern validation.
- [ ] Unit: the copied rules match the saved excerpt, and the excerpt names its commit.
- [ ] Browser: open the card, send a bad request, see it refused, fix it, and see it land. Touch, mouse and keyboard. Android, desktop and Safari's engine.
- [ ] Text a visitor types is only ever shown as text. Try `<img src=x onerror=alert(1)>` as a title.
- [ ] `npm run budget`: 0 KB before opening, 40 KB or less after.

## The next one, if the pattern holds (not Version 1)

Rabbit Holes: its weighted "for you" picks, with sliders for the weights. It goes in the backlog as a bet.

## Out of scope

Calling a real server, login with a real password, and saving anything.
