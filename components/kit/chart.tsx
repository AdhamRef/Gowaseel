"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

export interface BarDatum {
  label: string
  value: number
}

/**
 * Rounded bar chart: muted bars, the active bar in --chart-1 with a light
 * tooltip. Time flows left → right (dir="ltr" plot, like banking and Excel). Hover/focus moves the
 * highlight. Accessible: each bar is a focusable button with a label, and a
 * visually hidden table repeats the data for screen readers.
 */
export function BarChart({
  data,
  format = (n) => String(n),
  initialIndex,
  height = 180,
  caption,
}: {
  data: BarDatum[]
  format?: (n: number) => string
  initialIndex?: number
  height?: number
  caption: string
}) {
  const fallback = initialIndex ?? Math.max(0, data.length - 1)
  const [active, setActive] = useState<number>(fallback)
  const max = Math.max(1, ...data.map((d) => d.value))
  // Many bars: bars and gaps shrink to fit, and only every nth label shows
  // (about 9px per letter plus a gap, in 270px on phones and 520px from sm).
  const labelPx = Math.max(0, ...data.map((d) => d.label.length)) * 9 + 6
  const every = (width: number) => Math.max(1, Math.ceil((data.length * labelPx) / width))
  const [phone, wide] = [every(270), every(520)]
  const dense = data.length > 14

  return (
    <figure className="relative w-full min-w-0">
      <div dir="ltr">
        {/* 68px over the tallest bar: its label below, the value tooltip above. */}
        <div className={cn("relative flex items-end justify-between", dense ? "gap-0.5 sm:gap-1" : "gap-1.5 sm:gap-2.5")} style={{ height: height + 68 }} onMouseLeave={() => setActive(fallback)}>
          {data.map((d, i) => {
            const h = Math.max(4, Math.round((d.value / max) * height))
            const isActive = i === active
            // Counted from the newest bar, so the latest label always shows.
            const back = data.length - 1 - i
            const edge = i < data.length * 0.15 ? "start-0" : i >= data.length * 0.85 ? "end-0" : ""
            return (
              <div key={`${i}-${d.label}`} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                {isActive ? (
                  <div className={cn("pointer-events-none absolute z-10", edge)} style={{ bottom: h + 34 }}>
                    <span dir="rtl" className="num block whitespace-nowrap rounded-md border bg-popover px-2 py-0.5 text-xs font-semibold text-foreground shadow-lg">
                      {phone > 1 || wide > 1 ? `${d.label}: ` : ""}
                      {format(d.value)}
                    </span>
                  </div>
                ) : null}
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  aria-label={`${d.label}: ${format(d.value)}`}
                  className={cn(
                    "w-full min-w-0 max-w-[2.5rem] cursor-pointer rounded-t-md rounded-b-xs transition-colors duration-[var(--dur-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
                    isActive ? "bg-chart-1" : "bg-border-strong hover:bg-input",
                  )}
                  style={{ height: h }}
                />
                {/* Zero-width box: a label never makes its bar wider. */}
                <span
                  className={cn(
                    "mt-2 flex h-6 w-0 justify-center whitespace-nowrap text-xs",
                    isActive ? "font-semibold text-foreground" : "text-muted-foreground",
                    back % phone !== 0 && "max-sm:invisible",
                    back % wide !== 0 && "sm:invisible",
                  )}
                >
                  <span dir="rtl">{d.label}</span>
                </span>
              </div>
            )
          })}
        </div>
      </div>
      {/* The wrapper is what gets hidden: a table ignores the 1px height of sr-only and stretched the page. */}
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <tbody>
            {data.map((d, i) => (
              <tr key={`${i}-${d.label}`}>
                <th scope="row">{d.label}</th>
                <td>{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
