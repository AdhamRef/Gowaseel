"use client"

import type { LucideIcon } from "lucide-react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

/**
 * One-of-several choice as separate chips (shadcn ToggleGroup, single):
 * arrow keys move between options, the selected one can't be cleared.
 */
export function ChoiceChips<T extends string>({
  value,
  onChange,
  options,
  label,
  labelledBy,
  size = "md",
  className,
}: {
  value: T | null
  onChange: (v: T) => void
  options: { v: T; label: string; icon?: LucideIcon; hint?: string }[]
  label?: string
  labelledBy?: string
  size?: "sm" | "md"
  className?: string
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value ?? ""}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cn("w-auto flex-wrap gap-1.5 shadow-none data-[variant=outline]:shadow-none", className)}
    >
      {options.map((o) => {
        const Icon = o.icon
        return (
          <ToggleGroupItem
            key={o.v}
            value={o.v}
            title={o.hint}
            className={cn(
              "flex-none rounded-lg! border bg-card font-semibold text-foreground shadow-none data-[variant=outline]:border-l",
              "hover:bg-muted hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground",
              size === "sm" ? "h-9 px-3 text-xs" : "h-10 px-3.5 text-sm",
            )}
          >
            {Icon ? <Icon aria-hidden /> : null}
            {o.label}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
