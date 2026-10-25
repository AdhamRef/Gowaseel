"use client"

import type { ReactNode } from "react"
import { StatusPill } from "@/components/kit"
import { fill, qualityCopy, type Locale, type QualityDict } from "@/content/copy/quality"
import type { ResultQuality } from "./shared"

/**
 * Lead transparency: what the SOURCE reported, which Gowasel CHECKS actually
 * ran (and when), and our rule-based ASSESSMENT — three visibly separate
 * groups. Nothing is shown as checked unless a check ran.
 */

const fmtDate = (iso: string | null | undefined, locale: Locale) =>
  iso ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : null
const fmtNum = (n: number, locale: Locale) => new Intl.NumberFormat(locale === "en" ? "en-US" : "ar-EG").format(n)

function activityOf(t: QualityDict, state: string | null) {
  return t.activity[(state ?? "uncertain") as keyof QualityDict["activity"]] ?? t.activity.uncertain
}

/** Compact grid cell: the assessment label + lower-confidence marker. */
export function QualityCell({ q, locale = "ar" }: { q: ResultQuality | undefined; locale?: Locale }) {
  const t = qualityCopy(locale)
  if (!q?.activity) return <span className="text-xs text-[#bcbcb7]">—</span>
  const a = activityOf(t, q.activity)
  const why = q.activityReasons.map((r) => t.reason[r]).filter(Boolean).join(" · ")
  return (
    <span dir={t.dir} className="flex min-w-0 items-center gap-1.5" title={why || a.label}>
      <StatusPill label={a.label} tone={a.tone} dot />
      {q.tier === "LOWER_CONFIDENCE" ? <span className="shrink-0 text-[0.6875rem] text-muted-foreground">{t.tier.LOWER_CONFIDENCE}</span> : null}
    </span>
  )
}

function Group({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div className="mt-3 rounded-lg border border-border bg-[#fcfcfb] p-3">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <p className="text-[0.6875rem] text-muted-foreground">{note}</p>
      <dl className="mt-2 space-y-1.5 text-[0.8125rem]">{children}</dl>
    </div>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  )
}

function Score({ value, locale }: { value: number; locale: Locale }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="h-1.5 w-12 overflow-hidden rounded-full bg-[#ededea]">
        <span className="block h-full rounded-full bg-foreground/70" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-xs tabular-nums">{fmtNum(pct, locale)}/100</span>
    </span>
  )
}

function Reasons({ codes, t }: { codes: string[]; t: QualityDict }) {
  const items = [...new Set(codes.map((c) => t.reason[c]).filter((x): x is string => !!x))]
  if (!items.length) return null
  return (
    <ul className="mt-1 space-y-0.5 text-start text-xs text-muted-foreground">
      {items.map((x) => (
        <li key={x}>• {x}</li>
      ))}
    </ul>
  )
}

export function QualitySection({ q, locale = "ar" }: { q: ResultQuality | undefined; locale?: Locale }) {
  const t = qualityCopy(locale)
  const u = t.ui
  const when = (iso: string | null | undefined) => (iso ? ` · ${fill(u.on, { date: fmtDate(iso, locale)! })}` : "")
  const p = q?.provider
  const c = q?.checks
  return (
    <section dir={t.dir} lang={locale} className="border-b border-border py-3" aria-label={u.sectionTitle}>
      <h3 className="text-xs font-semibold text-foreground">{u.sectionTitle}</h3>
      {!q?.activity ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{u.legacy}</p>
      ) : (
        <>
          {q.tier === "LOWER_CONFIDENCE" ? <p className="mt-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs text-[#94590b]">{u.lowerTierHint}</p> : null}

          <Group title={u.providerFacts} note={u.providerNote}>
            <Item label={u.status}>
              {t.operatingStatus[(p?.operatingStatus ?? q.operatingStatus) as keyof QualityDict["operatingStatus"]] ?? t.operatingStatus.unknown}
              {p?.operatingStatusAt ? <span className="text-xs text-muted-foreground">{when(p.operatingStatusAt)}</span> : null}
            </Item>
            <Item label={u.rating}>{p?.rating != null ? <span className="tabular-nums">{fmtNum(p.rating, locale)}</span> : <span className="text-xs text-muted-foreground">{u.notProvided}</span>}</Item>
            <Item label={u.reviewCount}>{p?.reviewCount != null ? <span className="tabular-nums">{fmtNum(p.reviewCount, locale)}</span> : <span className="text-xs text-muted-foreground">{u.notProvided}</span>}</Item>
            {q.lastFetchedAt ? <Item label={u.lastFetched}>{fmtDate(q.lastFetchedAt, locale)}</Item> : null}
          </Group>

          <Group title={u.gowaselChecks} note={u.checksNote}>
            <Item label={u.phoneCheck}>
              {c?.phone ? (
                <span className="text-xs">
                  {fill(u.phoneCheckResult, { valid: fmtNum(c.phone.formatValid, locale), total: fmtNum(c.phone.numbers, locale) })}
                  {when(c.phone.checkedAt)}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">{u.notRun}</span>
              )}
            </Item>
            <Item label={u.websiteCheck}>
              {c?.website ? (
                <span className="text-xs">
                  {t.websiteCheck[c.website.status as keyof QualityDict["websiteCheck"]] ?? c.website.status}
                  {when(c.website.checkedAt)}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">{u.notRun}</span>
              )}
            </Item>
            <Item label={u.reviewCheck}>
              {c?.review ? (
                <span className="text-xs">
                  {t.reviewCheck[c.review.status as keyof QualityDict["reviewCheck"]] ?? c.review.status}
                  {when(c.review.checkedAt)}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">{u.notRun}</span>
              )}
            </Item>
            {/* Only a date actually retrieved from the reviews endpoint. */}
            {q.latestReviewAt ? <Item label={u.latestReview}>{fmtDate(q.latestReviewAt, locale)}</Item> : null}
            {q.phoneLineTypes.length ? <Item label={u.lineTypes}>{q.phoneLineTypes.map((x) => t.lineType[x] ?? x).join(locale === "en" ? ", " : "، ")}</Item> : null}
          </Group>

          <Group title={u.assessment} note={u.assessmentNote}>
            <div>
              <dt className="text-xs text-muted-foreground">{u.activity}</dt>
              <dd className="mt-0.5">
                <StatusPill label={activityOf(t, q.activity).label} tone={activityOf(t, q.activity).tone} dot />
                <Reasons codes={q.activityReasons} t={t} />
              </dd>
            </div>
            {q.matchScore !== null ? (
              <div>
                <dt className="text-xs text-muted-foreground">{u.match}</dt>
                <dd className="mt-0.5">
                  <Score value={q.matchScore} locale={locale} />
                  <Reasons codes={q.matchReasons} t={t} />
                </dd>
              </div>
            ) : null}
            {q.contactabilityScore !== null ? (
              <div>
                <dt className="text-xs text-muted-foreground">{u.contact}</dt>
                <dd className="mt-0.5">
                  <Score value={q.contactabilityScore} locale={locale} />
                  <Reasons codes={q.contactReasons} t={t} />
                </dd>
              </div>
            ) : null}
          </Group>
        </>
      )}
    </section>
  )
}
