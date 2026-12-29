import type { LucideIcon } from "lucide-react"

/** The world's one round button at the bottom of the screen. Give it a new `key` for each offer, so the pressed one lets go of the focus and the arrow keys work again. */
export function PromptButton({ label, Icon, act, urgent = false, className = "" }: { label: string; Icon: LucideIcon; act: () => void; urgent?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={act}
      className={`pointer-events-auto mx-3 flex min-h-14 animate-in items-center gap-3 rounded-full py-2 pr-6 pl-2 text-left text-base font-semibold shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 duration-200 zoom-in-95 fade-in-0 active:scale-95 ${urgent ? "scale-110 bg-[#ffd35c]" : "bg-white"} ${className}`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-full text-white ${urgent ? "bg-[#c2410c]" : "bg-[oklch(0.62_0.17_250)]"}`}>
        <Icon className="size-5" />
      </span>
      {label}
      <kbd className="ml-1 hidden rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] font-medium text-black/50 sm:inline">E</kbd>
    </button>
  )
}
