import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { projects } from "@/content/projects"
import { getPlayable } from "@/playable/registry"
import { handle, initialState, type ApiRequest } from "@/playable/todo-api/api"
import { pathOf, PRESETS, straightQuotes } from "@/playable/todo-api/presets"
import { CREATE_SIGN, litRules, UPDATE_SIGN, type Piece } from "@/playable/todo-api/sign"
import source from "@/playable/todo-api/SOURCE.json"
import answers from "./original/answers.json"
import cases from "./original/cases.json"

/** The rules as they stand in the original project, saved from the commit in SOURCE.json. */
const original = readFileSync(join(__dirname, "original/rules.txt"), "utf8")
/** One definition out of it, from `const` to its closing semicolon. */
const definition = (name: string) => original.slice(original.indexOf(`const ${name} = `)).split("});\n")[0] + "});"
const at = "2026-12-22T12:00:00.000Z"

describe("the copied rules", () => {
  const rules = readFileSync(join(__dirname, "../../../src/playable/todo-api/rules.ts"), "utf8")

  const copied = Object.keys(source.copied)

  it("name the commit they came from", () => {
    expect(source.commit).toMatch(/^[0-9a-f]{40}$/)
    expect(original.split("\n")[0]).toBe(`// ${source.repo} at ${source.commit}`)
  })

  it.each(copied)("%s matches the original word for word", (name) => {
    expect(definition(name)).toMatch(new RegExp(`^const ${name} = z\\.object`))
    expect(rules).toContain(`export ${definition(name)}`)
  })

  it("holds no rule that isn't the original's", () => {
    expect(rules.match(/export const \w+/g)?.length).toBe(copied.length)
  })
})

describe("answers", () => {
  // `answers.json` is what the original project's own code answered. See original/record.test.ts.txt.
  const recorded = answers as Record<string, { status: number; type: string; body?: unknown }>

  it("has a recorded answer for every case", () => {
    expect(Object.keys(recorded).sort()).toEqual(cases.map((c) => c.name).sort())
  })

  it.each(cases as (Omit<ApiRequest, "at"> & { name: string; after?: string })[])("$name", (c) => {
    let state = initialState()
    if (c.after !== undefined) state = handle(state, { ...c, body: c.after, at }).state
    const { status, body } = handle(state, { ...c, at })
    const want = recorded[c.name]
    expect(status).toBe(want.status)
    // Where Express answers with its own HTML page, there is no body of the project's to show.
    if (want.type === "application/json") expect(JSON.stringify(body)).toBe(JSON.stringify(want.body))
    else expect(body).toBeUndefined()
  })

  it("never changes the state it is given", () => {
    const state = initialState()
    const before = structuredClone(state)
    for (const c of cases) handle(state, { ...(c as Omit<ApiRequest, "at">), at })
    expect(state).toEqual(before)
  })

  it("answers an id the database column can't hold the way the handler's catch does", () => {
    const req: ApiRequest = { method: "PATCH", path: "/todos/9e9", body: '{"completed":true}', at }
    expect(handle(initialState(), req)).toMatchObject({ stage: "database", status: 500, body: { error: "Internal server error" } })
  })
})

it.each(["POST /todos", "PATCH /todos/1"])("%s: a character Postgres can't store is the handler's 500", (route) => {
  const [method, path] = route.split(" ") as [ApiRequest["method"], string]
  const result = handle(initialState(), { method, path, body: '{"title":"a\\u0000b"}', at })
  expect(result).toMatchObject({ stage: "database", status: 500, state: initialState() })
})

describe("curly quotes", () => {
  it("are straightened when a phone put them round the JSON", () => {
    expect(straightQuotes("{ “title”: “Curly” }")).toBe('{ "title": "Curly" }')
  })
  it.each(['{ "title": "Read “Dune” tonight" }', "{ “title”: ", '{ "title": 1 }'])("leave %s alone", (body) => {
    expect(straightQuotes(body)).toBe(body)
  })
})

describe("the ready-made requests", () => {
  it.each([
    ["A good todo", "done", 201],
    ["An empty title", "rules", 400],
    ["Only spaces", "rules", 400],
    ["Nothing to update", "rules", 400],
    ["Someone else's todo", "lookup", 404],
  ])("%s ends at %s with %i", (label, stage, status) => {
    const { draft } = PRESETS.find((p) => p.label === label)!
    const result = handle(initialState(), { method: draft.method, path: pathOf(draft), body: draft.body, at })
    expect(result).toMatchObject({ stage, status })
  })
})

describe("the sign", () => {
  const code = (pieces: Piece[]) => pieces.map((p) => p.code).join("")
  const squash = (text: string) => text.replace(/,(?=\s*[})])/g, "").replace(/\s+/g, "")

  it.each([
    ["CreateTodoPayload", CREATE_SIGN],
    ["UpdateTodoPayload", UPDATE_SIGN],
  ])("shows %s as the original wrote it, line breaks aside", (name, pieces) => {
    expect(`${squash(`const ${name} = ${code(pieces)}`)};`).toBe(squash(definition(name)))
  })

  it("lights a piece for everything the rules can refuse", () => {
    const signs = { POST: CREATE_SIGN, PATCH: UPDATE_SIGN } as Record<string, Piece[]>
    let refused = 0
    for (const c of cases as (Omit<ApiRequest, "at"> & { name: string })[]) {
      const result = handle(initialState(), { ...c, at })
      if (result.stage !== "rules" || !c.path.startsWith("/todos")) continue
      refused++
      const lit = litRules(result.issues)
      const shown = signs[c.method].filter((p) => p.rule && lit.has(p.rule))
      expect(shown.length, c.name).toBe(result.issues.length)
    }
    expect(refused).toBeGreaterThan(8)
  })
})

describe("the registry", () => {
  it("knows the project by its slug, and nothing else", () => {
    expect(projects.some((p) => p.slug === "typesafe-todo-api")).toBe(true)
    expect(getPlayable("typesafe-todo-api")).toBeTypeOf("function")
    expect(getPlayable("rabbit-holes")).toBeUndefined()
    expect(getPlayable("constructor")).toBeUndefined()
  })
})
