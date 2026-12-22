import { useId } from "react"
import { cn } from "@/lib/utils"

/**
 * Guilloche fine-lines (Direction B motif 1): the engraved rosette / wave of
 * banknotes and cheques. Server component, `aria-hidden`, strokes in
 * `currentColor` (set the colour + opacity with a text class, e.g.
 * `text-primary/[0.07]` on paper or `text-white/[0.08]` on navy).
 * Paths are generated once at module load; nothing animates. Never mirrored.
 */

const R = 200

/**
 * Concentric rosette: r(t) = R·(r + (1−r)·½·(1 + cos(k·t + φ))), 24 curves with
 * a phase shift per line. A phase shift is a rotation, so ONE path is drawn and
 * reused 24 times with <use> (keeps the HTML small).
 */
const K = 11
const ROSETTE_LINES = 24
function rosettePath(r = 0.34): string {
  let d = ""
  for (let step = 0; step <= 360; step++) {
    const t = (step * Math.PI) / 180
    const rad = R * (r + (1 - r) * 0.5 * (1 + Math.cos(K * t)))
    d += (step === 0 ? "M" : "L") + (R + rad * Math.cos(t)).toFixed(1) + " " + (R + rad * Math.sin(t)).toFixed(1)
  }
  return d + "Z"
}
/** The 24 copies are spread evenly across one lobe (360°/k), which gives the interleaved engraved mesh. */
const ROSETTE_TURNS = Array.from({ length: ROSETTE_LINES }, (_, i) => -(i / ROSETTE_LINES) * (360 / K))

const W = 800
const H = 120

/** 8 phase-shifted sine lines across a strip. */
function wavePaths(lines = 8): string[] {
  return Array.from({ length: lines }, (_, i) => {
    const ph = (i / lines) * Math.PI
    const amp = 18 + i * 2.5
    let d = ""
    for (let x = 0; x <= W; x += 10) {
      const y = H / 2 + amp * Math.sin((x / W) * Math.PI * 6 + ph) * Math.cos((x / W) * Math.PI * 1.5 - ph / 2)
      d += (x === 0 ? "M" : "L") + x + " " + y.toFixed(1)
    }
    return d
  })
}

const ROSETTE = rosettePath()
const WAVE = wavePaths()

export function Guilloche({
  variant = "rosette",
  className,
  masked = variant === "rosette",
}: {
  variant?: "rosette" | "wave"
  className?: string
  /** Radial fade at the edges and the centre (default for the rosette), so the hole never reads as a solid disc. */
  masked?: boolean
}) {
  const rosette = variant === "rosette"
  const id = `gl${useId().replace(/:/g, "")}`
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={rosette ? `0 0 ${R * 2} ${R * 2}` : `0 0 ${W} ${H}`}
      preserveAspectRatio={rosette ? "xMidYMid meet" : "none"}
      className={cn("pointer-events-none select-none", className)}
      style={masked ? { maskImage: "radial-gradient(closest-side, transparent 32%, #000 58%, transparent)", WebkitMaskImage: "radial-gradient(closest-side, transparent 32%, #000 58%, transparent)" } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth={0.75}
    >
      {rosette ? (
        <>
          <defs>
            <path id={id} d={ROSETTE} vectorEffect="non-scaling-stroke" />
          </defs>
          {ROSETTE_TURNS.map((deg, i) => (
            <use key={i} href={`#${id}`} transform={`rotate(${deg.toFixed(2)} ${R} ${R})`} />
          ))}
        </>
      ) : (
        WAVE.map((d, i) => <path key={i} d={d} vectorEffect="non-scaling-stroke" />)
      )}
    </svg>
  )
}
