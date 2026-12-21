"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles, Target, TrendingUp, Users, Globe2, type LucideIcon } from "lucide-react"
import { PLAN, getIndustry } from "@/content/copy"
import { MAX_TYPES, getCategory } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { loadDraft, makeDraft, saveDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { BusinessTypesPicker } from "@/components/inputs/business-type-picker"
import { SearchSelect } from "@/components/inputs/search-select"
import { PRIMARY_CTA, SECONDARY_CTA } from "@/components/public/home/ui"
import { api, ApiError } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { FunnelShell } from "./funnel-shell"
import { track } from "@/lib/client/track"

const TOTAL = 2
const F = PLAN.flow
const field =
  "w-full rounded-xl border border-border bg-card px-4 text-base text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-cta/70 focus:ring-4 focus:ring-cta/20"

type Objective = NonNullable<CampaignDraft["objective"]>
const OBJECTIVES: { key: Objective; icon: LucideIcon }[] = [
  { key: "best_fit", icon: Target },
  { key: "digital_growth", icon: Globe2 },
  { key: "established", icon: TrendingUp },
  { key: "broad_reach", icon: Users },
]

/** Seed from the URL (industry pages, ?q, deep links, ?plan= to edit a saved plan) — validated on the server page. */
export interface StartSeed {
  industry: string | null
  offer: string | null
  categoryKey: string | null
  keywords: string | null
  governorateKey: string | null
  cityKey: string | null
  planId?: string | null
}

type Draft = CampaignDraft

/** What the plan API answers with (presentation-only; see server/plans/presentation.ts). */
interface PlanAnswers {
  industry: string | null
  offer: string
  categoryKeys: string[]
  customAudience: string | null
  governorateKey: string
  cityKey: string | null
  objective: Objective
}

function emptyDraft(): Draft {
  return makeDraft({ industry: null, offer: "", categoryKey: null, keywords: null, governorateKey: null, cityKey: null, source: "start" })
}

function applySeed(d: Draft, seed: StartSeed): Draft {
  const ind = getIndustry(seed.industry)
  const next: Draft = { ...d }
  if (ind) {
    next.industry = ind.slug
    next.seller = ind.seller
    next.offer = seed.offer ?? ind.example.offer
    next.categoryKey = ind.example.targetCategoryKey
    next.categoryKeys = null
    next.keywords = ind.example.targetKeywords
    next.governorateKey = ind.example.governorateKey
    next.cityKey = null
  }
  if (seed.offer) next.offer = seed.offer
  if (seed.categoryKey) {
    next.categoryKey = seed.categoryKey
    next.categoryKeys = null
    next.keywords = null
  } else if (seed.keywords) {
    next.keywords = seed.keywords
    next.categoryKey = null
    next.categoryKeys = null
  }
  if (seed.governorateKey) {
    next.governorateKey = seed.governorateKey
    next.cityKey = seed.cityKey
  }
  return next
}

function fromAnswers(d: Draft, a: PlanAnswers, planId: string): Draft {
  return {
    ...d,
    seller: a.industry,
    industry: null,
    offer: a.offer,
    categoryKey: a.categoryKeys[0] ?? null,
    categoryKeys: a.categoryKeys.length > 1 ? a.categoryKeys : null,
    keywords: a.customAudience,
    governorateKey: a.governorateKey,
    cityKey: a.cityKey,
    objective: a.objective,
    planId,
    step: 0,
  }
}

function Block({ title, hint, htmlFor, children }: { title: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="mt-8 first:mt-0">
      <label htmlFor={htmlFor} className="block text-lg font-bold text-mk-ink">
        {title}
      </label>
      {hint ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </div>
  )
}

/**
 * Public onboarding (AI audience plan): two short screens BEFORE registration.
 * Answers autosave locally; no network call until «جهّز خطتي», which saves the
 * plan (still no AI) and opens it — the plan page runs the single generation.
 */
export function StartFlow({ seed }: { seed: StartSeed; signedIn: boolean }) {
  const router = useRouter()
  const [d, setD] = useState<Draft | null>(null)
  const [otherIndustry, setOtherIndustry] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const topRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const stored = loadDraft()
      const hasSeed = !!(seed.industry || seed.offer || seed.categoryKey || seed.keywords || seed.governorateKey)
      let next = stored ?? emptyDraft()
      if (hasSeed) next = applySeed(next, seed)
      // Editing a saved plan (e.g. from another device): load its answers.
      if (seed.planId) {
        try {
          const r = await api<{ plan: { id: string; answers: PlanAnswers | null } }>(`/api/plans/${seed.planId}`)
          if (r.plan.answers) next = fromAnswers(next, r.plan.answers, r.plan.id)
        } catch {
          /* not theirs / gone: start from the local draft */
        }
      }
      next = { ...next, source: next.source === "home" || next.source === "landing" ? next.source : "start", step: Math.min(next.step, 1) }
      if (next.seller && !F.business.industries.includes(next.seller as (typeof F.business.industries)[number])) setOtherIndustry(true)
      if (!cancelled) setD(next)
      track("onboarding_started", { step: next.step, placement: next.source }, { once: "onboarding_started" })
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (d) saveDraft({ ...d, updatedAt: new Date().toISOString() })
  }, [d])

  const update = (patch: Partial<Draft>) => setD((x) => (x ? { ...x, ...patch } : x))
  const go = (step: number) => {
    update({ step })
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }
  const govOptions = useMemo(() => [{ key: "all", options: GOVERNORATES.map((g) => ({ value: g.key, label: g.ar, hint: g.en, keywords: g.aliases })) }], [])

  if (!d) {
    return (
      <FunnelShell>
        <div className="h-64 w-full max-w-2xl animate-pulse rounded-3xl bg-muted" aria-busy="true" aria-label="جاري التحميل" />
      </FunnelShell>
    )
  }

  const step = d.step
  const types = d.categoryKeys?.length ? d.categoryKeys : d.categoryKey ? [d.categoryKey] : []
  const audienceOk = types.length > 0 || (d.keywords?.trim().length ?? 0) >= 2
  const ready = [!!d.seller && d.seller.trim().length >= 2 && d.offer.trim().length >= 3 && audienceOk, !!d.governorateKey]
  const gov = GOVERNORATES.find((g) => g.key === d.governorateKey)
  const cityOptions = [{ key: "all", options: (gov?.cities ?? []).map((c) => ({ value: c.key, label: c.ar, hint: c.en, keywords: c.aliases })) }]
  const objective: Objective = d.objective ?? "best_fit"
  const setTypes = (keys: string[], customText: string) => update({ categoryKey: keys[0] ?? null, categoryKeys: keys.length > 1 ? keys : null, keywords: customText || null, terms: null })
  const toggleQuick = (k: string) => setTypes(types.includes(k) ? types.filter((t) => t !== k) : [...types, k].slice(0, MAX_TYPES), d.keywords ?? "")

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!d || !ready[step] || busy) return
    if (step === 0) {
      track("business_details_completed", { industry: d.seller ?? undefined, category: d.categoryKey ?? undefined }, { once: "business_details_completed" })
      go(1)
      return
    }
    track("location_selected", { governorate: d.governorateKey ?? undefined }, { once: "location_selected" })
    track("targeting_objective_selected", { objective })
    setBusy(true)
    setError(null)
    const body = { industry: d.seller, offer: d.offer, categoryKeys: types, customAudience: d.keywords, governorateKey: d.governorateKey, cityKey: d.cityKey, objective }
    try {
      // Same browser, plan not purchased yet: update it instead of creating another.
      let id: string | null = null
      if (d.planId) {
        try {
          id = (await api<{ plan: { id: string } }>(`/api/plans/${d.planId}`, { method: "PUT", body })).plan.id
        } catch (err) {
          if (!(err instanceof ApiError) || (err.status !== 404 && err.status !== 409)) throw err
        }
      }
      if (!id) id = (await api<{ plan: { id: string } }>("/api/plans", { body })).plan.id
      saveDraft({ ...d, planId: id, step: 1, updatedAt: new Date().toISOString() })
      track("campaign_configured", { category: d.categoryKey ?? undefined, governorate: d.governorateKey ?? undefined, placement: "start" })
      router.push(`/start/plan/${id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : PLAN.loading.failed)
      setBusy(false)
    }
  }

  return (
    <FunnelShell step={step} total={TOTAL} label={F.progress(step + 1, TOTAL)}>
      <form onSubmit={submit} noValidate className="w-full max-w-2xl" ref={topRef}>
        {step === 0 ? (
          <section aria-labelledby="q-title" className="animate-fade-up">
            <p className="text-sm font-bold text-mk-pink-ink">{F.business.eyebrow}</p>
            <h1 id="q-title" className="mt-2 text-[1.75rem] font-extrabold leading-tight text-mk-ink sm:text-4xl">
              {F.business.title}
            </h1>

            <div className="mt-8">
              <Block title={F.business.industryQ}>
                <div role="radiogroup" aria-label={F.business.industryQ} className="flex flex-wrap gap-2">
                  {[...F.business.industries, F.business.otherIndustry].map((label) => {
                    const isOther = label === F.business.otherIndustry
                    const on = isOther ? otherIndustry : !otherIndustry && d.seller === label
                    return (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          setOtherIndustry(isOther)
                          update({ industry: null, seller: isOther ? "" : label })
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[0.9375rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50",
                          on ? "border-cta/80 bg-cta/15 text-[#D3DFFF] shadow-[0_0_18px_-6px_rgba(59,103,214,0.8)]" : "border-border bg-card text-foreground hover:border-mk-plum/40",
                        )}
                      >
                        {on ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
                        {label}
                      </button>
                    )
                  })}
                </div>
                {otherIndustry ? (
                  <input
                    aria-label={F.business.otherIndustry}
                    className={cn(field, "mt-3 h-12")}
                    maxLength={80}
                    autoFocus
                    placeholder={F.business.otherIndustryPlaceholder}
                    value={d.seller ?? ""}
                    onChange={(e) => update({ industry: null, seller: e.target.value })}
                  />
                ) : null}
              </Block>

              <Block title={F.business.offerQ} hint={F.business.offerHint} htmlFor="offer">
                <textarea id="offer" rows={3} maxLength={300} className={cn(field, "py-3 leading-7")} placeholder={F.business.offerPlaceholder} value={d.offer} onChange={(e) => update({ offer: e.target.value })} />
              </Block>

              <Block title={F.business.audienceQ} hint={F.business.audienceHint} htmlFor="biz-type">
                <div className="mb-3 flex flex-wrap gap-2" aria-label="اقتراحات سريعة">
                  {F.business.quickTypes.map((k) => {
                    const c = getCategory(k)
                    if (!c) return null
                    const on = types.includes(k)
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleQuick(k)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                          on ? "border-cta/80 bg-cta/15 text-[#D3DFFF]" : "border-dashed border-border bg-card text-foreground hover:border-mk-plum/40",
                        )}
                      >
                        {on ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : <Sparkles className="h-3.5 w-3.5 text-mk-pink-ink" aria-hidden />}
                        {c.ar}
                      </button>
                    )
                  })}
                </div>
                <BusinessTypesPicker
                  id="biz-type"
                  categoryKeys={types}
                  customText={d.keywords ?? ""}
                  suggested={[]}
                  max={MAX_TYPES}
                  onChange={(v) => setTypes(v.categoryKeys, v.customText)}
                  triggerClassName="h-14 rounded-2xl border-border text-base shadow-sm"
                />
              </Block>
            </div>
          </section>
        ) : (
          <section aria-labelledby="q-title" className="animate-fade-up">
            <p className="text-sm font-bold text-mk-pink-ink">{F.area.eyebrow}</p>
            <h1 id="q-title" className="mt-2 text-[1.75rem] font-extrabold leading-tight text-mk-ink sm:text-4xl">
              {F.area.title}
            </h1>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="gov" className="mb-2 block text-sm font-semibold text-foreground">
                  {F.area.governorate}
                </label>
                <SearchSelect
                  id="gov"
                  value={d.governorateKey}
                  onChange={(v) => update({ governorateKey: v, cityKey: null })}
                  groups={govOptions}
                  placeholder="اختار المحافظة"
                  searchPlaceholder="دوّر في المحافظات…"
                  emptyText="مفيش محافظة بالاسم ده."
                  triggerClassName="h-14 rounded-xl border-border text-base shadow-sm"
                />
              </div>
              <div>
                <label htmlFor="city" className="mb-2 block text-sm font-semibold text-foreground">
                  {F.area.city}
                </label>
                <SearchSelect
                  id="city"
                  value={d.cityKey}
                  onChange={(v) => update({ cityKey: v })}
                  groups={cityOptions}
                  disabled={!gov}
                  anyLabel={F.area.anyCity}
                  placeholder={F.area.anyCity}
                  searchPlaceholder="دوّر في المدن…"
                  emptyText="مفيش مدينة بالاسم ده."
                  triggerClassName="h-14 rounded-xl border-border text-base shadow-sm"
                />
              </div>
            </div>

            <fieldset className="mt-10">
              <legend className="text-lg font-bold text-mk-ink">{F.area.objectiveQ}</legend>
              <div role="radiogroup" aria-label={F.area.objectiveQ} className="mt-3 grid gap-3 sm:grid-cols-2">
                {OBJECTIVES.map(({ key, icon: Icon }) => {
                  const on = objective === key
                  const o = PLAN.objectives[key]
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => update({ objective: key })}
                      className={cn(
                        "flex items-start gap-3 rounded-2xl border bg-card p-4 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50",
                        on ? "border-cta bg-cta/[0.08] shadow-[0_0_0_1px_var(--cta),0_18px_40px_-20px_rgba(59,103,214,0.7)]" : "border-border hover:border-mk-plum/40",
                      )}
                    >
                      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", on ? "bg-cta text-white" : "bg-white/[0.05] text-link ring-1 ring-white/[0.08]")}>
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[0.9375rem] font-bold text-foreground">{o.label}</span>
                        <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">{o.hint}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </section>
        )}

        {error ? (
          <p role="alert" className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        <div className="mt-10 flex items-center gap-3 border-t border-border pt-6">
          {step > 0 ? (
            <button type="button" onClick={() => go(0)} className={`${SECONDARY_CTA} shrink-0 px-4 py-3 text-base sm:px-5`}>
              <ArrowRight className="h-4 w-4" aria-hidden /> {F.back}
            </button>
          ) : null}
          <span className="hidden flex-1 text-xs text-muted-foreground sm:block">{F.saved}</span>
          <button type="submit" disabled={!ready[step] || busy} className={`${PRIMARY_CTA} min-w-0 flex-1 px-4 py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:whitespace-nowrap sm:px-6`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {step === 0 ? F.next : F.area.cta} {busy ? null : <ArrowLeft className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground sm:hidden">{F.saved}</p>
      </form>
    </FunnelShell>
  )
}
