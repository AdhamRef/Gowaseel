import type { ReactNode } from "react"
import { cn } from "@/components/public/cn"
import { BTN_PRIMARY, BTN_SECONDARY, MkHeading, MkSection } from "@/components/public/landing/ui"

/**
 * Marketing/funnel primitives used by /start, /pricing and the funnel views —
 * the Direction B look (components/public/landing/ui.tsx) behind the older names.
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

/** A titled paper frame around product UI (no fake window chrome). */
export function ProductFrame({ title, badge, children, className }: { title: string; badge?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-raised", className)}>
      <div className="flex items-center gap-3 border-b bg-canvas px-4 py-2.5">
        <figcaption className="min-w-0 flex-1 truncate text-meta font-semibold text-foreground">{title}</figcaption>
        {badge}
      </div>
      {children}
    </figure>
  )
}
