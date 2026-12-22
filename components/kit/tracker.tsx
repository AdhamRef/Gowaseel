import type { ReactNode } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Transfer tracker (Direction B motif 4): «تم ✓ · جاري · لسه». The same
 * component for how-it-works, payment review and campaign runs.
 * `orientation="auto"`: vertical below 1024px, horizontal from 1024px. Order is
 * the reading order (right → left in RTL). The done part of the line fills once.
 */
export type TrackerState = "done" | "current" | "todo"
export interface TrackerStep {
  label: ReactNode
  state: TrackerState
  meta?: ReactNode
  /** Optional tiny UI snippet under the label (how-it-works). */
  children?: ReactNode
}

type Orientation = "auto" | "horizontal" | "vertical"

const OL: Record<Orientation, string> = {
  vertical: "flex flex-col",
  horizontal: "flex flex-row",
  auto: "flex flex-col lg:flex-row",
}
const LI: Record<Orientation, string> = {
  vertical: "relative flex gap-3 pb-6 last:pb-0",
  horizontal: "relative flex flex-1 flex-col items-center gap-2 text-center",
  auto: "relative flex gap-3 pb-6 last:pb-0 lg:flex-1 lg:flex-col lg:items-center lg:gap-2 lg:pb-0 lg:text-center",
}
const LINE: Record<Orientation, string> = {
  vertical: "start-[13px] top-8 bottom-1 w-0.5",
  horizontal: "top-[13px] start-[calc(50%+1.25rem)] h-0.5 w-[calc(100%-2.5rem)]",
  auto: "start-[13px] top-8 bottom-1 w-0.5 lg:top-[13px] lg:bottom-auto lg:start-[calc(50%+1.25rem)] lg:h-0.5 lg:w-[calc(100%-2.5rem)]",
}
const FILL: Record<Orientation, string> = {
  vertical: "track-fill-y",
  horizontal: "track-fill-x",
  auto: "track-fill-y lg:track-fill-x",
}

const STATE_LABEL: Record<TrackerState, string> = { done: "تم", current: "جاري", todo: "لسه" }

export function Tracker({ steps, orientation = "auto", className, label = "الخطوات" }: { steps: TrackerStep[]; orientation?: Orientation; className?: string; label?: string }) {
  return (
    <ol aria-label={label} className={cn(OL[orientation], className)}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1
        return (
          <li key={i} className={LI[orientation]} aria-current={s.state === "current" ? "step" : undefined}>
            {!last ? (
              <span aria-hidden className={cn("absolute overflow-hidden rounded-full bg-border-strong", LINE[orientation])}>
                {s.state === "done" ? <span className={cn("block size-full bg-success", FILL[orientation])} /> : null}
              </span>
            ) : null}
            <span
              aria-hidden
              className={cn(
                "num relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                s.state === "done" && "bg-success text-success-foreground",
                s.state === "current" && "bg-primary text-primary-foreground ring-4 ring-primary/15",
                s.state === "todo" && "border-2 border-border-strong bg-card text-muted-foreground",
              )}
            >
              {s.state === "done" ? <Check className="size-4" strokeWidth={2.5} /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("text-sm font-semibold", s.state === "todo" ? "text-muted-foreground" : "text-foreground")}>
                <span className="sr-only">{STATE_LABEL[s.state]}: </span>
                {s.label}
              </p>
              {s.meta ? <p className="mt-0.5 text-meta text-muted-foreground">{s.meta}</p> : null}
              {s.children ? <div className="mt-3">{s.children}</div> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
