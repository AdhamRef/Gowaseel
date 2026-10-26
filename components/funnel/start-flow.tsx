"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Briefcase, Camera, Check, Code2, Megaphone, Package, Pencil, Search, Sparkles, type LucideIcon } from "lucide-react"
import { INDUSTRIES, ONBOARDING, getIndustry, type Industry } from "@/content/copy"
import { MAX_TYPES, defaultSearchTermsFor, hybridKeywords } from "@/server/taxonomy/categories"
import { normalizeName } from "@/server/normalize/arabic"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { targetLabelOf } from "@/lib/public/illustration"
import { MAX_TERMS, isDraftComplete, loadDraft, makeDraft, saveDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { BusinessTypesPicker } from "@/components/inputs/business-type-picker"
import { KeywordInput } from "@/components/inputs/keyword-input"
import { SearchSelect } from "@/components/inputs/search-select"
import { PRIMARY_CTA, SECONDARY_CTA } from "@/components/public/home/ui"
import { cn } from "@/lib/utils"
import { FunnelShell } from "./funnel-shell"
import { track } from "@/lib/client/track"

const ICONS: Record<Industry["icon"], LucideIcon> = { megaphone: Megaphone, camera: Camera, code: Code2, package: Package, sparkles: Sparkles, briefcase: Briefcase }
const TOTAL = 5
const STEP_NAMES = ["seller", "offer", "target", "area", "summary"]
const field =
  "w-full rounded-xl border border-gray-200 bg-white px-4 text-base text-zinc-800 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-mk-plum/50 focus:ring-4 focus:ring-mk-plum/10"

/** Seed from the URL (industry pages, ?q, deep links) — validated on the server page. */
export interface StartSeed {
  industry: string | null
  offer: string | null
  categoryKey: string | null
  keywords: string | null
  governorateKey: string | null
  cityKey: string | null
}

type Draft = CampaignDraft

function emptyDraft(): Draft {
  return makeDraft({ industry: null, offer: "", categoryKey: null, keywords: null, governorateKey: null, cityKey: null, source: "start" })
}

function firstUnanswered(d: Draft) {
  if (!d.seller) return 0
  if (d.offer.trim().length < 3) return 1
  if (!d.categoryKey && (d.keywords?.trim().length ?? 0) < 2) return 2
  if (!d.governorateKey) return 3
  return 4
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
    next.terms = null
    next.governorateKey = ind.example.governorateKey
    next.cityKey = null
  }
  if (seed.offer) next.offer = seed.offer
  if (seed.categoryKey) {
    next.categoryKey = seed.categoryKey
    next.categoryKeys = null
    next.keywords = null
    next.terms = null
  } else if (seed.keywords) {
    next.keywords = seed.keywords
    next.categoryKey = null
    next.categoryKeys = null
    next.terms = null
  }
  if (seed.governorateKey) {
    next.governorateKey = seed.governorateKey
    next.cityKey = seed.cityKey
  }
  return next
}

function Question({ eyebrow, title, hint, children }: { eyebrow: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby="q-title" className="animate-fade-up">
      <p className="text-sm font-bold text-mk-pink-ink">{eyebrow}</p>
      <h1 id="q-title" className="mt-2 text-[1.75rem] font-extrabold leading-tight text-mk-ink sm:text-4xl">
        {title}
      </h1>
      {hint ? <p className="mt-3 text-base leading-7 text-gray-600">{hint}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  )
}

/**
 * Public campaign onboarding (spec §8) — a guided conversation, one question
 * per screen, BEFORE registration. Answers autosave to the draft (survives
 * refresh and signup); no provider or AI calls are made here.
 */
export function StartFlow({ seed, signedIn }: { seed: StartSeed; signedIn: boolean }) {
  const router = useRouter()
  const [d, setD] = useState<Draft | null>(null)
  const [customSeller, setCustomSeller] = useState("")
  const headingRef = useRef<HTMLFormElement>(null)

  // Load draft once, apply URL seed on top, resume at the right screen.
  useEffect(() => {
    const stored = loadDraft()
    const hasSeed = !!(seed.industry || seed.offer || seed.categoryKey || seed.keywords || seed.governorateKey)
    let next = stored ?? emptyDraft()
    if (hasSeed) next = applySeed(next, seed)
    next = { ...next, source: next.source === "home" || next.source === "landing" ? next.source : "start" }
    next.step = hasSeed || !stored ? firstUnanswered(next) : Math.min(next.step, firstUnanswered(next))
    if (next.seller && !INDUSTRIES.some((i) => i.seller === next.seller)) setCustomSeller(next.seller)
    setD(next)
    track("onboarding_started", { step: next.step, industry: next.industry ?? undefined, placement: next.source }, { once: "onboarding_started" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autosave every change.
  useEffect(() => {
    if (d) saveDraft({ ...d, updatedAt: new Date().toISOString() })
  }, [d])

  const update = (patch: Partial<Draft>) => setD((x) => (x ? { ...x, ...patch } : x))
  const go = (step: number) => {
    update({ step })
    requestAnimationFrame(() => headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }

  const industry = getIndustry(d?.industry)
  const suggestedTypes = useMemo(() => (industry?.example.targetCategoryKey ? [industry.example.targetCategoryKey] : []), [industry])
  const govOptions = useMemo(() => [{ key: "all", options: GOVERNORATES.map((g) => ({ value: g.key, label: g.ar, hint: g.en, keywords: g.aliases })) }], [])

  if (!d) {
    return (
      <FunnelShell>
        <div className="h-64 w-full max-w-2xl animate-pulse rounded-3xl bg-gray-50" aria-busy="true" aria-label="جاري التحميل" />
      </FunnelShell>
    )
  }

  const step = d.step
  const ready = [
    !!d.seller && d.seller.trim().length >= 2,
    d.offer.trim().length >= 3,
    !!d.categoryKey || (d.keywords?.trim().length ?? 0) >= 2,
    !!d.governorateKey,
    isDraftComplete(d),
  ]
  const gov = GOVERNORATES.find((g) => g.key === d.governorateKey)
  const cityOptions = [{ key: "all", options: (gov?.cities ?? []).map((c) => ({ value: c.key, label: c.ar, hint: c.en, keywords: c.aliases })) }]
  // null = never edited → the type's suggestions (what the campaign will search with).
  const types = d.categoryKeys?.length ? d.categoryKeys : d.categoryKey ? [d.categoryKey] : []
  // null = never edited → the chosen types' strongest keywords (what the campaign will search with).
  const terms = d.terms ?? defaultSearchTermsFor(types, d.keywords)
  const targetLabel = targetLabelOf(types, d.keywords)
  /** Types changed: restart from the new mix, keeping keywords the visitor typed themselves. */
  const pickTypes = (v: { categoryKeys: string[]; customText: string }) => {
    const known = new Set([...hybridKeywords(types), d.keywords ?? ""].map(normalizeName))
    const own = terms.filter((t) => !known.has(normalizeName(t)))
    const seen = new Set<string>()
    const next = [...defaultSearchTermsFor(v.categoryKeys, v.customText), ...own].filter((t) => !seen.has(normalizeName(t)) && !!seen.add(normalizeName(t))).slice(0, MAX_TERMS)
    update({ categoryKey: v.categoryKeys[0] ?? null, categoryKeys: v.categoryKeys.length > 1 ? v.categoryKeys : null, keywords: v.customText || null, terms: next })
  }
  const cityLabel = gov?.cities.find((c) => c.key === d.cityKey)?.ar
  const areaLabel = gov ? (cityLabel && cityLabel !== gov.ar ? `${cityLabel}، ${gov.ar}` : gov.ar) : ""
  const S = ONBOARDING.steps

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!d || !ready[step]) return
    track("onboarding_step_completed", { step: step + 1, stepName: STEP_NAMES[step] }, { once: `onboarding_step:${step}` })
    if (step < TOTAL - 1) go(step + 1)
    else {
      track("campaign_configured", { industry: d.industry ?? undefined, category: d.categoryKey ?? undefined, governorate: d.governorateKey ?? undefined, placement: "start" })
      saveDraft({ ...d, step: 4, updatedAt: new Date().toISOString() })
      router.push("/start/preview")
    }
  }

  return (
    <FunnelShell step={step} total={TOTAL} label={ONBOARDING.progressLabel(step + 1, TOTAL)}>
      <form onSubmit={submit} noValidate className="w-full max-w-2xl" ref={headingRef}>
        {step === 0 ? (
          <Question eyebrow={S.seller.eyebrow} title={S.seller.question} hint={S.seller.hint}>
            <div role="radiogroup" aria-labelledby="q-title" className="grid gap-3 sm:grid-cols-2">
              {INDUSTRIES.map((i) => {
                const Icon = ICONS[i.icon]
                const on = d.industry === i.slug
                return (
                  <button
                    key={i.slug}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setCustomSeller("")
                      // A new seller type resets answers that belonged to the previous one.
                      update({ industry: i.slug, seller: i.seller, ...(d.industry && d.industry !== i.slug ? { offer: "", categoryKey: null, categoryKeys: null, keywords: null, terms: null } : {}) })
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border bg-white p-4 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50",
                      on ? "border-mk-plum shadow-[0_0_0_1px_var(--color-mk-plum),0_14px_30px_-18px_color-mix(in_srgb,var(--color-mk-plum)_60%,transparent)]" : "border-gray-200 hover:border-mk-plum/40",
                    )}
                  >
                    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", on ? "bg-mk-plum text-white" : "bg-mk-tint text-mk-pink-ink")}>
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="flex-1 text-base font-bold text-zinc-800">{i.seller}</span>
                    {on ? <Check className="h-5 w-5 text-mk-plum" strokeWidth={3} aria-hidden /> : null}
                  </button>
                )
              })}
            </div>
            <div className="mt-5">
              <label htmlFor="seller-custom" className="mb-2 block text-sm font-semibold text-gray-700">
                {S.seller.customLabel}
              </label>
              <input
                id="seller-custom"
                className={cn(field, "h-12")}
                maxLength={80}
                placeholder={S.seller.customPlaceholder}
                value={customSeller}
                onChange={(e) => {
                  setCustomSeller(e.target.value)
                  update({ industry: null, seller: e.target.value })
                }}
              />
            </div>
            <p className="mt-6 text-center text-sm">
              <Link href={signedIn ? "/onboarding" : `/auth/signup?callbackUrl=${encodeURIComponent("/onboarding")}`} className="text-gray-500 underline-offset-2 hover:text-zinc-800 hover:underline">
                {ONBOARDING.individualsLink}
              </Link>
            </p>
          </Question>
        ) : null}

        {step === 1 ? (
          <Question eyebrow={S.offer.eyebrow} title={S.offer.question} hint={S.offer.hint}>
            <label htmlFor="offer" className="sr-only">
              {S.offer.question}
            </label>
            <textarea id="offer" rows={3} maxLength={300} className={cn(field, "py-3 leading-7")} placeholder={S.offer.placeholder} value={d.offer} onChange={(e) => update({ offer: e.target.value })} autoFocus />
            {industry && d.offer.trim() !== industry.example.offer ? (
              <button type="button" onClick={() => update({ offer: industry.example.offer })} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-dashed border-mk-plum/40 bg-mk-tint px-3 py-1.5 text-sm text-mk-pink-ink hover:bg-mk-tint">
                <Sparkles className="h-4 w-4" aria-hidden /> {ONBOARDING.offerSuggestion} «{industry.example.offer}»
              </button>
            ) : null}
          </Question>
        ) : null}

        {step === 2 ? (
          <Question eyebrow={S.target.eyebrow} title={S.target.question} hint={S.target.hint}>
            <label htmlFor="biz-type" className="mb-2 block text-sm font-semibold text-gray-700">
              {S.target.typeLabel}
            </label>
            <BusinessTypesPicker
              id="biz-type"
              categoryKeys={types}
              customText={d.keywords ?? ""}
              suggested={suggestedTypes}
              max={MAX_TYPES}
              onChange={pickTypes}
              triggerClassName="h-16 rounded-2xl border-gray-200 text-base shadow-sm"
            />
            {suggestedTypes.length && !d.categoryKey && !d.keywords ? <p className="mt-2 text-sm text-gray-500">{S.target.suggestedHint}</p> : null}
            <div className="mt-7 rounded-2xl border border-mk-plum/15 bg-mk-tint/40 p-4 sm:p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <Search className="h-4 w-4 text-mk-pink-ink" aria-hidden />
                <label htmlFor="kw">{S.target.keywordsLabel}</label>
              </p>
              <p id="kw-hint" className="mb-3 mt-1 text-sm leading-6 text-gray-600">
                {d.categoryKey || d.keywords ? S.target.keywordsHint : S.target.keywordsEmpty}
              </p>
              <KeywordInput
                id="kw"
                value={terms}
                onChange={(v) => update({ terms: v })}
                suggestions={hybridKeywords(types)}
                defaults={types.length ? defaultSearchTermsFor(types, d.keywords) : undefined}
                ordered
                max={MAX_TERMS}
                describedBy="kw-hint"
                placeholder={S.target.keywordsPlaceholder}
              />
            </div>
          </Question>
        ) : null}

        {step === 3 ? (
          <Question eyebrow={S.area.eyebrow} title={S.area.question} hint={S.area.hint}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="gov" className="mb-2 block text-sm font-semibold text-gray-700">
                  {S.area.governorate}
                </label>
                <SearchSelect
                  id="gov"
                  value={d.governorateKey}
                  onChange={(v) => update({ governorateKey: v, cityKey: null })}
                  groups={govOptions}
                  placeholder="اختار المحافظة"
                  searchPlaceholder="دوّر في المحافظات…"
                  emptyText="مفيش محافظة بالاسم ده."
                  triggerClassName="h-14 rounded-xl border-gray-200 text-base shadow-sm"
                />
              </div>
              <div>
                <label htmlFor="city" className="mb-2 block text-sm font-semibold text-gray-700">
                  {S.area.city}
                </label>
                <SearchSelect
                  id="city"
                  value={d.cityKey}
                  onChange={(v) => update({ cityKey: v })}
                  groups={cityOptions}
                  disabled={!gov}
                  anyLabel={S.area.anyCity}
                  placeholder={S.area.anyCity}
                  searchPlaceholder="دوّر في المدن…"
                  emptyText="مفيش مدينة بالاسم ده."
                  triggerClassName="h-14 rounded-xl border-gray-200 text-base shadow-sm"
                />
              </div>
            </div>
          </Question>
        ) : null}

        {step === 4 ? (
          <Question eyebrow={S.summary.eyebrow} title={S.summary.question}>
            <p className="rounded-2xl border border-mk-plum/20 bg-gradient-to-l from-white to-mk-tint p-5 text-lg leading-9 text-zinc-800">
              {S.summary.sentence(targetLabel, areaLabel, d.offer.trim())}
            </p>
            <ul className="mt-5 divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
              {[
                { k: S.seller.question, v: d.seller ?? "", step: 0 },
                { k: S.offer.question, v: d.offer, step: 1 },
                { k: S.target.question, v: targetLabel, step: 2 },
                { k: S.area.question, v: areaLabel, step: 3 },
              ].map((r) => (
                <li key={r.k} className="flex items-start gap-3 px-4 py-3">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs text-gray-600">{r.k}</span>
                    <span className="block text-[0.9375rem] font-semibold text-zinc-800">{r.v}</span>
                  </div>
                  <button type="button" onClick={() => go(r.step)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 hover:text-zinc-800">
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> {S.summary.edit}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-5">
              <label htmlFor="biz" className="mb-2 block text-sm font-semibold text-gray-700">
                {S.summary.businessNameLabel} <span className="font-normal text-gray-500">(اختياري)</span>
              </label>
              <input id="biz" className={cn(field, "h-12")} maxLength={120} placeholder={S.summary.businessNamePlaceholder} value={d.businessName ?? ""} onChange={(e) => update({ businessName: e.target.value })} />
              <p className="mt-1.5 text-xs text-gray-500">{S.summary.businessNameHint}</p>
            </div>
          </Question>
        ) : null}

        {/* Navigation */}
        <div className="mt-10 flex items-center gap-3 border-t border-gray-100 pt-6">
          {step > 0 ? (
            <button type="button" onClick={() => go(step - 1)} className={`${SECONDARY_CTA} shrink-0 px-4 py-3 text-base sm:px-5`}>
              <ArrowRight className="h-4 w-4" aria-hidden /> {ONBOARDING.back}
            </button>
          ) : null}
          <span className="hidden flex-1 text-xs text-gray-500 sm:block">{ONBOARDING.saved}</span>
          {/* Phones (down to 320px): the main action takes the rest of the row and may wrap. */}
          <button type="submit" disabled={!ready[step]} className={`${PRIMARY_CTA} min-w-0 flex-1 px-4 py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:whitespace-nowrap sm:px-6`}>
            {step < TOTAL - 1 ? ONBOARDING.next : S.summary.cta} <ArrowLeft className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {/* on phones the note sits under the buttons so they keep one line each */}
        <p className="mt-3 text-center text-xs text-gray-500 sm:hidden">{ONBOARDING.saved}</p>
      </form>
    </FunnelShell>
  )
}
