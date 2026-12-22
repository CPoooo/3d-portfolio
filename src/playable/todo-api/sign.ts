import type { z } from "zod"

/**
 * The rules as the sign over the gate shows them: the original code, cut into pieces so the
 * piece that refused a request can light up. A test checks that the pieces join up to the original.
 */

type Rule = "body" | "title:type" | "title:min" | "completed:type" | "refine"
export type Piece = { code: string; rule?: Rule }

export const CREATE_SIGN: Piece[] = [
  { code: "z.object({", rule: "body" },
  { code: "\n  title: " },
  { code: "z.string()", rule: "title:type" },
  { code: ".trim()" },
  { code: ".min(1)", rule: "title:min" },
  { code: ",\n})" },
]

export const UPDATE_SIGN: Piece[] = [
  { code: "z.object({", rule: "body" },
  { code: "\n  title: " },
  { code: "z.string()", rule: "title:type" },
  { code: ".trim()" },
  { code: ".min(1)", rule: "title:min" },
  { code: ".optional(),\n  completed: " },
  { code: "z.boolean()", rule: "completed:type" },
  { code: ".optional(),\n})" },
  { code: ".refine((data) => data.title !== undefined || data.completed !== undefined, {", rule: "refine" },
  { code: '\n  message: "At least one field (title or completed) must be provided",\n})' },
]

/** Which pieces of the sign an answer from Zod points at. */
export function litRules(issues: z.core.$ZodIssue[]): Set<Rule> {
  const lit = new Set<Rule>()
  for (const issue of issues) {
    const field = issue.path[0]
    if (issue.code === "custom") lit.add("refine")
    else if (field === undefined) lit.add("body")
    else if (field === "completed") lit.add("completed:type")
    else if (field === "title") lit.add(issue.code === "too_small" ? "title:min" : "title:type")
  }
  return lit
}
