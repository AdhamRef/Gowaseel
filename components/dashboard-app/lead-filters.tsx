"use client"

import type { ReactNode } from "react"
import { ChevronDown, Filter } from "lucide-react"
import { HueDot, focusRing } from "@/components/kit"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { leadFiltersCopy, type LeadFiltersDict } from "@/content/copy/lead-filters"
import { fill, type Locale } from "@/content/copy/quality"

/** Mirrors server/discovery/filters.ts (the server validates and canonicalizes). */
export interface LeadFiltersValue {
  minRating?: number | null
  ratingMode?: "require" | "prefer"
  minReviews?: number | null
  statuses?: ("OPERATIONAL" | "CLOSED_TEMPORARILY")[]
  verified?: "any" | "prefer" | "require"
  preferWebsite?: boolean
  excludeTerms?: string[]
  includeTerms?: string[]
  excludeUnknown?: boolean
  includeTemporarilyClosed?: boolean
  minActivity?: "any" | "medium" | "high"
  excludeUnknownStatus?: boolean
  checkReviewRecency?: boolean
  checkWebsites?: boolean
}

export type Support = "SERVER" | "LOCAL" | "ENRICHMENT" | "UNSUPPORTED"
export type FilterSupportMap = Partial<Record<string, Support>>

/** Research-depth availability from the estimate (usage limits only — no invented prices). */
export interface EnrichmentInfo {
  reviewRecency: { available: boolean; maxChecksPerCampaign: number; reviewsPerPlace: number; extraCredits: number }
  websiteCheck: { available: boolean; extraCredits: number }
}

type Kind = keyof LeadFiltersDict["kind"]

const ANY = "__any__"
const splitTerms = (s: string) => s.split(/[,،\n]/).map((x) => x.trim()).filter((x) => x.length >= 2).slice(0, 20)
const isOn = (s: Support | undefined) => s === "SERVER" || s === "LOCAL" || s === "ENRICHMENT"

/** Only the filters that actually do something (null when nothing is set). */
export function cleanFilters(f: LeadFiltersValue): LeadFiltersValue | null {
  const out: LeadFiltersValue = {}
  if (f.minRating) {
    out.minRating = f.minRating
    if (f.ratingMode === "prefer") out.ratingMode = "prefer"
  }
  if (f.minReviews) out.minReviews = f.minReviews
  if (f.statuses?.length === 1) out.statuses = f.statuses
  if (f.verified && f.verified !== "any") out.verified = f.verified
  if (f.preferWebsite) out.preferWebsite = true
  if (f.excludeTerms?.length) out.excludeTerms = f.excludeTerms
  if (f.includeTerms?.length) out.includeTerms = f.includeTerms
  const hard = (!!out.minRating && out.ratingMode !== "prefer") || !!out.minReviews || !!out.statuses || out.verified === "require"
  if (f.excludeUnknown && hard) out.excludeUnknown = true
  if (f.includeTemporarilyClosed) out.includeTemporarilyClosed = true
  if (f.minActivity && f.minActivity !== "any") out.minActivity = f.minActivity
  if (f.excludeUnknownStatus) out.excludeUnknownStatus = true
  if (f.checkReviewRecency) out.checkReviewRecency = true
  if (f.checkWebsites) out.checkWebsites = true
  return Object.keys(out).length ? out : null
}

function Badge({ tone, children }: { tone: "ok" | "muted" | "bad" | "kind"; children: ReactNode }) {
  const cls = { ok: "bg-emerald-50 text-emerald-800", muted: "bg-[#f1f1ef] text-muted-foreground", bad: "bg-[#fdf0f2] text-[#b4213f]", kind: "border border-border bg-white text-foreground" }[tone]
  return <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold", cls)}>{children}</span>
}

function SupportBadge({ support, t }: { support?: Support; t: LeadFiltersDict }) {
  const s = support ?? "UNSUPPORTED"
  return <Badge tone={s === "SERVER" ? "ok" : s === "UNSUPPORTED" ? "bad" : "muted"}>{t.support[s]}</Badge>
}

function Row({ id, label, hint, kind, support, t, children }: { id: string; label: string; hint?: string; kind: Kind; support?: Support; t: LeadFiltersDict; children: ReactNode }) {
  const off = !isOn(support)
  return (
    <div className={cn("rounded-xl border border-border bg-white p-3.5", off && "opacity-60")}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span id={`${id}-label`} className="text-sm font-semibold text-foreground">
          {label}
        </span>
        <Badge tone="kind">{t.kind[kind]}</Badge>
        <SupportBadge support={support} t={t} />
      </div>
      <fieldset disabled={off} aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined} className="min-w-0">
        {children}
      </fieldset>
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-xs leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn("h-9 rounded-lg border px-3 text-xs font-semibold", value === o.v ? "border-foreground bg-foreground text-white" : "border-border bg-white hover:bg-[#fafaf9]", focusRing)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function NumberSelect({ value, options, onChange, label, anyLabel, locale }: { value: number | null | undefined; options: number[]; onChange: (v: number | null) => void; label: string; anyLabel: string; locale: Locale }) {
  return (
    <Select value={value ? String(value) : ANY} onValueChange={(v) => onChange(v === ANY ? null : Number(v))}>
      <SelectTrigger aria-label={label} className="h-10 w-full rounded-lg bg-[#fafaf9] text-sm sm:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{anyLabel}</SelectItem>
        {options.map((n) => (
          <SelectItem key={n} value={String(n)}>
            {n.toLocaleString(locale === "en" ? "en-US" : "ar-EG")}+
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Check({ id, checked, onChange, label, hint, disabled }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label htmlFor={id} className={cn("flex items-start gap-2 text-sm text-foreground", disabled && "cursor-not-allowed opacity-60")}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-describedby={hint ? `${id}-hint` : undefined} className="mt-1 h-4 w-4 accent-foreground" />
      <span>
        {label}
        {hint ? (
          <span id={`${id}-hint`} className="block text-xs leading-5 text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  )
}

/**
 * Contact requirements: phone (condition), website (none / preference /
 * condition), email (unavailable with the current source — shown, not hidden).
 */
export function ContactRequirements({
  requirePhone,
  onRequirePhone,
  requireWebsite,
  preferWebsite,
  onWebsite,
  locale = "ar",
}: {
  requirePhone: boolean
  onRequirePhone: (v: boolean) => void
  requireWebsite: boolean
  preferWebsite: boolean
  onWebsite: (v: { requireWebsite: boolean; preferWebsite: boolean }) => void
  locale?: Locale
}) {
  const t = leadFiltersCopy(locale)
  const c = t.contact
  const website = requireWebsite ? "require" : preferWebsite ? "prefer" : "any"
  return (
    <section dir={locale === "en" ? "ltr" : "rtl"} lang={locale} aria-labelledby="contact-req-title" className="mt-5 space-y-3">
      <p id="contact-req-title" className="text-sm font-semibold text-foreground">
        {c.title}
      </p>
      <Row id="req-phone" label={c.phone} hint={c.phoneHint} kind="HARD" support="LOCAL" t={t}>
        <Check id="req-phone-input" checked={requirePhone} onChange={onRequirePhone} label={c.phoneRequired} />
      </Row>
      <Row id="req-website" label={c.website} hint={c.websiteHint} kind={website === "prefer" ? "PREFERENCE" : "HARD"} support="LOCAL" t={t}>
        <Choice
          label={c.website}
          value={website}
          onChange={(v) => onWebsite({ requireWebsite: v === "require", preferWebsite: v === "prefer" })}
          options={[
            { v: "any", label: c.websiteAny },
            { v: "prefer", label: c.websitePrefer },
            { v: "require", label: c.websiteRequire },
          ]}
        />
      </Row>
      <Row id="req-email" label={c.email} kind="HARD" support="UNSUPPORTED" t={t}>
        <p className="text-xs leading-5 text-muted-foreground">{c.emailUnavailable}</p>
      </Row>
    </section>
  )
}

/**
 * Advanced lead filters + research depth (collapsed by default). Each row
 * says whether it excludes, only orders, or needs a separate check, and how
 * the active source honours it; what the source can't honour is disabled,
 * never silently ignored.
 */
export function LeadFilters({
  value,
  onChange,
  support,
  enrichment,
  open,
  onToggle,
  locale = "ar",
}: {
  value: LeadFiltersValue
  onChange: (v: LeadFiltersValue) => void
  support: FilterSupportMap
  enrichment?: EnrichmentInfo | null
  open: boolean
  onToggle: () => void
  locale?: Locale
}) {
  const t = leadFiltersCopy(locale)
  const set = (patch: Partial<LeadFiltersValue>) => onChange({ ...value, ...patch })
  const active = cleanFilters({ ...value, preferWebsite: false })
  const hard = !!active && ((!!active.minRating && active.ratingMode !== "prefer") || !!active.minReviews || !!active.statuses || active.verified === "require")
  const status = value.excludeUnknownStatus ? "op" : value.includeTemporarilyClosed ? "temp" : "unknown"
  const reviewOk = support.reviewRecency === "ENRICHMENT" && (enrichment?.reviewRecency.available ?? true)
  const websiteOk = support.websiteCheck === "ENRICHMENT" && (enrichment?.websiteCheck.available ?? true)
  return (
    <section dir={locale === "en" ? "ltr" : "rtl"} lang={locale} className="mt-5 rounded-2xl border border-border bg-[#fafaf9]" aria-labelledby="lead-filters-title">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="lead-filters-body" className={cn("flex w-full items-center gap-3 p-4 text-start", focusRing)}>
        <HueDot hue="violet" icon={<Filter />} />
        <span className="min-w-0 flex-1">
          <span id="lead-filters-title" className="block text-sm font-bold text-foreground">
            {t.advanced.title}{" "}
            {active ? <span className="font-medium text-muted-foreground">· {fill(t.advanced.active, { n: Object.keys(active).length.toLocaleString(locale === "en" ? "en-US" : "ar-EG") })}</span> : null}
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">{t.advanced.summary}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div id="lead-filters-body" className="space-y-3 border-t border-border p-4">
          <p className="text-xs leading-5 text-muted-foreground">{t.advanced.intro}</p>

          <Row id="f-status" label={t.status.label} hint={t.status.hint} kind="HARD" support={support.statuses} t={t}>
            <Choice
              label={t.status.label}
              value={status}
              onChange={(v) => set({ excludeUnknownStatus: v === "op" ? true : undefined, includeTemporarilyClosed: v === "temp" ? true : undefined, statuses: undefined })}
              options={[
                { v: "unknown", label: t.status.allowUnknown },
                { v: "op", label: t.status.operationalOnly },
                { v: "temp", label: t.status.includeTemp },
              ]}
            />
          </Row>

          <Row id="f-activity" label={t.activity.label} hint={t.activity.hint} kind={value.minActivity && value.minActivity !== "any" ? "HARD" : "PREFERENCE"} support="LOCAL" t={t}>
            <Choice
              label={t.activity.label}
              value={value.minActivity ?? "any"}
              onChange={(v) => set({ minActivity: v === "any" ? undefined : v })}
              options={[
                { v: "any", label: t.activity.any },
                { v: "medium", label: t.activity.medium },
                { v: "high", label: t.activity.high },
              ]}
            />
          </Row>

          <Row id="f-rating" label={t.rating.label} hint={t.rating.hint} kind={value.ratingMode === "prefer" ? "PREFERENCE" : "HARD"} support={support.minRating} t={t}>
            <div className="flex flex-wrap items-center gap-2">
              <NumberSelect label={t.rating.label} anyLabel={t.rating.any} value={value.minRating} options={[3.5, 4, 4.5]} onChange={(v) => set({ minRating: v })} locale={locale} />
              {value.minRating ? (
                <Choice
                  label={t.rating.label}
                  value={value.ratingMode ?? "require"}
                  onChange={(v) => set({ ratingMode: v })}
                  options={[
                    { v: "require", label: t.rating.require },
                    { v: "prefer", label: t.rating.prefer },
                  ]}
                />
              ) : null}
            </div>
          </Row>

          <Row id="f-reviews" label={t.reviews.label} hint={t.reviews.hint} kind="HARD" support={support.minReviews} t={t}>
            <NumberSelect label={t.reviews.label} anyLabel={t.reviews.any} value={value.minReviews} options={[5, 20, 50, 100]} onChange={(v) => set({ minReviews: v })} locale={locale} />
          </Row>

          <Row id="f-verified" label={t.verified.label} hint={t.verified.hint} kind={value.verified === "prefer" ? "PREFERENCE" : "HARD"} support={support.verified} t={t}>
            <Choice
              label={t.verified.label}
              value={value.verified ?? "any"}
              onChange={(v) => set({ verified: v })}
              options={[
                { v: "any", label: t.verified.any },
                { v: "prefer", label: t.verified.prefer },
                { v: "require", label: t.verified.require },
              ]}
            />
          </Row>

          <Row id="f-include" label={t.include.label} hint={t.include.hint} kind="HARD" support={support.includeTerms} t={t}>
            <Input aria-label={t.include.label} placeholder={t.include.placeholder} className="h-10 bg-white" defaultValue={value.includeTerms?.join(locale === "en" ? ", " : "، ") ?? ""} onBlur={(e) => set({ includeTerms: splitTerms(e.target.value) })} />
          </Row>

          <Row id="f-exclude" label={t.exclude.label} hint={t.exclude.hint} kind="HARD" support={support.excludeTerms} t={t}>
            <Input aria-label={t.exclude.label} placeholder={t.exclude.placeholder} className="h-10 bg-white" defaultValue={value.excludeTerms?.join(locale === "en" ? ", " : "، ") ?? ""} onBlur={(e) => set({ excludeTerms: splitTerms(e.target.value) })} />
          </Row>

          {hard ? (
            <div className="rounded-xl border border-border bg-white p-3.5">
              <Check id="f-unknown" checked={!!value.excludeUnknown} onChange={(v) => set({ excludeUnknown: v })} label={t.unknown.label} hint={t.unknown.hint} />
            </div>
          ) : null}

          <div className="rounded-xl border border-border bg-white p-3.5" role="group" aria-labelledby="f-depth-title" aria-describedby="f-depth-hint">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span id="f-depth-title" className="text-sm font-semibold text-foreground">
                {t.depth.title}
              </span>
              <Badge tone="kind">{t.kind.CHECK}</Badge>
            </div>
            <p id="f-depth-hint" className="mb-3 text-xs leading-5 text-muted-foreground">
              {t.depth.hint}
            </p>
            <div className="space-y-3">
              <p className="text-xs font-semibold text-foreground">✓ {t.depth.basic}</p>
              <div className="flex flex-wrap items-start gap-2">
                <Check
                  id="f-review-recency"
                  checked={!!value.checkReviewRecency && reviewOk}
                  disabled={!reviewOk}
                  onChange={(v) => set({ checkReviewRecency: v || undefined })}
                  label={t.depth.review}
                  hint={reviewOk ? fill(t.depth.reviewHint, { max: (enrichment?.reviewRecency.maxChecksPerCampaign ?? 0).toLocaleString(locale === "en" ? "en-US" : "ar-EG") }) : t.depth.unavailable}
                />
                <SupportBadge support={support.reviewRecency} t={t} />
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <Check id="f-website-check" checked={!!value.checkWebsites && websiteOk} disabled={!websiteOk} onChange={(v) => set({ checkWebsites: v || undefined })} label={t.depth.website} hint={websiteOk ? t.depth.websiteHint : t.depth.unavailable} />
                <SupportBadge support={support.websiteCheck} t={t} />
              </div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Row id="f-email-enrichment" label={t.depth.emailEnrichment} kind="CHECK" support={support.emailEnrichment} t={t}>
              <p className="text-xs leading-5 text-muted-foreground">{t.depth.emailEnrichmentNote}</p>
            </Row>
            <Row id="f-updated" label={t.depth.updatedRange} kind="HARD" support={support.sourceUpdatedRange} t={t}>
              <p className="text-xs leading-5 text-muted-foreground">{t.depth.updatedRangeNote}</p>
            </Row>
          </div>
        </div>
      ) : null}
    </section>
  )
}
