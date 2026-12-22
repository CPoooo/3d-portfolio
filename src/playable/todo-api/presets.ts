export type Draft = { method: "POST" | "PATCH"; id: string; body: string }

/** Ready-made requests, so nobody has to type. Todo 1 is the visitor's, todo 2 is someone else's. */
export const PRESETS: { label: string; draft: Draft }[] = [
  { label: "A good todo", draft: { method: "POST", id: "1", body: '{ "title": "Feed the cactus" }' } },
  { label: "An empty title", draft: { method: "POST", id: "1", body: '{ "title": "" }' } },
  { label: "Only spaces", draft: { method: "POST", id: "1", body: '{ "title": "   " }' } },
  { label: "Nothing to update", draft: { method: "PATCH", id: "1", body: "{}" } },
  { label: "Someone else's todo", draft: { method: "PATCH", id: "2", body: '{ "completed": true }' } },
]

export function pathOf(draft: Draft): string {
  return draft.method === "POST" ? "/todos" : `/todos/${draft.id}`
}
