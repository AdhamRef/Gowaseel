import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, BTN_SECONDARY, MkHeading, MkSection } from "@/components/public/landing/ui"

/**
 * Marketing/funnel primitives used by /start, /pricing and the funnel views —
 * the V2 look (components/public/landing/ui.tsx) behind the older names.
 */
export { ExampleBadge } from "@/components/public/landing/ui"

/** The two (and only two) CTA styles on marketing pages. */
export const PRIMARY_CTA = BTN_PRIMARY
export const SECONDARY_CTA = BTN_SECONDARY

export function Section({ id, labelledBy, className, children }: { id?: string; labelledBy: string; className?: string; children: ReactNode }) {
  return (
    <MkSection id={id} labelledBy={labelledBy} className={className}>
      {children}
    </MkSection>
  )
}

export const SectionHead = MkHeading

/** App-window frame around product UI. */
export function ProductFrame({ title, badge, children, className }: { title: string; badge?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={cn("w-full min-w-0 overflow-hidden rounded-mk-frame border border-mk-line bg-white shadow-mk-frame", className)}>
      <div className="flex items-center gap-3 border-b border-mk-line bg-mk-canvas/70 px-4 py-2.5">
        <figcaption className="min-w-0 flex-1 truncate text-xs font-semibold text-mk-body">{title}</figcaption>
        {badge}
      </div>
      {children}
    </figure>
  )
}
