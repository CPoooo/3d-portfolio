import type { z } from "zod"

import { CreateTodoPayload, LoginPayload, RegisterPayload, UpdateTodoPayload } from "./rules"

/**
 * The Typesafe Todo API's handlers, with an array where the database was.
 * The checks, their order, the status codes and the error bodies are the original's:
 * a test compares them with what its own code answered. Pure: no clock, no network, and the state is never changed in place.
 */

/** The visitor is always signed in as this user, so the token check has nothing to do. */
export const YOU = 1

/** One row as the original's schema returns it (src/db/schema.ts), in column order. */
export type Todo = {
  id: number
  userId: number
  title: string
  description: string | null
  completed: boolean
  createdAt: string
  updatedAt: string
}

export type ApiState = { todos: Todo[]; nextId: number; emails: string[] }

export type ApiRequest = {
  method: "GET" | "POST" | "PATCH" | "DELETE"
  path: string
  /** The body as text, sent as application/json. */
  body?: string
  /** When it was sent, as an ISO date. */
  at: string
}

/**
 * How far a request got:
 * - `json`: Express couldn't read the body, so no code of the project's ran
 * - `route`: no such address
 * - `id`: the id in the address isn't a number
 * - `rules`: the project's Zod rules refused the body
 * - `database`: the rules passed, then Postgres refused the query
 * - `lookup`: the rules passed, then the database had no such row for this user
 * - `done`: it worked
 */
export type Stage = "json" | "route" | "id" | "rules" | "database" | "lookup" | "done"

export type ApiResult = {
  state: ApiState
  status: number
  /** Exactly what the handler sends. Undefined when Express answers with its own HTML page instead. */
  body: unknown
  stage: Stage
  /** What Zod found, when `stage` is `rules`. */
  issues: z.core.$ZodIssue[]
}

export function initialState(): ApiState {
  const at = "2026-12-01T09:00:00.000Z"
  const todo = (id: number, userId: number, title: string): Todo => ({
    id,
    userId,
    title,
    description: null,
    completed: false,
    createdAt: at,
    updatedAt: at,
  })
  return { todos: [todo(1, YOU, "Buy milk"), todo(2, YOU + 1, "Not yours")], nextId: 3, emails: [] }
}

export function handle(state: ApiState, req: ApiRequest): ApiResult {
  const answer = (
    stage: Stage,
    status: number,
    body: unknown,
    next: ApiState = state,
    issues: ApiResult["issues"] = []
  ): ApiResult => ({ state: next, status, body, stage, issues })

  const json = readJson(req.body)
  if (!json.ok) return answer("json", 400, undefined)

  const refuse = (error: z.core.$ZodError, message = "Invalid request body") =>
    answer("rules", 400, { error: message }, state, error.issues)

  const auth = /^\/auth\/(login|register)$/.exec(req.path)
  if (auth && req.method === "POST") {
    // The original looks these up in the database. Nobody has an account in this one, and no
    // password is checked or kept, so the tokens are only a stand-in.
    if (auth[1] === "login") {
      const payload = LoginPayload.safeParse(json.value)
      if (!payload.success) return refuse(payload.error)
      return answer("lookup", 401, { error: "Invalid credentials" })
    }
    const payload = RegisterPayload.safeParse(json.value)
    if (!payload.success) return refuse(payload.error)
    if (state.emails.includes(payload.data.email)) {
      return answer("lookup", 409, { error: "An account with that email already exists" })
    }
    return answer("done", 201, { token: "pretend-token" }, { ...state, emails: [...state.emails, payload.data.email] })
  }

  if (req.path === "/todos" && req.method === "GET") {
    const todos = state.todos.filter((t) => t.userId === YOU)
    return answer("done", 200, { todos: todos.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })
  }

  if (req.path === "/todos" && req.method === "POST") {
    const payload = CreateTodoPayload.safeParse(json.value)
    if (!payload.success) return refuse(payload.error)
    if (!storable(payload.data.title)) return answer("database", 500, { error: "Internal server error" })
    const todo: Todo = {
      id: state.nextId,
      userId: YOU,
      title: payload.data.title,
      description: null,
      completed: false,
      createdAt: req.at,
      updatedAt: req.at,
    }
    return answer("done", 201, { todo }, { ...state, todos: [...state.todos, todo], nextId: state.nextId + 1 })
  }

  const one = /^\/todos\/([^/]+)$/.exec(req.path)
  if (!one || req.method === "POST") return answer("route", 404, undefined)

  const todoId = Number(one[1])
  if (isNaN(todoId)) return answer("id", 400, { error: "Invalid todo id" })

  let changes: Partial<Pick<Todo, "title" | "completed">> = {}
  if (req.method === "PATCH") {
    const payload = UpdateTodoPayload.safeParse(json.value)
    // This handler, unlike the others, sends Zod's whole message back.
    if (!payload.success) return refuse(payload.error, payload.error.message)
    changes = payload.data
  }

  // Postgres refuses an id that doesn't fit the column's type, and the handler's catch answers.
  if (!Number.isInteger(todoId) || Math.abs(todoId) > 2 ** 31 - 1) {
    return answer("database", 500, { error: "Internal server error" })
  }

  const found = state.todos.find((t) => t.id === todoId && t.userId === YOU)
  if (!found) return answer("lookup", 404, { error: "Todo not found" })

  if (req.method === "GET") return answer("done", 200, { todo: found })
  if (req.method === "DELETE") {
    const todos = state.todos.filter((t) => t !== found)
    return answer("done", 200, { message: "Todo deleted successfully" }, { ...state, todos })
  }
  if (!storable(changes.title)) return answer("database", 500, { error: "Internal server error" })
  const todo: Todo = { ...found, ...changes, updatedAt: req.at }
  return answer("done", 200, { todo }, { ...state, todos: state.todos.map((t) => (t === found ? todo : t)) })
}

/** Postgres text can hold anything but the zero character, which JSON can spell as \u0000. */
function storable(title = ""): boolean {
  return !title.includes("\0")
}

/** What `express.json()` does with a body: empty means `{}`, and only an object or a list is accepted. */
function readJson(text = ""): { ok: true; value: unknown } | { ok: false } {
  if (text === "") return { ok: true, value: {} }
  if (!/^[ \t\n\r]*[{[]/.test(text)) return { ok: false }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
}
