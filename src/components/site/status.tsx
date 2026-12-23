import type { ProjectStatus } from "@/content/types"

const tone: Record<ProjectStatus, string> = {
  Live: "bg-[#1f9d55]",
  "In progress": "bg-primary",
  Archived: "bg-input",
}

export function Status({ status }: { status: ProjectStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`size-2 rounded-full ${tone[status]}`} />
      {status}
    </span>
  )
}
