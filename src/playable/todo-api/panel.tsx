import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react"

import { handle, initialState, YOU, type ApiResult, type ApiState } from "./api"
import { pathOf, PRESETS, straightQuotes, type Draft } from "./presets"
import { CREATE_SIGN, litRules, UPDATE_SIGN, type Piece } from "./sign"
import { Clouds, Road } from "./road"

type Sent = { run: number; method: Draft["method"]; path: string; result: ApiResult }

export function Panel() {
  const [api, setApi] = useState<ApiState>(initialState)
  const [draft, setDraft] = useState<Draft>(PRESETS[0].draft)
  const [sent, setSent] = useState<Sent | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const bodyLabel = useId()

  function send(asTyped: Draft) {
    const next = { ...asTyped, body: straightQuotes(asTyped.body) }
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

  return (
    <div className="page">
      <div className="stage" ref={top}>
        <div className="sky">
          <Clouds />
          <Sign name="CreateTodoPayload" about="the rules for a new todo" pieces={CREATE_SIGN} method="POST" up={draft.method} sent={sent} />
          <Sign name="UpdateTodoPayload" about="the rules for a change" pieces={UPDATE_SIGN} method="PATCH" up={draft.method} sent={sent} />
        </div>
        <Road run={sent?.run ?? 0} stage={sent?.result.stage} status={sent?.result.status} />
        <div className="verdict" role="status">
          {sent ? (
            <p key={sent.run} data-ok={sent.result.status < 400 || undefined}>
              <b>
                {sent.result.status} {STATUS_TEXT[sent.result.status]}.
              </b>{" "}
              {EXPLAIN[sent.result.stage]}
              {/* The sign shows which rule. A screen reader hears it. */}
              <span className="heard">{sent.result.issues.map((issue) => ` ${where(issue)}: ${issue.message}.`)}</span>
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
        </section>

        <section className="reply" aria-labelledby={`${bodyLabel}-reply`}>
          <h3 id={`${bodyLabel}-reply`}>The answer</h3>
          {sent ? <Answer key={sent.run} sent={sent} /> : <p className="quiet">It shows up here, exactly as the API sends it.</p>}
        </section>

        <section className="own" aria-labelledby={`${bodyLabel}-own`}>
          <h3 id={`${bodyLabel}-own`}>Write your own</h3>
          <form onSubmit={submit}>
            <fieldset>
              <legend className="heard">Method and address</legend>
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
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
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
function Sign(props: {
  name: string
  about: string
  pieces: Piece[]
  method: Draft["method"]
  up: Draft["method"]
  sent: Sent | null
}) {
  const up = props.up === props.method
  const lit = litRules(props.sent?.method === props.method ? props.sent.result.issues : [])
  return (
    <div className="sign" data-up={up || undefined} aria-hidden={!up}>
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
                <code>{where(issue)}</code> {issue.message}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** The field an issue is about, or the body as a whole. */
function where(issue: ApiResult["issues"][number]): string {
  return issue.path.join(".") || "body"
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  400: "Bad Request",
  404: "Not Found",
  500: "Internal Server Error",
}

const EXPLAIN: Record<ApiResult["stage"], string> = {
  json: "Not a JSON object or list, so the rules never ran.",
  route: "The API has no such address.",
  id: "The id isn't a number, so the rules never ran.",
  rules: "Bounced. The rule that stopped it is lit up.",
  database: "Past the rules, but the database refuses it.",
  lookup: "Past the rules, but you have no such todo.",
  done: "Through the gate, and it's in the list.",
}
