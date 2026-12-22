"use client"

import { useId, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react"

import { handle, initialState, YOU, type ApiResult, type ApiState } from "./api"
import { pathOf, PRESETS, type Draft } from "./presets"
import { CREATE_SIGN, litRules, UPDATE_SIGN, type Piece } from "./sign"
import { Clouds, Road } from "./road"

type Sent = { run: number; method: Draft["method"]; path: string; result: ApiResult }

export function Panel() {
  const [api, setApi] = useState<ApiState>(initialState)
  const [draft, setDraft] = useState<Draft>(PRESETS[0].draft)
  const [sent, setSent] = useState<Sent | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const bodyLabel = useId()

  function send(next: Draft) {
    const path = pathOf(next)
    const result = handle(api, { method: next.method, path, body: next.body, at: new Date().toISOString() })
    setDraft(next)
    setApi(result.state)
    setSent({ run: (sent?.run ?? 0) + 1, method: next.method, path, result })
    // On a phone the editor can be below the gate, and the gate is where it happens.
    top.current?.scrollIntoView({ block: "nearest" })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    send(draft)
  }

  function onBodyKey(event: KeyboardEvent) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      send(draft)
    }
  }

  function onBody(event: ChangeEvent<HTMLTextAreaElement>) {
    const box = event.target
    // Phones turn a typed " into a curly one, which JSON doesn't allow. Same length, so the caret can stay.
    const body = box.value.replace(/[“”„]/g, '"')
    if (body !== box.value) {
      const caret = box.selectionStart
      box.value = body
      box.setSelectionRange(caret, caret)
    }
    setDraft({ ...draft, body })
  }

  const method = sent?.method ?? draft.method

  return (
    <div className="page">
      <div className="stage" ref={top}>
        <div className="sky">
          <Clouds />
          <Sign name="CreateTodoPayload" about="the rules for a new todo" pieces={CREATE_SIGN} up={method === "POST"} sent={sent} />
          <Sign name="UpdateTodoPayload" about="the rules for a change" pieces={UPDATE_SIGN} up={method === "PATCH"} sent={sent} />
        </div>
        <Road run={sent?.run ?? 0} stage={sent?.result.stage} status={sent?.result.status} />
        <div className="verdict" role="status">
          {sent ? (
            <p key={sent.run} data-ok={sent.result.status < 400 || undefined}>
              <b>
                {sent.result.status} {STATUS_TEXT[sent.result.status]}.
              </b>{" "}
              {EXPLAIN[sent.result.stage]}
            </p>
          ) : (
            <p>Nothing sent yet. Pick a request and watch it fly.</p>
          )}
        </div>
      </div>

      <div className="columns">
        <section className="ask" aria-labelledby={`${bodyLabel}-ask`}>
          <h3 id={`${bodyLabel}-ask`}>Throw a request at it</h3>
          <div className="presets">
            {PRESETS.map((preset) => (
              <button type="button" key={preset.label} onClick={() => send(preset.draft)}>
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={submit}>
            <fieldset>
              <legend>Or write your own</legend>
              <label className="route">
                <input
                  type="radio"
                  name="method"
                  checked={draft.method === "POST"}
                  onChange={() => setDraft({ ...draft, method: "POST" })}
                />
                <span>
                  <b>POST</b> /todos
                </span>
              </label>
              <label className="route">
                <input
                  type="radio"
                  name="method"
                  checked={draft.method === "PATCH"}
                  onChange={() => setDraft({ ...draft, method: "PATCH" })}
                />
                <span>
                  <b>PATCH</b> /todos/
                </span>
              </label>
              <input
                className="id"
                aria-label="Todo id"
                value={draft.id}
                maxLength={3}
                required={draft.method === "PATCH"}
                autoComplete="off"
                autoCapitalize="off"
                onChange={(e) => setDraft({ ...draft, method: "PATCH", id: e.target.value.replace(/[^a-z0-9]/gi, "") })}
              />
            </fieldset>
            <label className="body-label" htmlFor={bodyLabel}>
              Body
            </label>
            <textarea
              id={bodyLabel}
              rows={2}
              maxLength={2000}
              value={draft.body}
              onChange={onBody}
              onKeyDown={onBodyKey}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
            />
            <button className="send" type="submit">
              Send it
            </button>
          </form>
        </section>

        <section className="reply" aria-labelledby={`${bodyLabel}-reply`}>
          <h3 id={`${bodyLabel}-reply`}>The answer</h3>
          {sent ? <Answer key={sent.run} sent={sent} /> : <p className="quiet">It shows up here, exactly as the API sends it.</p>}
        </section>

        <section className="store" aria-labelledby={`${bodyLabel}-store`}>
          <h3 id={`${bodyLabel}-store`}>The pretend database</h3>
          <ul>
            {api.todos.map((todo) => (
              <li key={todo.id} data-new={landed(sent) === todo.id || undefined} data-theirs={todo.userId !== YOU || undefined}>
                <span className="number">{todo.id}</span>
                {todo.userId === YOU ? (
                  <span className="title">{todo.title}</span>
                ) : (
                  <span className="title">belongs to someone else</span>
                )}
                {todo.userId === YOU && <span className="state">{todo.completed ? "done" : "to do"}</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="truth">
        These are the project&apos;s real validation rules, running in your browser. The database is a pretend one that
        forgets when you close this.
      </p>
    </div>
  )
}

/** Both signs are always there, one hidden, so the taller one sets the height and the buttons never move. */
function Sign(props: { name: string; about: string; pieces: Piece[]; up: boolean; sent: Sent | null }) {
  const lit = litRules(props.up && props.sent ? props.sent.result.issues : [])
  return (
    <div className="sign" data-up={props.up || undefined} aria-hidden={!props.up}>
      <p>
        <code>{props.name}</code> {props.about}
      </p>
      <pre key={props.sent?.run}>
        <code>
          {props.pieces.map((piece, i) =>
            piece.rule && lit.has(piece.rule) ? <mark key={i}>{piece.code}</mark> : <span key={i}>{piece.code}</span>
          )}
        </code>
      </pre>
    </div>
  )
}

/** The id of the todo the last request made or changed. */
function landed(sent: Sent | null): number | undefined {
  if (sent?.result.stage !== "done") return undefined
  return (sent.result.body as { todo: { id: number } }).todo.id
}

function Answer({ sent }: { sent: Sent }) {
  const { status, body, issues } = sent.result
  return (
    <div className="answer" data-ok={status < 400 || undefined}>
      <p className="status">
        <b>{status}</b> {STATUS_TEXT[status]}
        <span>
          {sent.method} {sent.path}
        </span>
      </p>
      {body !== undefined ? (
        <pre>{JSON.stringify(body, null, 2)}</pre>
      ) : (
        <p>Express answers this one itself, with an HTML error page instead of the API&apos;s JSON.</p>
      )}
      {issues.length > 0 && (
        <>
          <h4>What the rule saw</h4>
          <ul className="issues">
            {issues.map((issue, i) => (
              <li key={i}>
                <code>{issue.path.join(".") || "body"}</code> {issue.message}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  400: "Bad Request",
  404: "Not Found",
  500: "Internal Server Error",
}

const EXPLAIN: Record<ApiResult["stage"], string> = {
  json: "That isn't JSON, so the rules never ran.",
  route: "The API has no such address.",
  id: "The id isn't a number, so the rules never ran.",
  rules: "Bounced. The rule that stopped it is lit up.",
  database: "The database can't store an id that big.",
  lookup: "Past the rules, but you have no such todo.",
  done: "Through the gate and into the list.",
}
