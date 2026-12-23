"use client"

import { useEffect, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { Lock, MapPin, MessageCircle, Phone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { focusRing } from "@/components/kit"
import { api } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { normalizeEgyptMobile, waMeLink } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"
import { PROSPECT_STATUS, errorMessage, type ProspectStatus, type ResultRow } from "./shared"

/* ------------------------------------------------------------------ */
/* Contact links (pure, unit-tested)                                   */
/* ------------------------------------------------------------------ */

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩"
const western = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))

/** `tel:` href for any phone: Egyptian mobiles in E.164 (+2010…), other numbers digits-only. Null when unusable. */
export function telHref(raw: string | null | undefined): string | null {
  if (!raw) return null
  const mobile = normalizeEgyptMobile(raw)
  if (mobile) return `tel:${mobile}`
  let s = western(raw).replace(/[^\d+]/g, "")
  if (s.startsWith("00")) s = `+${s.slice(2)}`
  const digits = s.replace(/\D/g, "")
  return digits.length >= 5 && digits.length <= 15 ? `tel:${s}` : null
}

/** Egyptian mobiles read as «010 1234 5678» whatever format the source used; anything else as delivered. */
export function displayPhone(raw: string): string {
  const m = normalizeEgyptMobile(raw)
  if (!m) return raw
  const n = `0${m.slice(3)}`
  return `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7)}`
}

/** wa.me link — Egyptian mobiles only (landlines can't receive WhatsApp). Optional prefilled first message. */
export function whatsappHref(raw: string | null | undefined, text?: string | null): string | null {
  const mobile = normalizeEgyptMobile(raw)
  return mobile ? waMeLink(mobile, text) : null
}

/** Google Maps search for the business (name + address, or name + area). */
export function mapsHref(r: Pick<ResultRow, "name" | "area" | "address">): string {
  const q = [r.name, r.address || r.area].filter(Boolean).join("، ")
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

export interface LeadContact {
  /** The phone shown on the card (as delivered). */
  phone: string | null
  tel: string | null
  whatsapp: string | null
  map: string
  /** Contact data is hidden (preview) — no contact buttons. */
  locked: boolean
}

/** The one-tap actions for a delivered lead. Prefers the first number WhatsApp can reach. */
export function leadContact(r: ResultRow): LeadContact {
  const locked = r.visibility === "PREVIEW" || r.fields.phone === "HIDDEN"
  const phones = r.fields.phone === "MISSING" ? [] : r.phones
  const wa = locked ? null : phones.find((p) => normalizeEgyptMobile(p)) ?? null
  const phone = wa ?? phones[0] ?? null
  return {
    phone,
    tel: locked ? null : telHref(phone),
    whatsapp: locked ? null : whatsappHref(wa, r.insight?.whatsappMessage ?? null),
    map: mapsHref(r),
    locked,
  }
}

/* ------------------------------------------------------------------ */
/* Lead status (جديد → اتواصلت → مهتم)                                 */
/* ------------------------------------------------------------------ */

const SEGMENTS: { value: ProspectStatus; label: string }[] = [
  { value: "NEW", label: PROSPECT_STATUS.NEW.label },
  { value: "CONTACTED", label: PROSPECT_STATUS.CONTACTED.label },
  { value: "INTERESTED", label: PROSPECT_STATUS.INTERESTED.label },
]

/** Which segment is lit for a stored status (SAVED reads as «جديد»: not contacted yet). */
export function segmentOf(s: ProspectStatus): ProspectStatus | null {
  if (s === "CONTACTED" || s === "INTERESTED") return s
  if (s === "NOT_INTERESTED") return null
  return "NEW"
}

/** Optimistic prospect-status change (PATCH /api/results/:id). */
export function useLeadStatus(row: ResultRow, onChanged?: (s: ProspectStatus) => void) {
  const [status, setStatus] = useState<ProspectStatus>(row.prospectStatus)
  const [busy, setBusy] = useState(false)
  // A newer copy of the row (e.g. after a change in the record sheet) wins.
  useEffect(() => setStatus(row.prospectStatus), [row.prospectStatus])
  async function change(next: ProspectStatus) {
    if (next === status || busy) return
    const prev = status
    setStatus(next)
    setBusy(true)
    try {
      await api(`/api/results/${row.resultId}`, { method: "PATCH", body: { prospectStatus: next } })
      if (next !== "NEW") toast.success(`«${row.name}»: ${PROSPECT_STATUS[next].label}`)
      onChanged?.(next)
    } catch (e) {
      setStatus(prev)
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return { status, busy, change }
}

export function LeadStatusSegments({ status, busy, onChange, name }: { status: ProspectStatus; busy?: boolean; onChange: (s: ProspectStatus) => void; name: string }) {
  const lit = segmentOf(status)
  return (
    <div role="radiogroup" aria-label={`حالة التواصل مع ${name}`} className="grid h-13 grid-cols-3 gap-1 rounded-lg bg-secondary p-1">
      {SEGMENTS.map((s) => {
        const on = lit === s.value
        return (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={busy && !on}
            onClick={() => onChange(s.value)}
            className={cn(
              "inline-flex h-full items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold transition-colors duration-[var(--dur-2)]",
              on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              focusRing,
            )}
          >
            {on && s.value !== "NEW" ? <span aria-hidden className={cn("size-1.5 rounded-full", s.value === "INTERESTED" ? "bg-success" : "bg-warning")} /> : null}
            {s.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* The card                                                            */
/* ------------------------------------------------------------------ */

const action =
  "inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-sm font-semibold text-foreground shadow-xs transition-colors duration-[var(--dur-1)] hover:bg-canvas"
const actionOff = "inline-flex h-12 min-w-0 flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted px-2 text-sm font-semibold text-muted-foreground"

/**
 * Mobile statement card for one lead (design-system-b §1.3 «Results on mobile»):
 * name, type · area, source + date, the phone, then 3 equal one-tap actions
 * (اتصل · واتساب · خريطة, 48px) and the status control «جديد · اتواصلت · مهتم».
 * Tapping the card body opens the full record.
 */
export function ResultCard({
  row,
  index,
  onOpen,
  onStatusChanged,
  onUnlock,
  selected,
  onToggle,
  extra,
}: {
  row: ResultRow
  /** 1-based position in the campaign. */
  index?: number
  onOpen?: (r: ResultRow) => void
  onStatusChanged?: (s: ProspectStatus) => void
  /** Preview rows: open the contact data with balance. */
  onUnlock?: (r: ResultRow) => void
  selected?: boolean
  onToggle?: (id: string) => void
  extra?: ReactNode
}) {
  const c = leadContact(row)
  const st = useLeadStatus(row, onStatusChanged)
  const demo = row.isDemo
  const sub = [row.category, row.area].filter(Boolean).join(" · ")

  function contacted(channel: "call" | "whatsapp") {
    // Activation nudge: a one-tap way to record the contact (never automatic).
    if (st.status === "NEW" || st.status === "SAVED") {
      toast(channel === "call" ? `كلّمت «${row.name}»؟` : `بعت لـ«${row.name}» واتساب؟`, {
        description: "علّمه «اتواصلت» عشان تتابع معاه.",
        action: { label: "اتواصلت", onClick: () => void st.change("CONTACTED") },
      })
    }
  }

  return (
    <article
      aria-label={row.name}
      data-state={selected ? "selected" : undefined}
      className={cn("overflow-hidden rounded-2xl border bg-card shadow-card", selected ? "border-primary/40 ring-2 ring-primary/15" : "border-border")}
    >
      <div className="flex items-start gap-3 px-4 pt-4">
        {onToggle ? (
          <label className="-ms-1 -mt-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg">
            <input type="checkbox" checked={!!selected} onChange={() => onToggle(row.resultId)} className="size-5 accent-primary" aria-label={`اختيار ${row.name}`} />
          </label>
        ) : null}
        <button type="button" onClick={() => onOpen?.(row)} className={cn("min-w-0 flex-1 rounded-md text-start", focusRing)}>
          <span className="sr-only">افتح تفاصيل</span>
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 truncate text-h3 font-semibold text-foreground">{row.name}</span>
            {index ? (
              <span className="num ms-auto shrink-0 text-xs font-medium text-subtle-foreground" aria-hidden>
                #{index}
              </span>
            ) : null}
          </span>
          {sub ? <span className="mt-0.5 block truncate text-meta text-muted-foreground">{sub}</span> : null}
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 items-center gap-1 rounded-md bg-muted px-2 text-xs font-medium text-muted-foreground">
              {row.source}
              <span aria-hidden>·</span>
              {formatDate(row.lastCheckedAt || row.deliveredAt, false)}
            </span>
            {demo ? <Badge tone="warning">تجريبي</Badge> : null}
            {row.prospectStatus === "NOT_INTERESTED" ? <Badge tone="neutral">{PROSPECT_STATUS.NOT_INTERESTED.label}</Badge> : null}
          </span>
          {c.phone ? (
            <span className="mt-2 block">
              <bdi dir="ltr" className={cn("num text-base font-semibold", c.locked ? "text-muted-foreground" : "text-foreground")}>
                {c.locked ? c.phone : displayPhone(c.phone)}
              </bdi>
            </span>
          ) : (
            <span className="mt-2 block text-meta text-subtle-foreground">مفيش رقم تليفون</span>
          )}
        </button>
      </div>

      {c.locked ? (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-meta text-muted-foreground">
          <Lock className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">بيانات التواصل مخفية في المعاينة</span>
          {onUnlock ? (
            <button type="button" onClick={() => onUnlock(row)} className={cn("h-11 shrink-0 rounded-md px-3 text-sm font-semibold text-primary hover:bg-accent", focusRing)}>
              افتحها
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex gap-2 px-4 pt-3" role="group" aria-label={`تواصل مع ${row.name}`}>
          {c.tel && !demo ? (
            <a href={c.tel} onClick={() => contacted("call")} className={cn(action, "border-primary/20 bg-accent text-primary hover:bg-primary/15", focusRing)}>
              <Phone className="size-[1.125rem]" aria-hidden /> اتصل
            </a>
          ) : (
            <span className={actionOff} aria-disabled="true" title={demo ? "رقم تجريبي" : "مفيش رقم"}>
              <Phone className="size-[1.125rem]" aria-hidden /> اتصل
            </span>
          )}
          {c.whatsapp && !demo ? (
            <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => contacted("whatsapp")} className={cn(action, "border-success/20 bg-success-soft text-success-ink hover:bg-success/15", focusRing)}>
              <MessageCircle className="size-[1.125rem] text-success" aria-hidden /> واتساب
            </a>
          ) : (
            <span className={actionOff} aria-disabled="true" title={demo ? "رقم تجريبي" : "الرقم مش موبايل"}>
              <MessageCircle className="size-[1.125rem]" aria-hidden /> واتساب
            </span>
          )}
          <a href={c.map} target="_blank" rel="noopener noreferrer" className={cn(action, focusRing)}>
            <MapPin className="size-[1.125rem]" aria-hidden /> خريطة
          </a>
        </div>
      )}

      <div className="px-4 pb-4 pt-3">
        {row.visibility === "UNLOCKED" ? (
          <LeadStatusSegments status={st.status} busy={st.busy} onChange={(s) => void st.change(s)} name={row.name} />
        ) : null}
        {extra}
      </div>
    </article>
  )
}
