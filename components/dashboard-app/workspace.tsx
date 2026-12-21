import type { ReactNode } from "react"
import Link from "next/link"
import { Activity, ChevronLeft, Building2, Globe, Gauge, Mail, MapPin, Phone, ShieldCheck, Tag, type LucideIcon } from "lucide-react"
import { HueDot, focusRing, type Hue } from "@/components/kit"
import { cn } from "@/lib/utils"

/**
 * Pieces shared by the full-bleed "workspace" screens (table view, list view,
 * search builder): a 48px header with breadcrumbs + actions and a toolbar row.
 */

export interface Crumb {
  label: ReactNode
  href?: string
}

export function WorkspaceHeader({ crumbs, actions, icon, hue = "slate", className }: { crumbs: Crumb[]; actions?: ReactNode; icon?: ReactNode; hue?: Hue; className?: string }) {
  return (
    <div className={cn("sticky top-12 z-20 flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border bg-card/95 px-4 py-2 backdrop-blur lg:top-0 lg:px-5", className)}>
      <nav aria-label="المسار" className="flex min-w-0 items-center gap-1 text-[0.8125rem]">
        {icon ? (
          <span className="ml-1.5">
            <HueDot hue={hue} icon={icon} size="sm" />
          </span>
        ) : null}
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1
          return (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {c.href && !last ? (
                <Link href={c.href} className={cn("shrink-0 rounded-sm text-muted-foreground hover:text-foreground", focusRing)}>
                  {c.label}
                </Link>
              ) : (
                <span className={cn("min-w-0 truncate", last ? "font-semibold text-foreground" : "text-muted-foreground")} aria-current={last ? "page" : undefined}>
                  {c.label}
                </span>
              )}
              {!last ? <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /> : null}
            </span>
          )
        })}
      </nav>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div> : null}
    </div>
  )
}

export function WorkspaceToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex min-h-11 flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-1.5 lg:px-4", className)}>{children}</div>
}

/* ------------------------------------------------------------------ */
/* Result columns                                                      */
/* ------------------------------------------------------------------ */

export type ColumnKey = "name" | "category" | "area" | "phone" | "website" | "email" | "quality" | "source" | "coverage"

export interface ColumnDef {
  key: ColumnKey
  label: string
  icon: LucideIcon
  hue: Hue
  /** Column width in px for the grid. */
  width: number
}

/** The columns every results table has (also previewed in the search builder). */
export const RESULT_COLUMNS: ColumnDef[] = [
  { key: "name", label: "الاسم", icon: Building2, hue: "slate", width: 240 },
  { key: "category", label: "نوع النشاط", icon: Tag, hue: "violet", width: 150 },
  { key: "area", label: "المنطقة", icon: MapPin, hue: "coral", width: 170 },
  { key: "phone", label: "التليفون", icon: Phone, hue: "emerald", width: 160 },
  { key: "website", label: "الموقع", icon: Globe, hue: "blue", width: 180 },
  { key: "email", label: "الإيميل", icon: Mail, hue: "amber", width: 200 },
  { key: "quality", label: "النشاط", icon: Activity, hue: "emerald", width: 200 },
  { key: "source", label: "المصدر", icon: ShieldCheck, hue: "teal", width: 170 },
  { key: "coverage", label: "الاكتمال", icon: Gauge, hue: "magenta", width: 110 },
]

/** Column header cell content: small pastel type tile + label. */
export function ColumnLabel({ col }: { col: ColumnDef }) {
  return (
    <span className="flex items-center gap-1.5">
      <HueDot hue={col.hue} icon={<col.icon />} size="xs" />
      <span className="truncate">{col.label}</span>
    </span>
  )
}
