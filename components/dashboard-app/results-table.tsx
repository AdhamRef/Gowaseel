"use client"

import type { ReactNode } from "react"
import { ExternalLink, Lightbulb, Maximize2, MessageCircle, Star, type LucideIcon } from "lucide-react"
import { HueDot, StatusPill, focusRing, type Hue } from "@/components/kit"
import { Checkbox } from "@/components/ui/checkbox"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { CopyButton, PROSPECT_STATUS, type FieldState, type ResultRow } from "./shared"
import { InsightSections, ProspectStatusControl } from "./insight-panel"
import { QualityCell, QualitySection } from "./lead-quality"
import { ColumnLabel, RESULT_COLUMNS, type ColumnKey } from "./workspace"

export const FRESHNESS: Record<ResultRow["freshness"], { label: string; dot: string; text: string }> = {
  RECENTLY_CHECKED: { label: "اتجاب مؤخرًا", dot: "bg-emerald-500", text: "text-[#11704a]" },
  OLDER: { label: "أقدم من 30 يوم", dot: "bg-amber-500", text: "text-[#94590b]" },
  EXPIRED: { label: "انتهت صلاحيته", dot: "bg-rose-500", text: "text-[#b4213f]" },
}

function Missing({ state }: { state: FieldState }) {
  if (state === "HIDDEN") return <span className="text-xs italic text-muted-foreground">مخفي في المعاينة</span>
  return <span className="text-xs text-[#A9B4C4]">—</span>
}

function websiteHref(w: string) {
  return /^https?:\/\//i.test(w) ? w : `https://${w}`
}

function websiteLabel(w: string) {
  try {
    return new URL(websiteHref(w)).hostname.replace(/^www\./, "")
  } catch {
    return w
  }
}

function More({ n }: { n: number }) {
  return n > 0 ? <span className="mr-1 rounded-full bg-[#F1F5F9] px-1.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">+{formatNumber(n)}</span> : null
}

/** Single-line cell content for the grid. */
function Cell({ col, r }: { col: ColumnKey; r: ResultRow }) {
  switch (col) {
    case "category":
      return r.category ? <span className="truncate">{r.category}</span> : <Missing state="MISSING" />
    case "area":
      return <span className="truncate">{r.area}</span>
    case "phone":
      if (r.fields.phone === "MISSING" || r.phones.length === 0) return <Missing state="MISSING" />
      return (
        <span className="flex min-w-0 items-center">
          <span dir="ltr" className={cn("truncate tabular-nums", r.fields.phone === "HIDDEN" && "text-muted-foreground")}>
            {r.phones[0]}
          </span>
          <More n={r.phones.length - 1} />
        </span>
      )
    case "website":
      if (r.fields.website === "MISSING" || !r.website) return <Missing state="MISSING" />
      if (r.fields.website === "HIDDEN")
        return (
          <span dir="ltr" className="truncate text-muted-foreground">
            {r.website}
          </span>
        )
      return (
        <a href={websiteHref(r.website)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" onClick={(e) => e.stopPropagation()} className={cn("truncate rounded-sm text-[#2B4FB5] hover:underline", focusRing)}>
          {websiteLabel(r.website)}
          <span className="sr-only"> (بيفتح في نافذة جديدة)</span>
        </a>
      )
    case "email":
      if (r.fields.email !== "AVAILABLE" || r.emails.length === 0) return <Missing state={r.fields.email === "HIDDEN" ? "HIDDEN" : "MISSING"} />
      return (
        <span className="flex min-w-0 items-center">
          <span dir="ltr" className="truncate">
            {r.emails[0]}
          </span>
          <More n={r.emails.length - 1} />
        </span>
      )
    case "quality":
      return <QualityCell q={r.quality} />
    case "source": {
      const f = FRESHNESS[r.freshness]
      return (
        <span className="flex min-w-0 items-center gap-1.5" title={`${f.label} · اتجاب من المصدر ${formatDate(r.lastCheckedAt)}`}>
          <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", f.dot)} />
          <span className="truncate">{r.source}</span>
          <span className="sr-only">({f.label})</span>
        </span>
      )
    }
    case "coverage": {
      const pct = Math.max(0, Math.min(100, Math.round(r.coverageScore)))
      return (
        <span className="flex items-center gap-1.5" title="اكتمال البيانات: الحقول الموجودة — مش تأكيد إنها صحيحة">
          <span aria-hidden className="h-1.5 w-10 overflow-hidden rounded-full bg-[#E9EEF4]">
            <span className="block h-full rounded-full bg-foreground/70" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-xs tabular-nums">{formatNumber(pct)}%</span>
        </span>
      )
    }
    default:
      return null
  }
}

/** Extra columns for AI prospecting campaigns (short text; full analysis lives in the record panel). */
const AI_COLUMNS: { key: "opportunity" | "approach" | "prospect"; label: string; icon: LucideIcon; hue: Hue; width: number }[] = [
  { key: "opportunity", label: "الفرصة", icon: Lightbulb, hue: "amber", width: 300 },
  { key: "approach", label: "تبدأ إزاي", icon: MessageCircle, hue: "emerald", width: 260 },
  { key: "prospect", label: "حالة التواصل", icon: Star, hue: "violet", width: 120 },
]

function AiCell({ col, r }: { col: (typeof AI_COLUMNS)[number]["key"]; r: ResultRow }) {
  if (col === "prospect") {
    const s = PROSPECT_STATUS[r.prospectStatus]
    return r.prospectStatus === "NEW" ? <span className="text-xs text-[#A9B4C4]">—</span> : <StatusPill label={s.label} tone={s.tone} dot />
  }
  if (!r.insight) return <span className="text-xs text-[#A9B4C4]">—</span>
  const text = col === "opportunity" ? r.insight.opportunityAngle : r.insight.conversationAngle
  return (
    <span className="block truncate" title={text}>
      {text}
    </span>
  )
}

const NUM_W = 64
/** Column widths are authored in px at a 16px root and rendered in rem so they scale with the UI. */
const rem = (px: number) => `${px / 16}rem`

/**
 * Spreadsheet-style results grid: sticky header, sticky row-number and name
 * columns, typed column headers and single-line cells. Click a row (or its
 * expand button) to open the full record. Scrolls inside its own container.
 */
export function ResultsTable({
  rows,
  caption,
  startIndex = 0,
  selected,
  onToggle,
  onToggleAll,
  onOpen,
  renderStatus,
  statusLabel = "الحالة",
  aiColumns = false,
}: {
  rows: ResultRow[]
  caption: string
  startIndex?: number
  selected?: Set<string>
  onToggle?: (id: string) => void
  onToggleAll?: (checked: boolean) => void
  onOpen?: (r: ResultRow) => void
  renderStatus?: (r: ResultRow) => ReactNode
  statusLabel?: string
  /** Show Opportunity / Approach / prospect-status columns (AI campaigns). */
  aiColumns?: boolean
}) {
  const aiCols = aiColumns ? AI_COLUMNS : []
  const selectable = !!selected && !!onToggle
  const allChecked = selectable && rows.length > 0 && rows.every((r) => selected!.has(r.resultId))
  const someChecked = selectable && !allChecked && rows.some((r) => selected!.has(r.resultId))
  const [nameCol, ...restCols] = RESULT_COLUMNS
  const th = "h-9 border-b border-l border-border bg-[#F8FAFC] px-2.5 text-start text-xs font-medium text-[#4d4d49] whitespace-nowrap"
  const td = "h-9 overflow-hidden border-b border-l border-border px-2.5 align-middle whitespace-nowrap"
  const totalWidth = rem(NUM_W + RESULT_COLUMNS.reduce((s, c) => s + c.width, 0) + aiCols.reduce((s, c) => s + c.width, 0) + (renderStatus ? 130 : 0))

  return (
    <table className="min-w-full table-fixed border-separate border-spacing-0 text-[0.8125rem] text-foreground" style={{ width: totalWidth }}>
      <caption className="sr-only">{caption}</caption>
      <colgroup>
        <col style={{ width: rem(NUM_W) }} />
        <col style={{ width: rem(nameCol.width) }} />
        {/* AI campaigns: the opportunity and opener sit next to the name, visible without scrolling */}
        {aiCols.map((c) => (
          <col key={c.key} style={{ width: rem(c.width) }} />
        ))}
        {restCols.map((c) => (
          <col key={c.key} style={{ width: rem(c.width) }} />
        ))}
        {renderStatus ? <col style={{ width: rem(130) }} /> : null}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={cn(th, "sticky right-0 top-0 z-30 px-0")} style={{ width: rem(NUM_W) }}>
            <span className="flex items-center justify-center gap-2">
              {selectable ? (
                <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(v) => onToggleAll?.(v === true)} aria-label="اختيار كل الشركات في الصفحة" />
              ) : (
                <span className="text-[0.6875rem] font-normal text-[#8592A6]">#</span>
              )}
            </span>
          </th>
          <th scope="col" className={cn(th, "sticky top-0 z-30 shadow-[-1px_0_0_#E2E8F0]")} style={{ right: rem(NUM_W) }}>
            <ColumnLabel col={nameCol} />
          </th>
          {aiCols.map((c) => (
            <th key={c.key} scope="col" className={cn(th, "sticky top-0 z-20")}>
              <span className="flex items-center gap-1.5">
                <HueDot hue={c.hue} icon={<c.icon />} size="xs" />
                <span className="truncate">{c.label}</span>
              </span>
            </th>
          ))}
          {restCols.map((c) => (
            <th key={c.key} scope="col" className={cn(th, "sticky top-0 z-20")}>
              <ColumnLabel col={c} />
            </th>
          ))}
          {renderStatus ? (
            <th scope="col" className={cn(th, "sticky top-0 z-20 border-l-0")}>
              {statusLabel}
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const isSel = !!selected?.has(r.resultId)
          const rowBg = isSel ? "bg-[#EEF2FA]" : "bg-white group-hover:bg-[#F8FAFC]"
          return (
            <tr key={r.resultId} className={cn("group", onOpen && "cursor-pointer")} data-state={isSel ? "selected" : undefined} onClick={() => onOpen?.(r)}>
              <td className={cn(td, rowBg, "sticky right-0 z-10 px-0")} onClick={(e) => selectable && e.stopPropagation()}>
                <span className="flex items-center justify-center gap-1.5">
                  {selectable ? <Checkbox checked={isSel} onCheckedChange={() => onToggle!(r.resultId)} aria-label={`اختيار ${r.name}`} /> : null}
                  <span className="w-5 text-center text-[0.6875rem] text-[#8592A6] tabular-nums">{formatNumber(startIndex + i + 1)}</span>
                </span>
              </td>
              <td className={cn(td, rowBg, "sticky z-10 font-medium shadow-[-1px_0_0_#E2E8F0]")} style={{ right: rem(NUM_W) }}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{r.name}</span>
                  {r.isDemo ? <StatusPill label="تجريبي" tone="warning" className="h-[1.125rem] px-1.5 text-[0.625rem]" /> : null}
                  {onOpen ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(r)
                      }}
                      aria-label={`افتح تفاصيل ${r.name}`}
                      className={cn("mr-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-white text-muted-foreground opacity-0 shadow-xs transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100", focusRing)}
                    >
                      <Maximize2 className="h-3 w-3" aria-hidden />
                    </button>
                  ) : null}
                </span>
              </td>
              {aiCols.map((c) => (
                <td key={c.key} className={cn(td, rowBg)}>
                  <AiCell col={c.key} r={r} />
                </td>
              ))}
              {restCols.map((c) => (
                <td key={c.key} className={cn(td, rowBg)}>
                  <Cell col={c.key} r={r} />
                </td>
              ))}
              {renderStatus ? (
                <td className={cn(td, rowBg, "border-l-0")} onClick={(e) => e.stopPropagation()}>
                  {renderStatus(r)}
                </td>
              ) : null}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/* ------------------------------------------------------------------ */
/* Record panel                                                        */
/* ------------------------------------------------------------------ */

function FieldRow({ col, children }: { col: (typeof RESULT_COLUMNS)[number]; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] items-start gap-3 py-2.5">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        <HueDot hue={col.hue} icon={<col.icon />} size="xs" />
        {col.label}
      </dt>
      <dd className="min-w-0 text-[0.8125rem] text-foreground">{children}</dd>
    </div>
  )
}

/** Full record view (Clay's "expand row"). */
export function RecordSheet({
  row,
  onOpenChange,
  actions,
  onStatusChanged,
}: {
  row: ResultRow | null
  onOpenChange: (open: boolean) => void
  actions?: (r: ResultRow) => ReactNode
  /** Called after the prospecting status changes (to refresh the table). */
  onStatusChanged?: () => void
}) {
  const col = (k: ColumnKey) => RESULT_COLUMNS.find((c) => c.key === k)!
  return (
    <Sheet open={!!row} onOpenChange={onOpenChange}>
      <SheetContent side="left" className={cn("w-full gap-0 p-0", row?.insight ? "sm:max-w-xl" : "sm:max-w-md")}>
        {row ? (
          <>
            <SheetHeader className="relative isolate overflow-hidden border-b border-border p-5 pe-12">
              <div aria-hidden className="glow-pastel pointer-events-none absolute inset-0 -z-10" />
              <div aria-hidden className="bg-dots mask-radial-top pointer-events-none absolute inset-0 -z-10 opacity-60" />
              <SheetTitle className="text-base leading-snug">{row.name}</SheetTitle>
              <SheetDescription className="text-xs">
                {[row.category, row.area].filter(Boolean).join(" · ")}
              </SheetDescription>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {row.visibility === "PREVIEW" ? <StatusPill label="معاينة" tone="warning" dot /> : <StatusPill label="مفتوح" tone="success" dot />}
                {row.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                <StatusPill label={FRESHNESS[row.freshness].label} tone="neutral" />
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-5">
              {row.visibility === "UNLOCKED" ? (
                <div className="border-b border-border py-3">
                  <p className="mb-1.5 text-xs text-muted-foreground">حالة التواصل</p>
                  <ProspectStatusControl key={row.resultId} row={row} onChanged={() => onStatusChanged?.()} />
                </div>
              ) : null}
              {row.insight ? (
                <div className="border-b border-border">
                  <InsightSections key={row.resultId} row={row} insight={row.insight} />
                </div>
              ) : null}
              <QualitySection q={row.quality} />
              <h3 className="pt-3.5 text-xs font-semibold text-foreground">بيانات الشركة</h3>
              <dl className="divide-y divide-border">
                <FieldRow col={col("phone")}>
                  {row.fields.phone === "MISSING" || row.phones.length === 0 ? (
                    <Missing state="MISSING" />
                  ) : (
                    <span className="space-y-1.5">
                      {row.phones.map((p) => (
                        <span key={p} className="flex items-center justify-between gap-2">
                          <span dir="ltr" className="tabular-nums">
                            {p}
                          </span>
                          {row.fields.phone === "AVAILABLE" ? <CopyButton value={p} label={`انسخ ${p}`} /> : null}
                        </span>
                      ))}
                      {row.fields.phone === "HIDDEN" ? <span className="block text-xs italic text-muted-foreground">مخفي جزئيًا</span> : null}
                    </span>
                  )}
                </FieldRow>
                <FieldRow col={col("email")}>
                  {row.fields.email !== "AVAILABLE" || row.emails.length === 0 ? (
                    <Missing state={row.fields.email === "HIDDEN" ? "HIDDEN" : "MISSING"} />
                  ) : (
                    <span className="space-y-1.5">
                      {row.emails.map((e) => (
                        <span key={e} className="flex items-center justify-between gap-2">
                          <span dir="ltr" className="break-all">
                            {e}
                          </span>
                          <CopyButton value={e} label={`انسخ ${e}`} />
                        </span>
                      ))}
                    </span>
                  )}
                </FieldRow>
                <FieldRow col={col("website")}>
                  {row.fields.website === "MISSING" || !row.website ? (
                    <Missing state="MISSING" />
                  ) : row.fields.website === "HIDDEN" ? (
                    <span dir="ltr" className="text-muted-foreground">
                      {row.website}
                    </span>
                  ) : (
                    <a href={websiteHref(row.website)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className={cn("inline-flex items-center gap-1 break-all rounded-sm text-[#2B4FB5] hover:underline", focusRing)}>
                      {websiteLabel(row.website)} <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  )}
                </FieldRow>
                <FieldRow col={col("area")}>
                  <span className="block">{row.area}</span>
                  {row.fields.address === "AVAILABLE" && row.address ? <span className="mt-0.5 block text-xs text-muted-foreground">{row.address}</span> : row.fields.address === "HIDDEN" ? <Missing state="HIDDEN" /> : null}
                </FieldRow>
                <FieldRow col={col("category")}>{row.category ?? <Missing state="MISSING" />}</FieldRow>
                {row.socialLinks.length ? (
                  <div className="py-2.5">
                    <p className="mb-1.5 text-xs text-muted-foreground">روابط تانية</p>
                    <ul className="space-y-1">
                      {row.socialLinks.map((l) => (
                        <li key={l}>
                          <a href={websiteHref(l)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className={cn("break-all rounded-sm text-[0.8125rem] text-[#2B4FB5] hover:underline", focusRing)}>
                            {websiteLabel(l)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <FieldRow col={col("source")}>
                  <span className="block">{row.source}</span>
                  {row.attribution ? <span className="block text-xs text-muted-foreground">المصدر: {row.attribution}</span> : null}
                  <span className={cn("block text-xs", FRESHNESS[row.freshness].text)}>اتجاب من المصدر {formatDate(row.lastCheckedAt)}</span>
                </FieldRow>
                <FieldRow col={col("coverage")}>
                  <span className="tabular-nums">{formatNumber(Math.round(row.coverageScore))}%</span>
                  <span className="block text-xs text-muted-foreground">بيقيس الحقول الموجودة — مش تأكيد إن البيانات صحيحة أو إن النشاط شغال.</span>
                </FieldRow>
              </dl>
            </div>
            {actions ? <div className="flex flex-wrap gap-2 border-t border-border p-4">{actions(row)}</div> : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
