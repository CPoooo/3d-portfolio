import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** The website's buttons: a piece of card, big enough for a thumb. */
export function paperButton(kind: "main" | "plain" = "plain", className?: string) {
  return buttonVariants({
    variant: kind === "main" ? "default" : "outline",
    className: cn(
      "h-11 gap-2 rounded-lg px-3.5 text-[15px] font-semibold shadow-[1px_2px_0_rgb(31_51_80/0.22)]",
      kind === "main" ? "hover:bg-[#ff9d5c]" : "border-input/50",
      className
    ),
  })
}
