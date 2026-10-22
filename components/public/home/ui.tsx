import type { ReactNode } from "react"
import { FlaskConical, Sparkles } from "lucide-react"
import { GLOSSARY } from "@/content/copy"
import { cn } from "@/lib/utils"

/** The two (and only two) CTA styles on marketing pages. */
export const PRIMARY_CTA =
  "gw-btn-gradient inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/50 focus-visible:ring-offset-2"
export const SECONDARY_CTA =
  "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#640D5F]/15 bg-white/80 font-bold text-[#0D1164] backdrop-blur transition-colors hover:border-[#EA2264]/40 hover:text-[#EA2264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/40"

export function Section({ id, labelledBy, className, children }: { id?: string; labelledBy: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("gw-cv scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-24", className)}>
      <div className="mx-auto max-w-7xl">{children}</div>
    </section>
  )
}

export function SectionHead({ id, eyebrow, title, lead, align = "center" }: { id: string; eyebrow?: string; title: ReactNode; lead?: ReactNode; align?: "center" | "start" }) {
  return (
    <div className={align === "center" ? "mx-auto mb-10 max-w-3xl text-center sm:mb-14" : "mb-8 max-w-3xl"}>
      {eyebrow ? (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#EA2264]/20 bg-[#EA2264]/5 px-3 py-1 text-xs font-bold text-[#C2185B] sm:text-sm">
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> {eyebrow}
        </p>
      ) : null}
      <h2 id={id} className="text-[1.75rem] font-bold leading-tight text-zinc-800 sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
      {lead ? <p className="mt-4 text-base leading-8 text-gray-600 sm:text-lg">{lead}</p> : null}
    </div>
  )
}

/** Mandatory label on every illustrative example (honest-claims checklist). */
export function ExampleBadge({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[0.6875rem] font-bold text-amber-900", className)}>
      <FlaskConical className="h-3 w-3" aria-hidden /> {children ?? GLOSSARY.example.ar}
    </span>
  )
}

/** Browser-window frame around product UI. */
export function ProductFrame({ title, badge, children, className }: { title: string; badge?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={cn("w-full min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_40px_80px_-40px_rgba(13,17,100,0.45)]", className)}>
      <div className="flex items-center gap-3 border-b border-gray-100 bg-gray-50/80 px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </span>
        <figcaption className="min-w-0 flex-1 truncate text-xs font-semibold text-gray-600">{title}</figcaption>
        {badge}
      </div>
      {children}
    </figure>
  )
}
