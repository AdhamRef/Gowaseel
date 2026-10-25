"use client"

import Image from "next/image"
import { Download, ListPlus, Phone } from "lucide-react"
import { StatusPill } from "@/components/kit"
import { ResultsTable } from "@/components/dashboard-app/results-table"
import { PROSPECT_STATUS } from "@/components/dashboard-app/shared"
import { HOME } from "@/content/copy"
import { formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { DEMO_ROWS } from "./demo-data"
import { ExampleBadge } from "./ui"

/**
 * The real campaign results component (ResultsTable) inside an app frame,
 * fed with labelled illustrative rows. Below `sm` the same rows render as
 * stacked cards instead of a squeezed grid.
 */
export function ResultsShowcase({ showExport, showAi, className }: { showExport: boolean; showAi: boolean; className?: string }) {
  const s = HOME.showcase
  return (
    <figure className={cn("overflow-hidden rounded-mk-frame border border-mk-line bg-white text-start shadow-mk-frame", className)} aria-label={`${s.title} (مثال توضيحي)`}>
      {/* App chrome */}
      <div className="flex items-center gap-3 border-b border-mk-line bg-mk-canvas/70 px-4 py-2.5 sm:px-5">
        <Image src="/GWLogo.png" alt="" width={22} height={22} className="shrink-0" style={{ width: 22, height: 22 }} />
        <span className="text-sm font-bold text-mk-ink">جو واصل</span>
        <span aria-hidden className="h-4 w-px bg-mk-line" />
        <figcaption className="min-w-0 flex-1 truncate text-sm text-mk-body">{s.title}</figcaption>
        <ExampleBadge />
      </div>

      {/* Campaign toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-mk-line px-4 py-3 sm:px-5">
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">{s.delivered(DEMO_ROWS.length)}</span>
        <span className="flex-1" />
        <span className="hidden items-center gap-1.5 rounded-lg border border-mk-line px-2.5 py-1.5 text-xs font-semibold text-mk-body sm:inline-flex">
          <ListPlus className="h-3.5 w-3.5" aria-hidden /> {s.save}
        </span>
        {showExport ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-mk-ink px-2.5 py-1.5 text-xs font-semibold text-white">
            <Download className="h-3.5 w-3.5" aria-hidden /> {s.export}
          </span>
        ) : null}
      </div>

      {/* sm+: the real results grid */}
      <div className="hidden overflow-hidden sm:block">
        <ResultsTable
          rows={DEMO_ROWS}
          caption={`${s.title} — مثال توضيحي`}
          aiColumns={showAi}
          statusLabel="حالة التواصل"
          renderStatus={(r) => <StatusPill label={PROSPECT_STATUS[r.prospectStatus].label} tone={PROSPECT_STATUS[r.prospectStatus].tone} dot />}
        />
      </div>

      {/* Phones: stacked cards */}
      <ul className="divide-y divide-mk-line sm:hidden">
        {DEMO_ROWS.slice(0, 3).map((r) => (
          <li key={r.resultId} className="space-y-1.5 px-4 py-3.5">
            <p className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-bold text-mk-ink">{r.name}</span>
              <StatusPill label={PROSPECT_STATUS[r.prospectStatus].label} tone={PROSPECT_STATUS[r.prospectStatus].tone} dot />
            </p>
            <p className="text-xs text-mk-muted">
              {r.category} · {r.area}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-mk-body">
              <Phone className="h-3.5 w-3.5 text-mk-muted" aria-hidden />
              {r.phones[0] ? (
                <span dir="ltr" className="tabular-nums">
                  {r.phones[0]}
                </span>
              ) : (
                <span className="text-mk-muted">مش متاح</span>
              )}
              {r.phones.length > 1 ? <span className="text-mk-muted">+{formatNumber(r.phones.length - 1)}</span> : null}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  )
}
