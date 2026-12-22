"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, Eye, Lightbulb, Loader2, MapPin, MessageCircle, Minus, Pencil, Target } from "lucide-react"
import { ONBOARDING, PREVIEW } from "@/content/copy"
import { buildCampaignPreview } from "@/server/campaigns/preview-templates"
import { recommendPackage } from "@/server/campaigns/recommend"
import { DRAFT_COUNTS, continueUrl, isDraftComplete, loadDraft, saveDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { formatEgp } from "@/lib/client/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FunnelShell } from "./funnel-shell"
import { track } from "@/lib/client/track"

interface PublicPackage {
  key: string
  name: string
  priceMinor: number
  credits: number
  aiInsights: number
  deepResearch: number
}

const DEFAULT_COUNT = 50

function Availability({ on }: { on: boolean }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-success-ink">
      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> {PREVIEW.available}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted-foreground">
      <Minus className="h-3.5 w-3.5" aria-hidden /> {PREVIEW.missing}
    </span>
  )
}

/**
 * Labelled illustrative campaign preview (spec §9) built from the visitor's
 * draft — deterministic templates only: no provider/AI calls, no result
 * counts, no real company names. Only the public package catalog is fetched.
 */
export function PreviewView({ signedIn }: { signedIn: boolean }) {
  const router = useRouter()
  const [d, setD] = useState<CampaignDraft | null>(null)
  const [packages, setPackages] = useState<PublicPackage[] | null>(null)
  const [creditsPerRecord, setCreditsPerRecord] = useState(1)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [trial, setTrial] = useState<{ available: boolean; size: number }>({ available: false, size: 0 })
  const [catalogError, setCatalogError] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const draft = loadDraft()
    if (!draft || !isDraftComplete(draft)) {
      router.replace("/start")
      return
    }
    setD({ ...draft, count: draft.count ?? DEFAULT_COUNT })
    track("preview_viewed", { industry: draft.industry ?? undefined, category: draft.categoryKey ?? undefined, governorate: draft.governorateKey ?? undefined }, { once: "preview_viewed" })
  }, [router])

  useEffect(() => {
    let alive = true
    fetch("/api/packages", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { packages?: PublicPackage[]; creditsPerRecord?: number; aiAvailable?: boolean; trial?: { available: boolean; size: number } } | null) => {
        if (!alive) return
        if (!j) {
          setCatalogError(true)
          setPackages([])
          return
        }
        setAiAvailable(j.aiAvailable === true)
        if (j.trial) setTrial(j.trial)
        setPackages(j.packages ?? [])
        if (typeof j.creditsPerRecord === "number" && j.creditsPerRecord > 0) setCreditsPerRecord(j.creditsPerRecord)
      })
      .catch(() => {
        if (!alive) return
        setCatalogError(true)
        setPackages([])
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (d) saveDraft({ ...d, updatedAt: new Date().toISOString() })
  }, [d])

  const preview = useMemo(() => (d ? buildCampaignPreview(d) : null), [d])
  const count = d?.count ?? DEFAULT_COUNT
  // Only promise AI insights when the live catalog actually sells them.
  const sellsAi = aiAvailable && !!packages?.some((p) => p.aiInsights > 0)
  const fit = useMemo(
    () => (packages ? recommendPackage(packages, { leads: count * creditsPerRecord, ai: sellsAi ? count : 0, research: 0 }) : null),
    [packages, count, creditsPerRecord, sellsAi],
  )

  if (!d || !preview) {
    return (
      <FunnelShell>
        <div className="h-96 w-full max-w-5xl animate-pulse rounded-xl bg-muted" role="status" aria-busy="true" aria-label="جاري التحميل" />
      </FunnelShell>
    )
  }

  const lead = preview.lead
  const edit = (step: number) => {
    saveDraft({ ...d, step, updatedAt: new Date().toISOString() })
    router.push("/start")
  }
  const proceed = () => {
    setBusy(true)
    saveDraft({ ...d, updatedAt: new Date().toISOString() })
    router.push(continueUrl(d, signedIn))
  }

  return (
    <FunnelShell>
      <div className="w-full max-w-5xl">
        <header className="animate-fade-up text-center">
          <Badge tone="warning">{PREVIEW.exampleBadge}</Badge>
          <h1 className="mt-4 font-display text-h1 font-bold text-foreground">{PREVIEW.headline}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-8 text-muted-foreground">{PREVIEW.exampleNote}</p>
        </header>

        {/* Campaign summary */}
        <section aria-labelledby="sum-title" className="mt-10 rounded-xl border bg-card shadow-card p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="sum-title" className="text-lg font-bold text-foreground">
              {PREVIEW.summaryTitle}
            </h2>
            <button type="button" onClick={() => edit(4)} className="inline-flex items-center gap-1 min-h-11 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              <Pencil className="h-3.5 w-3.5" aria-hidden /> {ONBOARDING.steps.summary.edit}
            </button>
          </div>
          <p className="mt-3 text-base leading-8 text-foreground sm:text-lg">{ONBOARDING.steps.summary.sentence(preview.targetLabel, preview.areaLabel, d.offer)}</p>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { icon: Target, k: ONBOARDING.steps.target.eyebrow, v: preview.targetLabel },
              { icon: MapPin, k: ONBOARDING.steps.area.eyebrow, v: preview.areaLabel },
              { icon: Lightbulb, k: "اللي بتبيعه", v: d.offer },
            ].map(({ icon: Icon, k, v }) => (
              <li key={k} className="flex min-w-0 items-start gap-2.5 rounded-lg bg-canvas p-3 ring-1 ring-inset ring-border">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0">
                  <span className="block text-xs text-muted-foreground">{k}</span>
                  <span className="block truncate text-sm font-semibold text-foreground">{v}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          {/* Sample rows */}
          <section aria-labelledby="rows-title" className="min-w-0 overflow-hidden rounded-xl border bg-card shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h2 id="rows-title" className="text-base font-bold text-foreground">
                {PREVIEW.rowsTitle}
              </h2>
              <Badge tone="warning" className="shrink-0 whitespace-nowrap">{PREVIEW.exampleBadge}</Badge>
            </div>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <caption className="sr-only">{`${PREVIEW.rowsTitle} — ${PREVIEW.exampleBadge}`}</caption>
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 text-start font-semibold">الشركة</th>
                    <th scope="col" className="px-3 py-2.5 text-start font-semibold">المنطقة</th>
                    <th scope="col" className="px-3 py-2.5 text-start font-semibold">تليفون</th>
                    <th scope="col" className="px-3 py-2.5 text-start font-semibold">موقع</th>
                    <th scope="col" className="px-3 py-2.5 text-start font-semibold">عنوان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.rows.map((r) => (
                    <tr key={r.label}>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold text-foreground">{r.label}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{r.area}</td>
                      <td className="px-3 py-3"><Availability on={r.hasPhone} /></td>
                      <td className="px-3 py-3"><Availability on={r.hasWebsite} /></td>
                      <td className="px-3 py-3"><Availability on={r.hasAddress} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border px-4 py-3 text-xs leading-6 text-muted-foreground">{PREVIEW.honesty[1]}</p>
          </section>

          {/* AI insight for one example */}
          <section aria-labelledby="lead-title" className="min-w-0 rounded-xl border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 id="lead-title" className="text-base font-bold text-foreground">
                {lead.company}
              </h2>
              <Badge tone="warning" className="shrink-0 whitespace-nowrap">{PREVIEW.exampleBadge}</Badge>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-7">
              {[
                { icon: Eye, k: PREVIEW.sections.relevance, v: lead.relevance },
                { icon: Lightbulb, k: PREVIEW.sections.opportunity, v: lead.opportunity },
              ].map(({ icon: Icon, k, v }) => (
                <div key={k}>
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-primary">
                    <Icon className="h-4 w-4" aria-hidden /> {k}
                  </h3>
                  <p className="mt-1 text-foreground">{v}</p>
                </div>
              ))}
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-primary">
                  <MessageCircle className="h-4 w-4" aria-hidden /> {PREVIEW.sections.opener}
                </h3>
                <p className="mt-1 rounded-xl bg-canvas p-3 text-foreground ring-1 ring-inset ring-border">{lead.opener}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-primary">{PREVIEW.sections.evidence}</h3>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <li>• {PREVIEW.evidenceObserved}</li>
                  <li>• {PREVIEW.evidenceInferred}</li>
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* Plain vs AI */}
        <section aria-labelledby="cmp-title" className="mt-8">
          <h2 id="cmp-title" className="text-center font-display text-h2 font-bold text-foreground">
            {PREVIEW.compare.title}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[PREVIEW.compare.basic, PREVIEW.compare.ai].map((c, n) => (
              <div key={c.title} className={cn("rounded-xl border p-5", n ? "border-primary/30 bg-accent" : "border-border bg-card")}>
                <h3 className={cn("text-base font-bold", n ? "text-primary" : "text-foreground")}>{c.title}</h3>
                <ul className="mt-3 space-y-2 text-sm text-foreground">
                  {c.items.map((it) => (
                    <li key={it} className="flex items-start gap-2">
                      <Check className={cn("mt-1 h-4 w-4 shrink-0", n ? "text-primary" : "text-muted-foreground")} strokeWidth={3} aria-hidden /> {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Campaign size → what a package unlocks */}
        <section aria-labelledby="size-title" className="mt-8 rounded-xl border bg-card p-5 shadow-card sm:p-7">
          <h2 id="size-title" className="text-lg font-bold text-foreground">
            {PREVIEW.sizeTitle}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{PREVIEW.sizeHint}</p>
          <div role="radiogroup" aria-labelledby="size-title" className="mt-4 flex flex-wrap gap-2">
            {DRAFT_COUNTS.map((n) => {
              const on = count === n
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setD({ ...d, count: n })}
                  className={cn(
                    "h-11 min-w-[4.5rem] num rounded-lg border px-4 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    on ? "border-primary bg-accent text-accent-foreground" : "border-border-strong bg-card text-foreground hover:border-input",
                  )}
                >
                  {n}
                </button>
              )
            })}
          </div>
          <p className="mt-4 text-sm leading-7 text-foreground">{packages && !sellsAi ? PREVIEW.unlocksData(count) : PREVIEW.unlocks(count)}</p>
          <div className="mt-3 min-h-[3rem] rounded-xl bg-muted p-3 text-sm leading-7" aria-live="polite">
            {packages === null ? (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> بنجيب الباقات…
              </span>
            ) : catalogError ? (
              <p className="text-foreground">{PREVIEW.catalogError}</p>
            ) : fit ? (
              <p className="text-foreground">
                <strong>{sellsAi ? PREVIEW.packageFit(fit.name, count) : PREVIEW.packageFitData(fit.name, count)}</strong> <span className="text-muted-foreground">({formatEgp(fit.priceMinor)})</span>{" "}
                <Link href="/pricing" className="text-primary underline-offset-2 hover:underline">
                  شوف كل الباقات
                </Link>
              </p>
            ) : (
              <p className="text-foreground">
                {PREVIEW.packageNone}{" "}
                <Link href="/pricing" className="text-primary underline-offset-2 hover:underline">
                  شوف كل الباقات
                </Link>
              </p>
            )}
          </div>
        </section>

        <ul className="mx-auto mt-8 max-w-3xl space-y-1.5 text-center text-sm leading-7 text-muted-foreground">
          {PREVIEW.honesty.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>

        {/* CTA */}
        <div className="mt-8 flex flex-col items-center gap-3">
          <Button type="button" size="xl" onClick={proceed} loading={busy} data-cta="preview-cta" className="w-full sm:w-auto sm:px-10">
            {signedIn ? PREVIEW.ctaLoggedIn : trial.available ? PREVIEW.ctaTrial : PREVIEW.cta} {busy ? null : <ArrowLeft aria-hidden />}
          </Button>
          <p className="max-w-xl text-center text-meta text-muted-foreground">{trial.available ? PREVIEW.trialOffer(trial.size) : PREVIEW.paidOffer}</p>
          <Button type="button" variant="ghost" onClick={() => edit(4)}>
            {ONBOARDING.back}
          </Button>
        </div>
      </div>
    </FunnelShell>
  )
}
