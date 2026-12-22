"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Segmented control (design-system-b §5.5): a secondary track, the active option
 * on a white thumb. 52px on phones (44px tabs), 44px from md. Never wraps: the row scrolls.
 */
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
    <div role="tablist" aria-label={label} className={cn("inline-flex h-13 max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-1 [scrollbar-width:none] md:h-11", className)}>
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
              "inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-4 text-sm font-semibold transition-colors duration-[var(--dur-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {typeof o.count === "number" ? (
              <span className={cn("num inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold", selected ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground")}>{o.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
