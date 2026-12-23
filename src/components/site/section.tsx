import { cn } from "@/lib/utils"

/** One part of the page, laid on the flat sky with nothing behind its words. */
export function Section({ id, title, action, children }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-4xl scroll-mt-20 px-4 pt-14 md:px-8 md:pt-20">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:mb-7">
        <h2 className="font-heading text-3xl tracking-[-0.02em] md:text-[2.5rem]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A sheet of plain white card. */
export const sheet = "rounded-lg bg-card shadow-[2px_4px_0_rgb(31_51_80/0.14)]"

export function Card({ className, ...rest }: React.ComponentProps<"div">) {
  return <div className={cn(sheet, "px-5 py-6 md:px-8 md:py-8", className)} {...rest} />
}
