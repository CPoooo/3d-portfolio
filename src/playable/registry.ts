import type { ArcadeModule } from "./contract"

/**
 * Projects a visitor can try, by project slug. Reading this file loads nothing:
 * a project's code is fetched when `load` is called, on the first "Try it".
 */
const playables: Record<string, () => Promise<ArcadeModule>> = {
  "typesafe-todo-api": () => import("./todo-api").then((m) => m.todoApi),
}

/** How to load a project's playable, or undefined if it has none. */
export function getPlayable(slug: string): (() => Promise<ArcadeModule>) | undefined {
  return Object.hasOwn(playables, slug) ? playables[slug] : undefined
}
