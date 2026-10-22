"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Building2, Camera, Code2, Eye, Lightbulb, Loader2, MapPin, Megaphone, MessageCircle, Package, Sparkles, Target, Briefcase, type LucideIcon } from "lucide-react"
import { HOME, INDUSTRIES, PREVIEW, getIndustry, type Industry } from "@/content/copy"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { buildIllustration } from "@/lib/public/illustration"
import { makeDraft, saveDraft } from "@/lib/client/campaign-draft"
import { cn } from "@/lib/utils"
import { ExampleBadge, PRIMARY_CTA } from "./ui"
import { track } from "@/lib/client/track"

const ICONS: Record<Industry["icon"], LucideIcon> = { megaphone: Megaphone, camera: Camera, code: Code2, package: Package, sparkles: Sparkles, briefcase: Briefcase }
const OTHER = "__other"
const field = "h-12 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-[0.9375rem] text-zinc-800 shadow-sm outline-none transition focus:border-[#EA2264]/50 focus:ring-4 focus:ring-[#EA2264]/10"

interface State {
  industry: string | null
  offer: string
  target: string // category key, OTHER, or ""
  keywords: string
  gov: string
}

function fromIndustry(i: Industry): State {
  return {
    industry: i.slug,
    offer: i.example.offer,
    target: i.example.targetCategoryKey ?? OTHER,
    keywords: i.example.targetKeywords ?? "",
    gov: i.example.governorateKey,
  }
}

/**
 * Homepage / landing mini campaign builder (spec §7.3). Pure client-side:
 * no provider or AI calls. Shows a labelled illustration built from the
 * visitor's own answers and hands a draft to the real builder.
 */
export function MiniBuilder({ industry: fixedIndustry, source = "home" }: { industry?: string | null; source?: "home" | "landing" }) {
  const router = useRouter()
  const params = useSearchParams()
  const initial = getIndustry(fixedIndustry ?? params.get("industry"))
  const [s, setS] = useState<State>(() => (initial ? fromIndustry(initial) : { industry: null, offer: "", target: "", keywords: "", gov: "" }))
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // "ابدأ بالمثال ده" links (?industry=slug#try) prefill the builder in place.
  const linked = params.get("industry")
  useEffect(() => {
    const i = getIndustry(linked)
    if (i && !fixedIndustry) {
      setS(fromIndustry(i))
      setShown(true)
    }
  }, [linked, fixedIndustry])

  const set = (patch: Partial<State>) => {
    setS((x) => ({ ...x, ...patch }))
    setShown(false)
    setError(null)
  }

  const categoryKey = s.target && s.target !== OTHER ? s.target : null
  const keywords = s.target === OTHER ? s.keywords.trim() : ""
  const ready = s.offer.trim().length >= 3 && (!!categoryKey || keywords.length >= 2) && !!s.gov
  const illustration = useMemo(
    () => buildIllustration({ offer: s.offer, categoryKey, keywords: keywords || null, governorateKey: s.gov || null }),
    [s.offer, categoryKey, keywords, s.gov],
  )

  function preview(e: FormEvent) {
    e.preventDefault()
    if (!ready) {
      setError("اكتب اللي بتبيعه واختار نوع الشركات والمحافظة.")
      return
    }
    setShown(true)
  }

  async function proceed() {
    const draft = makeDraft({
      industry: s.industry,
      seller: getIndustry(s.industry)?.seller ?? null,
      offer: s.offer.trim(),
      categoryKey,
      keywords: keywords || null,
      governorateKey: s.gov || null,
      cityKey: null,
      source,
      // All /start answers except «بتبيع إيه» are given; resume at the summary.
      step: s.industry ? 4 : 0,
    })
    saveDraft(draft)
    track("campaign_configured", { industry: s.industry ?? undefined, category: categoryKey ?? undefined, governorate: s.gov || undefined, placement: source })
    setBusy(true)
    // Phase 7 (§19): the full preview — plain vs AI, what a package unlocks for this
    // campaign size — comes before signup; its CTA continues to signup / the builder.
    router.push("/start/preview")
  }

  const chips = INDUSTRIES.slice(0, 6)

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
      <form onSubmit={preview} noValidate className="rounded-3xl border border-gray-200 bg-white p-5 shadow-[0_30px_60px_-40px_rgba(13,17,100,0.35)] sm:p-7" aria-describedby="try-note">
        {!fixedIndustry ? (
          <fieldset className="mb-5">
            <legend className="mb-2 text-sm font-semibold text-gray-600">ابدأ من مثال قريب ليك</legend>
            <div className="flex flex-wrap gap-2">
              {chips.map((i) => {
                const Icon = ICONS[i.icon]
                const on = s.industry === i.slug
                return (
                  <button
                    key={i.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setS(fromIndustry(i))
                      setShown(false)
                      setError(null)
                    }}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/40",
                      on ? "border-[#EA2264] bg-[#fdf2f8] text-[#C2185B]" : "border-gray-200 bg-white text-gray-700 hover:border-[#EA2264]/40",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden /> {i.seller}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ) : null}

        <div className="space-y-4">
          <div>
            <label htmlFor="try-offer" className="mb-1.5 block text-[0.9375rem] font-bold text-zinc-800">
              {HOME.demo.fields.offer.label}
            </label>
            <input id="try-offer" className={field} maxLength={300} placeholder={HOME.demo.fields.offer.placeholder} value={s.offer} onChange={(e) => set({ offer: e.target.value, industry: null })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="try-target" className="mb-1.5 block text-[0.9375rem] font-bold text-zinc-800">
                {HOME.demo.fields.target.label}
              </label>
              <select id="try-target" className={field} value={s.target} onChange={(e) => set({ target: e.target.value })}>
                <option value="">{HOME.demo.fields.target.placeholder}</option>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.ar}
                  </option>
                ))}
                <option value={OTHER}>نوع تاني…</option>
              </select>
            </div>
            <div>
              <label htmlFor="try-area" className="mb-1.5 block text-[0.9375rem] font-bold text-zinc-800">
                {HOME.demo.fields.area.label}
              </label>
              <select id="try-area" className={field} value={s.gov} onChange={(e) => set({ gov: e.target.value })}>
                <option value="">{HOME.demo.fields.area.placeholder}</option>
                {GOVERNORATES.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.ar}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {s.target === OTHER ? (
            <div>
              <label htmlFor="try-keywords" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                اكتب نوع الشركات
              </label>
              <input id="try-keywords" className={field} maxLength={120} placeholder="مثلًا: محلات إلكترونيات" value={s.keywords} onChange={(e) => set({ keywords: e.target.value })} />
            </div>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-sm font-semibold text-rose-600">
            {error}
          </p>
        ) : null}
        <button type="submit" className={`${PRIMARY_CTA} mt-6 w-full px-6 py-4 text-base`}>
          <Eye className="h-5 w-5" aria-hidden /> {HOME.demo.cta}
        </button>
        <p id="try-note" className="mt-3 text-center text-xs leading-6 text-gray-500">
          {HOME.demo.note}
        </p>
      </form>

      {/* Illustration */}
      <div aria-live="polite">
        {shown && ready ? (
          <article className="animate-fade-up overflow-hidden rounded-3xl border border-gray-200 bg-white text-start shadow-[0_30px_70px_-35px_rgba(100,13,95,0.45)]">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gradient-to-l from-white to-[#fdf2f8] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white">
                  <Building2 className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-bold text-zinc-800">{illustration.company}</p>
                  <p className="text-xs text-gray-500">
                    حملة: {illustration.targetLabel} في {illustration.areaLabel}
                  </p>
                </div>
              </div>
              <ExampleBadge>{PREVIEW.exampleBadge}</ExampleBadge>
            </header>
            <div className="space-y-4 p-5">
              {[
                { icon: <Target className="h-4 w-4" />, title: PREVIEW.sections.relevance, body: illustration.relevance, tone: "text-[#C2185B] bg-[#fdf2f8]" },
                { icon: <Lightbulb className="h-4 w-4" />, title: PREVIEW.sections.opportunity, body: illustration.opportunity, tone: "text-amber-700 bg-amber-50" },
              ].map((b) => (
                <div key={b.title} className="flex gap-3">
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", b.tone)} aria-hidden>
                    {b.icon}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-zinc-800">{b.title}</p>
                    <p className="mt-0.5 text-sm leading-7 text-gray-600">{b.body}</p>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <MessageCircle className="h-4 w-4" aria-hidden /> {PREVIEW.sections.opener}
                </p>
                <p className="mt-1.5 text-sm leading-7 text-emerald-950">{illustration.opener}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs leading-6 text-gray-600">
                <p className="font-bold text-gray-700">{PREVIEW.sections.evidence}</p>
                <p>• {PREVIEW.evidenceObserved}</p>
                <p>• {PREVIEW.evidenceInferred}</p>
              </div>
              <p className="text-xs leading-6 text-gray-500">{PREVIEW.exampleNote}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => void proceed()} disabled={busy} className={`${PRIMARY_CTA} flex-1 px-6 py-3.5 text-base disabled:opacity-70`}>
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Sparkles className="h-5 w-5" aria-hidden />} {PREVIEW.cta}
                </button>
              </div>
              <p className="text-center text-xs text-gray-500">{PREVIEW.realPreviewOffer}</p>
            </div>
          </article>
        ) : (
          <div className="flex h-full min-h-[22rem] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-gray-200 bg-white/60 p-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#640D5F]/10 to-[#EA2264]/10 text-[#C2185B]">
              <MapPin className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-4 text-base font-bold text-zinc-800">هنا هتشوف شكل حملتك</p>
            <p className="mt-1 max-w-sm text-sm leading-7 text-gray-500">اختار نشاطك والشركات والمنطقة، واضغط «{HOME.demo.cta}».</p>
            <p className="mt-5 rounded-full bg-gray-100 px-4 py-1.5 text-xs font-semibold text-gray-600">مثال: شركة تسويق ← مطاعم ← الجيزة</p>
          </div>
        )}
      </div>
    </div>
  )
}
