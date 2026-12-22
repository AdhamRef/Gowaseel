"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, Briefcase, Camera, Check, ChevronDown, ChevronRight, Code2, Globe2, Laptop, MapPin, Megaphone, Palette, PenLine, Plus, ShieldCheck, Sparkles, Target, TrendingUp, Truck, Users, Wrench, type LucideIcon } from "lucide-react"
import { PLAN, getIndustry } from "@/content/copy"
import { MAX_TYPES, getCategory } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { loadDraft, makeDraft, saveDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { BusinessTypesPicker } from "@/components/inputs/business-type-picker"
import { SearchSelect } from "@/components/inputs/search-select"
import { categoryIcon } from "@/lib/ui/category-icons"
import { api, ApiError } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { FIELD_ERROR, areaClass, fieldClass } from "@/components/ui/field"
import { ActionBar } from "@/components/kit/action-bar"
import { FunnelShell } from "./funnel-shell"
import { FounderLink } from "./founder-link"
import { track } from "@/lib/client/track"

const TOTAL = 2
const F = PLAN.flow
const S = F.summary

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
  /** The package clicked on a pricing card: pre-selected on the plan reveal. */
  packageKey?: string | null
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

const INDUSTRY_ICONS: Record<string, LucideIcon> = {
  "وكالة تسويق": Megaphone,
  "شركة برمجيات": Code2,
  "تطوير مواقع": Globe2,
  "استوديو تصميم": Palette,
  "استشارات أعمال": Briefcase,
  "كاميرات وأنظمة أمان": Camera,
  "توريدات وتوزيع": Truck,
  "خدمات للأنشطة": Wrench,
  فريلانسر: Laptop,
}

/** Chips (quick picks, offer ideas): 44px on phones, 36px from md. */
const CHIP =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-[var(--dur-1)] md:min-h-9"

/** One question inside the form card: title, optional hint, the control and (after a tap on the CTA) its error. */
function Field({ title, hint, htmlFor, error, errorId, children }: { title: string; hint?: string; htmlFor?: string; error?: string | null; errorId?: string; children: ReactNode }) {
  const Title = htmlFor ? "label" : "p"
  return (
    <div className="border-t px-5 py-6 first:border-t-0 sm:px-7">
      <Title {...(htmlFor ? { htmlFor } : {})} className="block text-base font-semibold text-foreground">
        {title}
      </Title>
      {hint ? <p className="mt-1 text-meta text-muted-foreground">{hint}</p> : null}
      <div className="mt-4">{children}</div>
      {error ? (
        <p id={errorId} role="alert" className={FIELD_ERROR}>
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
    </div>
  )
}

/** Step pills «1 عملاءك · 2 شغلك» (current = primary, done = success + check, tappable to go back). */
function StepPills({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label={F.progress(step + 1, TOTAL)}>
      {F.steps.map((label, i) => {
        const done = i < step
        const on = i === step
        const pill = cn(
          "inline-flex h-9 items-center gap-2 rounded-full ps-1.5 pe-3.5 text-sm font-semibold",
          on ? "bg-primary text-primary-foreground shadow-sm" : done ? "bg-success-soft text-success-ink ring-1 ring-inset ring-success/20" : "bg-card text-muted-foreground ring-1 ring-inset ring-border-strong",
        )
        const dot = <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-bold num", on ? "bg-primary-foreground/15" : done ? "bg-success text-success-foreground" : "bg-muted")}>{done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}</span>
        return (
          <li key={label} className="flex items-center gap-2" aria-current={on ? "step" : undefined}>
            {i > 0 ? <span aria-hidden className={cn("h-px w-5 sm:w-8", done || on ? "bg-primary" : "bg-border-strong")} /> : null}
            {done ? (
              <button type="button" onClick={() => onGo(i)} className={cn(pill, "min-h-11 hover:bg-success-soft/70")}>
                {dot} {label}
              </button>
            ) : (
              <span className={pill}>
                {dot} {label}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** One line of the ghost-line plan card: label ······ value, or a dashed placeholder until it's chosen. */
function PlanLine({ label, value }: { label: string; value: string }) {
  const done = !!value.trim()
  return (
    <li className="px-5 py-3">
      <div className="flex items-baseline text-sm">
        <span className={cn("shrink-0", done ? "text-muted-foreground" : "text-subtle-foreground")}>{label}</span>
        <span aria-hidden className="leader" />
        {done ? (
          <span key={value} className="min-w-0 max-w-[65%] truncate text-end font-semibold text-foreground motion-safe:animate-in motion-safe:fade-in-0">
            {value}
          </span>
        ) : (
          <span role="img" aria-label={S.empty} className="h-3 w-20 shrink-0 rounded-full border border-dashed border-border-strong" />
        )}
      </div>
    </li>
  )
}

/** «خطتك»: a statement preview with ghost lines that fill as the visitor chooses (desktop aside). */
function PlanCard({ rows }: { rows: { label: string; value: string }[] }) {
  const filled = rows.filter((r) => r.value.trim()).length
  return (
    <aside aria-label={S.title} className="sticky top-6 space-y-4">
      <section className="overflow-hidden rounded-3xl border bg-card shadow-card">
        <header className="hero-stage relative isolate overflow-hidden px-5 py-5 text-white">
          <div aria-hidden className="hero-dots absolute inset-0 -z-10" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">
                {S.title} <span className="font-sans text-meta font-medium text-white/85">· {S.draft}</span>
              </h2>
              <p className="mt-0.5 text-meta text-white/85">{S.fills}</p>
            </div>
            <bdi dir="ltr" className="num shrink-0 rounded-full bg-white/15 px-2.5 text-xs font-bold leading-7">
              {filled}/{rows.length}
            </bdi>
          </div>
        </header>
        <ul className="divide-y">
          {rows.map((r) => (
            <PlanLine key={r.label} {...r} />
          ))}
        </ul>
        <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-border-strong bg-canvas px-5 py-3 text-meta font-medium text-success-ink">
          {S.trust.map((t) => (
            <span key={t} className="inline-flex items-center gap-1">
              <ShieldCheck className="size-4" aria-hidden /> {t}
            </span>
          ))}
        </footer>
      </section>
      <section className="rounded-3xl border bg-card p-5">
        <h3 className="text-sm font-semibold text-foreground">{S.nextTitle}</h3>
        <ul className="mt-3 space-y-2.5">
          {S.next.map((t) => (
            <li key={t} className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <Check className="mt-1 size-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>
      <FounderLink />
    </aside>
  )
}

/**
 * Public onboarding (WP3, Direction B «account-opening form»): two short screens
 * BEFORE registration — 1) the clients and the area (prefilled from the hero
 * picks), 2) a line about their work. Step pills on top; a ghost-line «خطتك»
 * statement beside the form on desktop; on phones a sticky ActionBar with the
 * plan summary and the CTA. The CTA is always solid: a tap validates, scrolls
 * to the first missing answer and says what's missing. Answers autosave
 * locally; nothing is sent until «جهّز خطتي», which saves the plan (still no AI)
 * and opens it — the plan page runs the generation.
 */
export function StartFlow({ seed }: { seed: StartSeed; signedIn: boolean }) {
  const router = useRouter()
  const [d, setD] = useState<Draft | null>(null)
  const [otherIndustry, setOtherIndustry] = useState(false)
  const [showObjective, setShowObjective] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState<[boolean, boolean]>([false, false])
  const topRef = useRef<HTMLDivElement>(null)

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
      if (next.seller && !(F.business.industries as readonly string[]).includes(next.seller)) setOtherIndustry(true)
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
        <div className="grid w-full max-w-[72rem] grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10" aria-busy="true">
          <div>
            {/* The question itself is in the HTML; only the fields wait for the saved draft. */}
            <StepPills step={0} onGo={() => {}} />
            <h1 className="mt-6 font-display text-h1 font-bold text-foreground">{F.audience.title}</h1>
            <p className="mb-5 mt-2 max-w-[34rem] text-body text-muted-foreground">{F.audience.lead}</p>
            <Skeleton delayed className="h-96 w-full rounded-xl" />
          </div>
          <Skeleton delayed className="hidden h-80 rounded-xl lg:block" />
        </div>
      </FunnelShell>
    )
  }

  const step = d.step
  const types = d.categoryKeys?.length ? d.categoryKeys : d.categoryKey ? [d.categoryKey] : []
  const own = d.keywords?.trim() ?? ""
  const audienceOk = types.length > 0 || own.length >= 2
  const sellerOk = !!d.seller && d.seller.trim().length >= 2
  const offerOk = d.offer.trim().length >= 3
  const ready = [audienceOk && !!d.governorateKey, sellerOk && offerOk]
  const missing =
    step === 0
      ? [!audienceOk && F.audience.needTypes, !d.governorateKey && F.audience.needGov].filter(Boolean)
      : [!sellerOk && F.business.needIndustry, !offerOk && F.business.needOffer].filter(Boolean)
  // Errors appear only after a tap on the CTA (validate on tap), then update live.
  const err = {
    types: tried[0] && !audienceOk ? F.errors.types : null,
    gov: tried[0] && !d.governorateKey ? F.errors.gov : null,
    industry: tried[1] && !sellerOk ? F.errors.industry : null,
    offer: tried[1] && !offerOk ? F.errors.offer : null,
  }
  const gov = GOVERNORATES.find((g) => g.key === d.governorateKey)
  const city = gov?.cities?.find((c) => c.key === d.cityKey)
  const cityOptions = [{ key: "all", options: (gov?.cities ?? []).map((c) => ({ value: c.key, label: c.ar, hint: c.en, keywords: c.aliases })) }]
  const objective: Objective = d.objective ?? "best_fit"
  const setTypes = (keys: string[], customText: string) => update({ categoryKey: keys[0] ?? null, categoryKeys: keys.length > 1 ? keys : null, keywords: customText || null, terms: null })
  const addQuick = (k: string) => !types.includes(k) && types.length < MAX_TYPES && setTypes([...types, k], d.keywords ?? "")
  const quick = F.audience.quickTypes.filter((k) => !types.includes(k) && getCategory(k))
  const ideas = (!otherIndustry && d.seller ? F.business.offerSuggestions[d.seller] : undefined) ?? []
  const typesLabel = [...types.map((k) => getCategory(k)?.ar ?? k), own].filter(Boolean).join("، ")
  const rows = [
    { label: S.types, value: typesLabel },
    { label: S.area, value: gov?.ar ?? "" },
    { label: S.city, value: gov ? (city?.ar ?? S.allCities) : "" },
    { label: S.seller, value: d.seller?.trim() ?? "" },
    { label: S.offer, value: d.offer.trim() },
  ]
  const mobileSummary = [typesLabel, city ? `${city.ar}، ${gov?.ar}` : gov?.ar].filter(Boolean).join(" · ")
  const status = !ready[step] && missing.length ? `${F.missing} ${missing.join("، ")}` : F.saved

  /** First missing answer → scroll into view and focus (the field's own control). */
  function focusFirstMissing() {
    const id = step === 0 ? (!audienceOk ? "biz-type" : "gov") : !sellerOk ? (otherIndustry ? "other-industry" : "industry-0") : "offer"
    requestAnimationFrame(() => {
      const el = document.getElementById(id)
      el?.scrollIntoView({ block: "center", behavior: "smooth" })
      el?.focus({ preventScroll: true })
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!d || busy) return
    if (!ready[step]) {
      setTried((t) => (step === 0 ? [true, t[1]] : [t[0], true]))
      focusFirstMissing()
      return
    }
    if (step === 0) {
      track("location_selected", { governorate: d.governorateKey ?? undefined }, { once: "location_selected" })
      go(1)
      return
    }
    track("business_details_completed", { industry: d.seller ?? undefined, category: d.categoryKey ?? undefined }, { once: "business_details_completed" })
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
      router.push(`/start/plan/${id}${seed.packageKey ? `?package=${encodeURIComponent(seed.packageKey)}` : ""}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : PLAN.loading.failed)
      setBusy(false)
    }
  }

  const head = step === 0 ? F.audience : F.business
  const ctaLabel = step === 0 ? F.next : F.area.cta

  return (
    <FunnelShell step={step} total={TOTAL} className="max-md:pb-32">
      <div ref={topRef} className="w-full min-w-0 max-w-[72rem] scroll-mt-4">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
          {/* min-w-0: a nowrap placeholder must never widen the column past a 375px phone. */}
          <form id="start-form" onSubmit={submit} noValidate className="min-w-0">
            <StepPills step={step} onGo={go} />
            <section key={step} aria-labelledby="q-title" className="mt-6 animate-fade-up">
              <header className="mb-5">
                {step > 0 ? (
                  <button type="button" onClick={() => go(0)} className="-ms-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground">
                    <ChevronRight className="size-4" aria-hidden /> {F.back}
                  </button>
                ) : null}
                <h1 id="q-title" className="font-display text-h1 font-bold text-foreground">
                  {head.title}
                </h1>
                <p className="mt-2 max-w-[34rem] text-body text-muted-foreground">{head.lead}</p>
              </header>

              <div className="overflow-hidden rounded-xl border bg-card shadow-card">
                {step === 0 ? (
                  <>
                    <Field title={F.audience.typesQ} hint={F.audience.typesHint} htmlFor="biz-type" error={err.types} errorId="biz-type-err">
                      <BusinessTypesPicker id="biz-type" categoryKeys={types} customText={d.keywords ?? ""} suggested={[]} max={MAX_TYPES} invalid={!!err.types} onChange={(v) => setTypes(v.categoryKeys, v.customText)} />
                      {quick.length && types.length < MAX_TYPES ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-meta text-muted-foreground">{F.audience.quick}:</span>
                          {quick.map((k) => {
                            const Icon = categoryIcon(k)
                            return (
                              <button key={k} type="button" data-quick={k} onClick={() => addQuick(k)} className={cn(CHIP, "border-border-strong bg-card text-foreground hover:border-primary/40 hover:bg-accent")}>
                                <Plus className="size-3.5 text-primary" aria-hidden />
                                <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                                {getCategory(k)?.ar}
                              </button>
                            )
                          })}
                        </div>
                      ) : null}
                    </Field>
                    <Field title={F.audience.areaQ} error={err.gov} errorId="gov-err">
                      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                          <label htmlFor="gov" className="mb-1.5 block text-meta font-semibold text-foreground">
                            {F.audience.governorate}
                          </label>
                          <SearchSelect
                            id="gov"
                            value={d.governorateKey}
                            onChange={(v) => update({ governorateKey: v, cityKey: null })}
                            groups={govOptions}
                            icon={MapPin}
                            invalid={!!err.gov}
                            placeholder="اختار المحافظة"
                            searchPlaceholder="دوّر في المحافظات…"
                            emptyText="مفيش محافظة بالاسم ده."
                          />
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="city" className="mb-1.5 block text-meta font-semibold text-foreground">
                            {F.audience.city}
                          </label>
                          <SearchSelect
                            id="city"
                            value={d.cityKey}
                            onChange={(v) => update({ cityKey: v })}
                            groups={cityOptions}
                            disabled={!gov}
                            anyLabel={F.audience.anyCity}
                            placeholder={F.audience.anyCity}
                            searchPlaceholder="دوّر في المدن…"
                            emptyText="مفيش مدينة بالاسم ده."
                          />
                        </div>
                      </div>
                    </Field>
                  </>
                ) : (
                  <>
                    <Field title={F.business.industryQ} error={err.industry} errorId="industry-err">
                      <div role="radiogroup" aria-label={F.business.industryQ} aria-invalid={!!err.industry || undefined} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {[...F.business.industries, F.business.otherIndustry].map((label, i) => {
                          const isOther = label === F.business.otherIndustry
                          const on = isOther ? otherIndustry : !otherIndustry && d.seller === label
                          const Icon = isOther ? PenLine : (INDUSTRY_ICONS[label] ?? Briefcase)
                          return (
                            <button
                              key={label}
                              id={`industry-${i}`}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => {
                                setOtherIndustry(isOther)
                                update({ industry: null, seller: isOther ? "" : label })
                              }}
                              className={cn(
                                "flex min-h-12 items-center gap-2.5 rounded-lg border px-3 py-2 text-start text-sm font-semibold transition-[border-color,background-color,box-shadow] duration-[var(--dur-1)]",
                                on ? "border-primary bg-accent text-accent-foreground shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong bg-card text-foreground hover:border-input hover:bg-canvas",
                              )}
                            >
                              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                                <Icon className="size-4" aria-hidden />
                              </span>
                              <span className="min-w-0 flex-1">{label}</span>
                            </button>
                          )
                        })}
                      </div>
                      {otherIndustry ? (
                        <input
                          id="other-industry"
                          aria-label={F.business.otherIndustry}
                          className={cn(fieldClass("lg"), "mt-3")}
                          maxLength={80}
                          autoFocus
                          placeholder={F.business.otherIndustryPlaceholder}
                          value={d.seller ?? ""}
                          aria-invalid={!!err.industry || undefined}
                          onChange={(e) => update({ industry: null, seller: e.target.value })}
                        />
                      ) : null}
                    </Field>

                    <Field title={F.business.offerQ} hint={F.business.offerHint} htmlFor="offer" error={err.offer} errorId="offer-err">
                      <textarea
                        id="offer"
                        rows={3}
                        maxLength={300}
                        className={cn(areaClass("lg"), "min-h-[6.5rem] resize-none")}
                        placeholder={F.business.offerPlaceholder}
                        value={d.offer}
                        aria-invalid={!!err.offer || undefined}
                        aria-describedby={err.offer ? "offer-err" : undefined}
                        onChange={(e) => update({ offer: e.target.value })}
                      />
                      {ideas.length ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-meta text-muted-foreground">{F.business.offerIdeas}:</span>
                          {ideas.map((t) => (
                            <button
                              key={t}
                              type="button"
                              aria-pressed={d.offer.trim() === t}
                              onClick={() => update({ offer: t })}
                              className={cn(CHIP, d.offer.trim() === t ? "border-primary bg-accent text-accent-foreground" : "border-dashed border-border-strong bg-card text-foreground hover:border-primary/40 hover:bg-accent")}
                            >
                              <Sparkles className="size-3.5 text-primary" aria-hidden />
                              {t}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </Field>

                    <div className="border-t px-5 py-4 sm:px-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm text-muted-foreground">
                          {F.business.objectiveQ}: <span className="font-semibold text-foreground">{PLAN.objectives[objective].label}</span>
                        </p>
                        <button type="button" aria-expanded={showObjective} aria-controls="objective-options" onClick={() => setShowObjective((v) => !v)} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-accent">
                          {F.business.objectiveChange}
                          <ChevronDown className={cn("size-4 transition-transform duration-[var(--dur-2)]", showObjective && "rotate-180")} aria-hidden />
                        </button>
                      </div>
                      {showObjective ? (
                        <div id="objective-options" role="radiogroup" aria-label={F.business.objectiveQ} className="mt-3 grid gap-2.5 sm:grid-cols-2">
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
                                  "flex items-start gap-3 rounded-lg border p-3.5 text-start transition-[border-color,background-color,box-shadow] duration-[var(--dur-1)]",
                                  on ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong bg-card hover:border-input hover:bg-canvas",
                                )}
                              >
                                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                                  <Icon className="size-4" aria-hidden />
                                </span>
                                <span className="min-w-0">
                                  <span className="block text-sm font-semibold text-foreground">{o.label}</span>
                                  <span className="mt-0.5 block text-meta text-muted-foreground">{o.hint}</span>
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      ) : null}
                    </div>
                  </>
                )}

                {error ? (
                  <p role="alert" className="mx-5 mb-5 flex items-start gap-2 rounded-lg bg-destructive-soft px-3.5 py-3 text-sm text-destructive-ink ring-1 ring-inset ring-destructive/20 sm:mx-7">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
                  </p>
                ) : null}

                {/* Desktop/tablet action row (phones use the sticky ActionBar below). */}
                <div className="hidden items-center gap-4 border-t bg-canvas px-5 py-4 sm:px-7 md:flex">
                  <p className="flex-1 text-meta text-muted-foreground" aria-live="polite">
                    {status}
                  </p>
                  <Button type="submit" size="lg" loading={busy} data-cta={step === 0 ? "start-next" : "start-submit"} className="group min-w-[12rem]">
                    {ctaLabel}
                    {busy ? null : <ArrowLeft className="size-[1.125rem] transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />}
                  </Button>
                </div>
              </div>
            </section>

            <p className="mt-3 text-center text-meta text-muted-foreground md:hidden" aria-live="polite">
              {status}
            </p>
            <div className="mt-6 space-y-4 lg:hidden">
              <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-meta font-medium text-success-ink">
                {S.trust.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1">
                    <ShieldCheck className="size-4" aria-hidden /> {t}
                  </span>
                ))}
              </p>
              <FounderLink variant="inline" />
            </div>

            <ActionBar label={S.mobileLabel} value={<span className="font-sans">{mobileSummary || S.mobileEmpty}</span>}>
              <Button type="submit" size="xl" loading={busy} data-cta={step === 0 ? "start-next-mobile" : "start-submit-mobile"}>
                {step === 0 ? F.next : F.area.cta}
                {busy ? null : <ArrowLeft className="size-[1.125rem]" aria-hidden />}
              </Button>
            </ActionBar>
          </form>
          <div className="hidden lg:block">
            <PlanCard rows={rows} />
          </div>
        </div>
      </div>
    </FunnelShell>
  )
}
