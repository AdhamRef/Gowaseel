"use client"

import type { ReactNode } from "react"
import { ExternalLink, Lightbulb, MapPin, Maximize2, MessageCircle, Phone, Star, type LucideIcon } from "lucide-react"
import { HueDot, StatusPill, focusRing, type Hue } from "@/components/kit"
import { Checkbox } from "@/components/ui/checkbox"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { CopyButton, PROSPECT_STATUS, type FieldState, type ResultRow } from "./shared"
import { InsightSections, ProspectStatusControl } from "./insight-panel"
import { QualityCell, QualitySection } from "./lead-quality"
import { displayPhone, leadContact } from "./result-card"
import { ColumnLabel, RESULT_COLUMNS, type ColumnKey } from "./workspace"

export const FRESHNESS: Record<ResultRow["freshness"], { label: string; dot: string; text: string }> = {
  RECENTLY_CHECKED: { label: "اتجاب مؤخرًا", dot: "bg-success", text: "text-success-ink" },
  OLDER: { label: "أقدم من 30 يوم", dot: "bg-warning", text: "text-warning-ink" },
  EXPIRED: { label: "انتهت صلاحيته", dot: "bg-destructive", text: "text-destructive-ink" },
}

function Missing({ state }: { state: FieldState }) {
  if (state === "HIDDEN") return <span className="text-xs text-subtle-foreground">مخفي في المعاينة</span>
  return <span className="text-xs text-subtle-foreground">—</span>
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
  return n > 0 ? <span className="num ms-1 rounded-full bg-muted px-1.5 text-xs font-medium text-muted-foreground">+{formatNumber(n)}</span> : null
}

const iconLink = cn("inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-primary", focusRing)

/** Desktop phone cell: the number + one-tap call and WhatsApp. */
function PhoneCell({ r }: { r: ResultRow }) {
  if (r.fields.phone === "MISSING" || r.phones.length === 0) return <Missing state="MISSING" />
  const c = leadContact(r)
  return (
    <span className="flex min-w-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <bdi dir="ltr" className={cn("num min-w-0 truncate", c.locked && "text-muted-foreground")}>
        {c.locked || !c.phone ? c.phone : displayPhone(c.phone)}
      </bdi>
      <More n={r.phones.length - 1} />
      {!c.locked && !r.isDemo ? (
        <span className="ms-auto flex shrink-0 items-center gap-1.5">
          {c.tel ? (
            <a href={c.tel} className={cn(iconLink, "bg-accent text-primary hover:bg-primary hover:text-primary-foreground")} aria-label={`اتصل بـ ${r.name}`} title="اتصل">
              <Phone className="size-4" aria-hidden />
            </a>
          ) : null}
          {c.whatsapp ? (
            <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" className={cn(iconLink, "bg-success-soft text-success-ink hover:bg-success hover:text-success-foreground")} aria-label={`واتساب لـ ${r.name}`} title="واتساب">
              <MessageCircle className="size-4" aria-hidden />
            </a>
          ) : null}
        </span>
      ) : null}
    </span>
  )
}

/** Single-line cell content for the grid. */
function Cell({ col, r }: { col: ColumnKey; r: ResultRow }) {
  switch (col) {
    case "category":
      return r.category ? <span className="truncate">{r.category}</span> : <Missing state="MISSING" />
    case "area":
      return <span className="truncate">{r.area}</span>
    case "phone":
      return <PhoneCell r={r} />
    case "website":
      if (r.fields.website === "MISSING" || !r.website) return <Missing state="MISSING" />
      if (r.fields.website === "HIDDEN")
        return (
          <bdi dir="ltr" className="truncate text-muted-foreground">
            {r.website}
          </bdi>
        )
      return (
        <a href={websiteHref(r.website)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" onClick={(e) => e.stopPropagation()} className={cn("truncate rounded-sm text-primary hover:underline", focusRing)}>
          {websiteLabel(r.website)}
          <span className="sr-only"> (بيفتح في نافذة جديدة)</span>
        </a>
      )
    case "email":
      if (r.fields.email !== "AVAILABLE" || r.emails.length === 0) return <Missing state={r.fields.email === "HIDDEN" ? "HIDDEN" : "MISSING"} />
      return (
        <span className="flex min-w-0 items-center">
          <bdi dir="ltr" className="truncate">
            {r.emails[0]}
          </bdi>
          <More n={r.emails.length - 1} />
        </span>
      )
    case "quality":
      return <QualityCell q={r.quality} />
    case "source": {
      const f = FRESHNESS[r.freshness]
      return (
        <span className="flex min-w-0 items-center gap-1.5" title={`${f.label} · اتجاب من المصدر ${formatDate(r.lastCheckedAt)}`}>
          <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", f.dot)} />
          <span className="truncate">{r.source}</span>
          <span className="sr-only">({f.label})</span>
        </span>
      )
    }
    case "coverage": {
      const pct = Math.max(0, Math.min(100, Math.round(r.coverageScore)))
      return (
        <span className="flex items-center gap-1.5" title="اكتمال البيانات: الحقول الموجودة — مش تأكيد إنها صحيحة">
          <span aria-hidden className="h-1.5 w-10 overflow-hidden rounded-full bg-muted">
            <span className="block h-full origin-right rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </span>
          <span className="num text-xs">{formatNumber(pct)}%</span>
        </span>
      )
    }
    default:
      return null
  }
}

/** Extra columns for campaigns with first messages (short text; the full message lives in the record panel). */
const AI_COLUMNS: { key: "opportunity" | "approach"; label: string; icon: LucideIcon; hue: Hue; width: number }[] = [
  { key: "opportunity", label: "سبب الاختيار", icon: Lightbulb, hue: "amber", width: 300 },
  { key: "approach", label: "تبدأ الكلام إزاي", icon: MessageCircle, hue: "emerald", width: 260 },
]
const PROSPECT_W = 130

function AiCell({ col, r }: { col: (typeof AI_COLUMNS)[number]["key"]; r: ResultRow }) {
  if (!r.insight) return <span className="text-xs text-subtle-foreground">—</span>
  const text = col === "opportunity" ? r.insight.opportunityAngle : r.insight.conversationAngle
  return (
    <span className="block truncate" title={text}>
      {text}
    </span>
  )
}

function ProspectCell({ r }: { r: ResultRow }) {
  const s = PROSPECT_STATUS[r.prospectStatus]
  return r.prospectStatus === "NEW" ? <span className="text-xs text-subtle-foreground">{s.label}</span> : <StatusPill label={s.label} tone={s.tone} dot />
}

const NUM_W = 64
/** Column widths are authored in px at a 16px root and rendered in rem so they scale with the UI. */
const rem = (px: number) => `${px / 16}rem`

/**
 * Spreadsheet-style results grid (md and up; phones get <ResultCard>): sticky
 * header, sticky row-number and name columns, single-line cells, one-tap call
 * and WhatsApp in the phone cell. Click a row (or its expand button) to open
 * the full record. Scrolls inside its own container.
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
  prospectColumn = true,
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
  /** Show «سبب الاختيار» / «تبدأ الكلام إزاي» (campaigns with first messages). */
  aiColumns?: boolean
  /** Show the «حالة التواصل» column. */
  prospectColumn?: boolean
}) {
  const aiCols = aiColumns ? AI_COLUMNS : []
  const selectable = !!selected && !!onToggle
  const allChecked = selectable && rows.length > 0 && rows.every((r) => selected!.has(r.resultId))
  const someChecked = selectable && !allChecked && rows.some((r) => selected!.has(r.resultId))
  const [nameCol, ...restCols] = RESULT_COLUMNS
  const th = "h-11 border-b border-e border-border bg-muted px-3 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap"
  const td = "h-11 overflow-hidden border-b border-e border-border px-3 align-middle whitespace-nowrap"
  const totalWidth = rem(
    NUM_W + RESULT_COLUMNS.reduce((s, c) => s + c.width, 0) + aiCols.reduce((s, c) => s + c.width, 0) + (prospectColumn ? PROSPECT_W : 0) + (renderStatus ? 130 : 0),
  )

  return (
    <table className="min-w-full table-fixed border-separate border-spacing-0 text-sm text-foreground" style={{ width: totalWidth }}>
      <caption className="sr-only">{caption}</caption>
      <colgroup>
        <col style={{ width: rem(NUM_W) }} />
        <col style={{ width: rem(nameCol.width) }} />
        {aiCols.map((c) => (
          <col key={c.key} style={{ width: rem(c.width) }} />
        ))}
        {prospectColumn ? <col style={{ width: rem(PROSPECT_W) }} /> : null}
        {restCols.map((c) => (
          <col key={c.key} style={{ width: rem(c.width) }} />
        ))}
        {renderStatus ? <col style={{ width: rem(130) }} /> : null}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={cn(th, "sticky start-0 top-0 z-30 px-0")} style={{ width: rem(NUM_W) }}>
            <span className="flex items-center justify-center gap-2">
              {selectable ? (
                <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(v) => onToggleAll?.(v === true)} aria-label="اختيار كل العملاء في الصفحة" />
              ) : (
                <span className="text-xs font-normal text-subtle-foreground">#</span>
              )}
            </span>
          </th>
          <th scope="col" className={cn(th, "sticky top-0 z-30")} style={{ insetInlineStart: rem(NUM_W) }}>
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
          {prospectColumn ? (
            <th scope="col" className={cn(th, "sticky top-0 z-20")}>
              <span className="flex items-center gap-1.5">
                <HueDot hue="violet" icon={<Star />} size="xs" />
                حالة التواصل
              </span>
            </th>
          ) : null}
          {restCols.map((c) => (
            <th key={c.key} scope="col" className={cn(th, "sticky top-0 z-20")}>
              <ColumnLabel col={c} />
            </th>
          ))}
          {renderStatus ? (
            <th scope="col" className={cn(th, "sticky top-0 z-20 border-e-0")}>
              {statusLabel}
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const isSel = !!selected?.has(r.resultId)
          const rowBg = isSel ? "bg-accent" : "bg-card group-hover:bg-canvas"
          return (
            <tr key={r.resultId} className={cn("group", onOpen && "cursor-pointer")} data-state={isSel ? "selected" : undefined} onClick={() => onOpen?.(r)}>
              <td className={cn(td, rowBg, "sticky start-0 z-10 px-0")} onClick={(e) => selectable && e.stopPropagation()}>
                <span className="flex items-center justify-center gap-1.5">
                  {selectable ? <Checkbox checked={isSel} onCheckedChange={() => onToggle!(r.resultId)} aria-label={`اختيار ${r.name}`} /> : null}
                  <span className="num w-6 text-center text-xs text-subtle-foreground">{formatNumber(startIndex + i + 1)}</span>
                </span>
              </td>
              <td className={cn(td, rowBg, "sticky z-10 font-semibold")} style={{ insetInlineStart: rem(NUM_W) }}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{r.name}</span>
                  {r.isDemo ? <StatusPill label="تجريبي" tone="warning" className="h-6 px-2" /> : null}
                  {onOpen ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(r)
                      }}
                      aria-label={`افتح تفاصيل ${r.name}`}
                      className={cn("ms-auto flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground opacity-0 shadow-xs transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100", focusRing)}
                    >
                      <Maximize2 className="size-3.5" aria-hidden />
                    </button>
                  ) : null}
                </span>
              </td>
              {aiCols.map((c) => (
                <td key={c.key} className={cn(td, rowBg)}>
                  <AiCell col={c.key} r={r} />
                </td>
              ))}
              {prospectColumn ? (
                <td className={cn(td, rowBg)}>
                  <ProspectCell r={r} />
                </td>
              ) : null}
              {restCols.map((c) => (
                <td key={c.key} className={cn(td, rowBg)}>
                  <Cell col={c.key} r={r} />
                </td>
              ))}
              {renderStatus ? (
                <td className={cn(td, rowBg, "border-e-0")} onClick={(e) => e.stopPropagation()}>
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
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-3 py-3">
      <dt className="flex items-center gap-2 text-meta text-muted-foreground">
        <HueDot hue={col.hue} icon={<col.icon />} size="xs" />
        {col.label}
      </dt>
      <dd className="min-w-0 text-sm text-foreground">{children}</dd>
    </div>
  )
}

const sheetAction = cn(
  "inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-canvas",
  focusRing,
)

/** Full record view. */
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
  const c = row ? leadContact(row) : null
  return (
    <Sheet open={!!row} onOpenChange={onOpenChange}>
      <SheetContent side="left" className={cn("w-full gap-0 p-0", row?.insight ? "sm:max-w-xl" : "sm:max-w-md")}>
        {row && c ? (
          <>
            <SheetHeader className="border-b border-border bg-canvas p-5 pe-14">
              <SheetTitle className="text-h3 font-semibold leading-snug">{row.name}</SheetTitle>
              <SheetDescription className="text-meta">{[row.category, row.area].filter(Boolean).join(" · ")}</SheetDescription>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {row.visibility === "PREVIEW" ? <StatusPill label="معاينة" tone="warning" dot /> : <StatusPill label="مفتوح" tone="success" dot />}
                {row.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                <StatusPill label={FRESHNESS[row.freshness].label} tone="neutral" />
              </div>
              {!c.locked && !row.isDemo ? (
                <div className="flex gap-2 pt-3" role="group" aria-label={`تواصل مع ${row.name}`}>
                  {c.tel ? (
                    <a href={c.tel} className={sheetAction}>
                      <Phone className="size-4" aria-hidden /> اتصل
                    </a>
                  ) : null}
                  {c.whatsapp ? (
                    <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" className={sheetAction}>
                      <MessageCircle className="size-4 text-success" aria-hidden /> واتساب
                    </a>
                  ) : null}
                  <a href={c.map} target="_blank" rel="noopener noreferrer" className={sheetAction}>
                    <MapPin className="size-4" aria-hidden /> خريطة
                  </a>
                </div>
              ) : null}
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-5">
              {row.visibility === "UNLOCKED" ? (
                <div className="border-b border-border py-4">
                  <p className="mb-2 text-meta text-muted-foreground">حالة التواصل</p>
                  <ProspectStatusControl key={row.resultId} row={row} onChanged={() => onStatusChanged?.()} />
                </div>
              ) : null}
              {row.insight ? (
                <div className="border-b border-border">
                  <InsightSections key={row.resultId} row={row} insight={row.insight} />
                </div>
              ) : null}
              {row.quality?.activity ? <QualitySection q={row.quality} /> : null}
              <h3 className="pt-4 text-sm font-semibold text-foreground">بيانات العميل</h3>
              <dl className="divide-y divide-border">
                <FieldRow col={col("phone")}>
                  {row.fields.phone === "MISSING" || row.phones.length === 0 ? (
                    <Missing state="MISSING" />
                  ) : (
                    <span className="space-y-1.5">
                      {row.phones.map((p) => (
                        <span key={p} className="flex items-center justify-between gap-2">
                          <bdi dir="ltr" className="num whitespace-nowrap">
                            {row.fields.phone === "AVAILABLE" ? displayPhone(p) : p}
                          </bdi>
                          {row.fields.phone === "AVAILABLE" ? <CopyButton value={p} label={`انسخ ${p}`} /> : null}
                        </span>
                      ))}
                      {row.fields.phone === "HIDDEN" ? <span className="block text-xs text-subtle-foreground">مخفي جزئيًا</span> : null}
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
                          <bdi dir="ltr" className="break-all">
                            {e}
                          </bdi>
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
                    <bdi dir="ltr" className="text-muted-foreground">
                      {row.website}
                    </bdi>
                  ) : (
                    <a href={websiteHref(row.website)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className={cn("inline-flex items-center gap-1 break-all rounded-sm text-primary hover:underline", focusRing)}>
                      {websiteLabel(row.website)} <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  )}
                </FieldRow>
                <FieldRow col={col("area")}>
                  <span className="block">{row.area}</span>
                  {row.fields.address === "AVAILABLE" && row.address ? <span className="mt-0.5 block text-meta text-muted-foreground">{row.address}</span> : row.fields.address === "HIDDEN" ? <Missing state="HIDDEN" /> : null}
                </FieldRow>
                <FieldRow col={col("category")}>{row.category ?? <Missing state="MISSING" />}</FieldRow>
                {row.socialLinks.length ? (
                  <div className="py-3">
                    <p className="mb-1.5 text-meta text-muted-foreground">روابط تانية</p>
                    <ul className="space-y-1">
                      {row.socialLinks.map((l) => (
                        <li key={l}>
                          <a href={websiteHref(l)} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className={cn("break-all rounded-sm text-sm text-primary hover:underline", focusRing)}>
                            {websiteLabel(l)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <FieldRow col={col("source")}>
                  <span className="block">{row.source}</span>
                  <span className={cn("block text-meta", FRESHNESS[row.freshness].text)}>اتجاب من المصدر {formatDate(row.lastCheckedAt)}</span>
                </FieldRow>
                <FieldRow col={col("coverage")}>
                  <span className="num">{formatNumber(Math.round(row.coverageScore))}%</span>
                  <span className="block text-meta text-muted-foreground">بيقيس الحقول الموجودة — مش تأكيد إن البيانات صحيحة أو إن النشاط شغال.</span>
                </FieldRow>
              </dl>
            </div>
            {actions ? <div className="flex flex-wrap gap-2 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{actions(row)}</div> : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
