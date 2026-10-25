"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Briefcase, Camera, Check, Code2, Megaphone, Package, Pencil, Search, Sparkles, type LucideIcon } from "lucide-react"
import { INDUSTRIES, ONBOARDING, getIndustry, type Industry } from "@/content/copy"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { targetLabelOf } from "@/lib/public/illustration"
import { categoryIcon } from "@/lib/ui/category-icons"
import { isDraftComplete, loadDraft, makeDraft, saveDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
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
    next.keywords = ind.example.targetKeywords
    next.governorateKey = ind.example.governorateKey
    next.cityKey = null
  }
  if (seed.offer) next.offer = seed.offer
  if (seed.categoryKey) {
    next.categoryKey = seed.categoryKey
    next.keywords = null
  } else if (seed.keywords) {
    next.keywords = seed.keywords
    next.categoryKey = null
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
  const [catFilter, setCatFilter] = useState("")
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
  const cats = useMemo(() => {
    const f = catFilter.trim()
    const suggested = industry?.example.targetCategoryKey
    const all = [...CATEGORIES].sort((a, b) => Number(b.key === suggested) - Number(a.key === suggested))
    return f ? all.filter((c) => c.ar.includes(f) || c.en.toLowerCase().includes(f.toLowerCase()) || c.synonyms.some((s) => s.includes(f))) : all
  }, [catFilter, industry])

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
  const targetLabel = targetLabelOf(d.categoryKey, d.keywords)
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
                      update({ industry: i.slug, seller: i.seller, ...(d.industry && d.industry !== i.slug ? { offer: "", categoryKey: null, keywords: null } : {}) })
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
            <div className="relative mb-4 max-w-sm">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
              <input aria-label="دوّر في أنواع النشاط" className={cn(field, "h-11 pr-10 text-[0.9375rem]")} placeholder="دوّر… (مثلًا: عيادات)" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} />
            </div>
            <div role="radiogroup" aria-labelledby="q-title" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {cats.map((c) => {
                const Icon = categoryIcon(c.key)
                const on = d.categoryKey === c.key
                const suggested = industry?.example.targetCategoryKey === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => update({ categoryKey: on ? null : c.key, keywords: null })}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-xl border bg-white p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50",
                      on ? "border-mk-plum shadow-[0_0_0_1px_var(--color-mk-plum)]" : "border-gray-200 hover:border-mk-plum/40",
                    )}
                  >
                    <Icon className={cn("h-5 w-5 shrink-0", on ? "text-mk-plum" : "text-gray-400")} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-800">{c.ar}</span>
                    {suggested ? <span className="absolute -top-2 left-2 rounded-full bg-mk-plum px-1.5 py-px text-[0.625rem] font-bold text-white">{ONBOARDING.suggestedTarget}</span> : null}
                  </button>
                )
              })}
            </div>
            <div className="mt-6 max-w-md">
              <label htmlFor="kw" className="mb-2 block text-sm font-semibold text-gray-700">
                {S.target.keywordsLabel}
              </label>
              <input id="kw" className={cn(field, "h-12")} maxLength={120} placeholder={S.target.keywordsPlaceholder} value={d.keywords ?? ""} onChange={(e) => update({ keywords: e.target.value, categoryKey: e.target.value.trim() ? null : d.categoryKey })} />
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
                <select id="gov" className={cn(field, "h-14 font-medium")} value={d.governorateKey ?? ""} onChange={(e) => update({ governorateKey: e.target.value || null, cityKey: null })}>
                  <option value="">اختار المحافظة</option>
                  {GOVERNORATES.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.ar}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="city" className="mb-2 block text-sm font-semibold text-gray-700">
                  {S.area.city}
                </label>
                <select id="city" className={cn(field, "h-14 font-medium disabled:opacity-60")} disabled={!gov} value={d.cityKey ?? ""} onChange={(e) => update({ cityKey: e.target.value || null })}>
                  <option value="">{S.area.anyCity}</option>
                  {gov?.cities.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.ar}
                    </option>
                  ))}
                </select>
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
