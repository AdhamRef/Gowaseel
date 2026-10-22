"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Pill-style segmented control (accessible radiogroup-like tablist). */
export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; count?: number }[]
  label: string
  className?: string
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex flex-wrap gap-0.5 rounded-md bg-[#efefec] p-0.5", className)}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-[0.3125rem] px-2.5 text-[0.8125rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40",
              selected ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {typeof o.count === "number" ? (
              <span className={cn("rounded-full px-1.5 text-[0.6875rem] font-semibold tabular-nums", selected ? "bg-[#ecebfd] text-[#4338ca]" : "bg-[#e8e8e5] text-muted-foreground")}>{o.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
