"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

export interface BarDatum {
  label: string
  value: number
}

/**
 * Rounded bar chart in the reference style: soft gray bars, the active bar
 * in the brand gradient with a dark tooltip. Hover/focus moves the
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

  return (
    <figure className="w-full">
      <div className="relative flex items-end justify-between gap-1.5 sm:gap-2.5" style={{ height: height + 44 }} onMouseLeave={() => setActive(fallback)}>
        {data.map((d, i) => {
          const h = Math.max(4, Math.round((d.value / max) * height))
          const isActive = i === active
          return (
            <div key={d.label} className="relative flex h-full flex-1 flex-col items-center justify-end">
              {isActive ? (
                <div className="pointer-events-none absolute z-10 flex flex-col items-center" style={{ bottom: h + 30 }}>
                  <span className="whitespace-nowrap rounded-md bg-secondary px-2 py-1 text-xs font-medium text-foreground tabular-nums ring-1 ring-white/10 shadow-lg">{format(d.value)}</span>
                  <span aria-hidden className="-mt-1 h-2 w-2 rotate-45 bg-secondary" />
                </div>
              ) : null}
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                aria-label={`${d.label}: ${format(d.value)}`}
                className={cn(
                  "w-full max-w-[2.5rem] rounded-t-[0.375rem] rounded-b-[0.1875rem] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background motion-reduce:transition-none",
                  isActive ? "bg-gradient-to-t from-cta to-[#7FA2FF]" : "bg-white/[0.07] hover:bg-white/[0.12]",
                )}
                style={{ height: h }}
              />
              <span className={cn("mt-2 text-[0.6875rem]", isActive ? "font-medium text-foreground" : "text-muted-foreground")}>{d.label}</span>
            </div>
          )
        })}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
