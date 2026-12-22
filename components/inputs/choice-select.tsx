"use client"

import type { LucideIcon } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface ChoiceOption<T extends string> {
  v: T
  label: string
  /** One line under the label in the list: what this choice does. */
  hint?: string
  icon?: LucideIcon
  /** Small tag next to the label (e.g. «شرط» / «تفضيل»). */
  tag?: { label: string; tone: "hard" | "soft" }
}

/**
 * One-of-several choice as a rich dropdown (shadcn Select): the closed state
 * shows the chosen option with its icon; the open list explains each option.
 */
export function ChoiceSelect<T extends string>({
  id,
  value,
  onChange,
  options,
  label,
  labelledBy,
  disabled,
  dir = "rtl",
  className,
}: {
  id?: string
  value: T
  onChange: (v: T) => void
  options: ChoiceOption<T>[]
  label?: string
  labelledBy?: string
  disabled?: boolean
  dir?: "rtl" | "ltr"
  className?: string
}) {
  const cur = options.find((o) => o.v === value) ?? options[0]
  const CurIcon = cur?.icon
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)} disabled={disabled} dir={dir}>
      <SelectTrigger
        id={id}
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        className={cn("h-11! w-full rounded-xl bg-card px-3 text-meta shadow-xs sm:w-[22rem]", className)}
      >
        <SelectValue>
          <span className="flex min-w-0 items-center gap-2.5">
            {CurIcon ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <CurIcon className="h-3.5 w-3.5 text-accent-foreground" aria-hidden />
              </span>
            ) : null}
            <span className="truncate font-semibold text-foreground">{cur?.label}</span>
            {cur?.tag ? <Tag {...cur.tag} /> : null}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="max-w-[min(26rem,calc(100vw-2rem))] rounded-xl p-1" position="popper" sideOffset={6}>
        {options.map((o) => {
          const Icon = o.icon
          return (
            <SelectItem key={o.v} value={o.v} className="items-start rounded-lg py-2.5 ps-2.5">
              <span className="flex items-start gap-2.5">
                {Icon ? (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Icon className="h-3.5 w-3.5 text-foreground/80" aria-hidden />
                  </span>
                ) : null}
                <span className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
                    {o.label}
                    {o.tag ? <Tag {...o.tag} /> : null}
                  </span>
                  {o.hint ? <span className="text-xs leading-5 text-muted-foreground">{o.hint}</span> : null}
                </span>
              </span>
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}

function Tag({ label, tone }: { label: string; tone: "hard" | "soft" }) {
  return <span className={cn("rounded-full px-1.5 py-px text-xs font-bold", tone === "hard" ? "bg-destructive-soft text-destructive-ink" : "bg-accent text-accent-foreground")}>{label}</span>
}
