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

/**
 * Phones turn a typed " into a curly one, which JSON doesn't allow. Straighten them only when that
 * makes a broken body whole, so curly quotes inside a title stay as they are.
 */
export function straightQuotes(body: string): string {
  const straight = body.replace(/[“”„]/g, '"')
  return !parses(body) && parses(straight) ? straight : body
}

function parses(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}
