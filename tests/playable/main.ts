import type { ArcadeHandle } from "@/playable/contract"
import { getPlayable } from "@/playable/registry"

const el = document.querySelector<HTMLElement>("#game")!
const loaded = await getPlayable("typesafe-todo-api")!()
document.querySelector("h2")!.textContent = loaded.meta.title

const open = () =>
  loaded.mount(el, {
    sound: false,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    storagePrefix: "cp-arcade:typesafe-todo-api:",
    exit() {},
  })

let handle: ArcadeHandle | null = open()
document.querySelector("header button")!.addEventListener("click", () => {
  handle?.destroy()
  handle = null
})
Object.assign(window, { reopen: () => (handle = open()), pause: (p: boolean) => handle?.setPaused(p) })
