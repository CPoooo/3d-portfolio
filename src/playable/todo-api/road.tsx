import { PALETTE as C } from "@/components/world/palette"

import type { Stage } from "./api"

/** Where the envelope ends up. Everything that isn't here stops at the gate. */
const WAY: Partial<Record<Stage, "through" | "back">> = { done: "through", lookup: "back", database: "back" }

/**
 * The road under the sign: an envelope flies to the gate, then on to the list or back.
 * All of it is CSS, started again by `key`, so nothing waits on a timer.
 */
export function Road({ run, stage, status }: { run: number; stage?: Stage; status?: number }) {
  const way = stage && (WAY[stage] ?? "bounce")
  return (
    <div className="road" data-way={way} aria-hidden>
      <svg className="hills" viewBox="0 0 400 100" preserveAspectRatio="none">
        <path d="M0 62 Q50 34 108 56 T220 50 T320 52 T400 42 V100 H0Z" fill={C.grassLight} />
        <path d="M0 74 Q90 60 200 72 T400 68 V100 H0Z" fill={C.grass} />
        <path d="M0 86 H400 V100 H0Z" fill={C.path} />
        <path d="M0 86 H400 V88 H0Z" fill={C.pathEdge} />
      </svg>

      <svg className="post" viewBox="0 0 48 72">
        <path d="M20 34 H28 V72 H20Z" fill={C.bark} />
        <path d="M5 16 Q5 4 17 4 H33 Q44 4 44 16 V38 H5Z" fill={C.white} />
        <path d="M9 17 Q9 8 17 8 H31 Q40 8 40 17 V34 H9Z" fill={C.skyTop} />
        <path d="M16 19 H33 V23 H16Z" fill={C.visor} />
      </svg>

      <svg className="gate" viewBox="0 0 72 84" key={`gate-${run}`}>
        <path d="M6 2 H16 V84 H6Z M56 2 H66 V84 H56Z" fill={C.bark} />
        <path d="M6 2 H9 V84 H6Z M56 2 H59 V84 H56Z" fill={C.mesaLight} />
        <g className="arm">
          <path d="M6 44 H68 V56 H6Z" fill={C.white} />
          <path d="M14 44 H24 L18 56 H8Z M34 44 H44 L38 56 H28Z M54 44 H64 L58 56 H48Z" fill={C.mesa} />
        </g>
      </svg>

      <svg className="house" viewBox="0 0 84 80">
        <path d="M12 38 L42 14 L72 38 V80 H12Z" fill={C.white} />
        <path d="M2 38 L42 5 L82 38 L76 45 L42 17 L8 45Z" fill={C.mesa} />
        <path d="M22 44 H62 V80 H22Z" fill={C.visor} />
        <path d="M28 51 H56 V56 H28Z M28 61 H56 V66 H28Z M28 71 H56 V76 H28Z" fill={C.skyMid} />
      </svg>

      {stage && (
        <div className="letter" key={run}>
          <svg viewBox="0 0 52 36">
            <path d="M1 2 L51 1 L50 35 L2 34Z" fill={C.white} />
            <path d="M1 2 L26 21 L51 1" fill="none" stroke={C.cloudShade} strokeWidth="3" />
          </svg>
          <b>{status}</b>
        </div>
      )}
    </div>
  )
}

export function Clouds() {
  const cloud = "M8 33 Q0 20 14 17 Q18 2 36 8 Q50 -3 62 11 Q80 8 82 22 Q90 26 84 33Z"
  return (
    <svg className="clouds" viewBox="0 0 340 60" aria-hidden>
      <path d={cloud} transform="translate(34 14)" fill={C.cloudShade} />
      <path d={cloud} transform="translate(30 10)" fill={C.cloud} />
      <path d={cloud} transform="translate(232 6) scale(0.7)" fill={C.cloudShade} />
      <path d={cloud} transform="translate(229 3) scale(0.7)" fill={C.cloud} />
    </svg>
  )
}
