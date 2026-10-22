"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import {
  ArrowLeft, ArrowRight, Briefcase, Building2, Check, CheckCircle2, Database, Eye, Globe, Lightbulb, Loader2, Map, MapPin, Navigation, Phone, Rocket, Search,
  Sparkles, Target, UserSearch, Users, type LucideIcon,
} from "lucide-react"
import { CATEGORY_ICON } from "@/lib/ui/category-icons"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { Callout, HueDot, cardBase, focusRing, type Hue } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import type { CampaignPrefill } from "@/server/campaigns/prefill"
import { resumeUrl, shortfall } from "@/server/campaigns/resume"
import { errorMessage, useMe, type BusinessProfile } from "./shared"
import { ShortfallPanel } from "./shortfall-panel"
import { DASHBOARD } from "@/content/copy"

/**
 * The one campaign builder. Every "new" entry in the app (sidebar, home
 * prompt, onboarding, old /dashboard/search links) lands here.
 * Wide step form on the right; a narrow checklist + live cost on the left.
 */

type Intent = "BUSINESS" | "INDIVIDUAL"
type Mode = "AI_PROSPECTING" | "BASIC" | "PREVIEW"

interface Estimate {
  requestedCount: number
  maxCredits: number
  availableCredits: number
  trialRemaining: number
  canAfford: boolean
  isDemo: boolean
  providerAvailable: boolean
  providerMessage: string | null
  notes: string[]
  ai: {
    available: boolean
    reason: string | null
    aiNeeded: number
    aiAvailable: number
    researchNeeded: number
    researchAvailable: number
    deepResearchEnabled: boolean
    maxDeepResearchPerCampaign: number
    canAfford: boolean
  } | null
}

const HUES: Hue[] = ["coral", "violet", "blue", "emerald", "amber", "magenta", "teal", "plum"]
const COUNTS = [25, 50, 100, 150, 300]
const ANY = "__any"

const STEPS: { key: string; title: string; icon: LucideIcon }[] = [
  { key: "goal", title: "بتبيع إيه", icon: Target },
  { key: "who", title: "مين", icon: Users },
  { key: "where", title: "فين", icon: MapPin },
  { key: "how", title: "العدد والنوع", icon: Sparkles },
  { key: "review", title: "ابدأ", icon: Rocket },
]

const TIPS: Record<string, string> = {
  goal: "اكتب الخدمة بالظبط: «تركيب كاميرات للمخازن» أحسن من «أنظمة أمان».",
  who: "حملة على نوع واحد من الشركات بتطلع أفكار ورسايل أقوى.",
  where: "تحديد المدينة أو الحي بيقلل التكرار وبيسهّل المتابعة.",
  how: "«لازم تليفون» = الكريدت بيتخصم بس على شركات تقدر تكلمها.",
  review: "بنحجز الحد الأقصى بس، وبنخصم على اللي اتسلم فعلًا.",
}

/* ------------------------------------------------------------------ */

function ChoiceCard({ selected, onClick, icon, hue, title, text, badge, disabled }: { selected: boolean; onClick: () => void; icon: ReactNode; hue: Hue; title: string; text: string; badge?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex w-full items-start gap-3.5 rounded-xl border bg-white p-4 text-start transition-all disabled:cursor-not-allowed disabled:opacity-50",
        selected ? "border-foreground shadow-[0_0_0_1px_#18181b,0_12px_28px_-18px_rgba(24,24,27,0.4)]" : "border-border hover:border-[#cfcfca]",
        focusRing,
      )}
    >
      <HueDot hue={hue} icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[0.9375rem] font-bold text-foreground">{title}</span>
          {badge ? <span className="rounded-full bg-[linear-gradient(135deg,#7c3aed,#ea2264)] px-2 py-0.5 text-[0.6875rem] font-semibold text-white">{badge}</span> : null}
        </span>
        <span className="mt-1 block text-[0.8125rem] leading-6 text-muted-foreground">{text}</span>
      </span>
      <span aria-hidden className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-foreground bg-foreground text-white" : "border-input bg-white")}>
        {selected ? <Check className="h-3 w-3" /> : null}
      </span>
    </button>
  )
}

function StepHeading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-[1.375rem] font-bold leading-tight tracking-tight text-foreground">{title}</h2>
      {text ? <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{text}</p> : null}
    </div>
  )
}

function Field({ label, hint, htmlFor, optional, children }: { label: string; hint?: string; htmlFor?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
        {label}
        {optional ? <span className="mr-1.5 text-[0.8125rem] font-normal text-muted-foreground">(اختياري)</span> : null}
      </Label>
      {children}
      {hint ? <p className="text-[0.8125rem] leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function Toggle({ on, onChange, icon, title, text }: { on: boolean; onChange: (v: boolean) => void; icon: ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn("flex w-full items-center gap-3 rounded-xl border p-3.5 text-start transition-colors", on ? "border-[#bfe7d2] bg-[#f3fbf7]" : "border-border bg-white hover:bg-[#fafaf9]", focusRing)}
    >
      <HueDot hue={on ? "emerald" : "slate"} icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        <span className="block text-[0.8125rem] text-muted-foreground">{text}</span>
      </span>
      <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-emerald-500" : "bg-[#dcdcd8]")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-0.5" : "left-[1.375rem]")} />
      </span>
    </button>
  )
}

/** Big, tile-style select for the "where" step. */
function PlaceSelect({ icon, hue, label, value, placeholder, disabled, onChange, options, anyLabel }: {
  icon: ReactNode
  hue: Hue
  label: string
  value: string | null
  placeholder: string
  disabled?: boolean
  onChange: (v: string | null) => void
  options: { key: string; ar: string }[]
  anyLabel?: string
}) {
  return (
    <div className={cn("rounded-2xl border bg-white p-4 transition-colors", disabled ? "border-border/70 opacity-60" : value ? "border-foreground/70 shadow-[0_10px_24px_-18px_rgba(24,24,27,0.4)]" : "border-border")}>
      <div className="mb-3 flex items-center gap-2.5">
        <HueDot hue={hue} icon={icon} />
        <span className="text-sm font-bold text-foreground">{label}</span>
        {value ? <CheckCircle2 className="mr-auto h-4 w-4 text-emerald-600" aria-hidden /> : null}
      </div>
      <Select value={value ?? (anyLabel ? ANY : undefined)} onValueChange={(v) => onChange(v === ANY ? null : v)} disabled={disabled}>
        <SelectTrigger aria-label={label} className="h-12 w-full rounded-xl bg-[#fafaf9] text-[0.9375rem] font-medium">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          {anyLabel ? <SelectItem value={ANY}>{anyLabel}</SelectItem> : null}
          {options.map((o) => (
            <SelectItem key={o.key} value={o.key}>
              {o.ar}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/* ------------------------------------------------------------------ */

export function CampaignBuilder({ initial }: { initial: CampaignPrefill }) {
  const router = useRouter()
  const me = useMe()
  const profiles = useSWR<{ items: BusinessProfile[] }>("/api/profiles", fetcher)
  const list = useMemo(() => profiles.data?.items ?? [], [profiles.data])

  const [step, setStep] = useState(initial.startStep)
  const [intent, setIntent] = useState<Intent>(initial.intent)
  const [profileId, setProfileId] = useState<string | null>(initial.profileId)
  const [offer, setOffer] = useState("")
  const [quickName, setQuickName] = useState("")
  const [quickOffer, setQuickOffer] = useState(initial.offer)
  const [campaignName, setCampaignName] = useState(initial.campaignName)
  const [categoryKey, setCategoryKey] = useState<string | null>(initial.categoryKey)
  const [keywords, setKeywords] = useState(initial.keywords)
  const [catFilter, setCatFilter] = useState("")
  const [gov, setGov] = useState<string | null>(initial.governorateKey)
  const [city, setCity] = useState<string | null>(initial.cityKey)
  const [district, setDistrict] = useState<string | null>(initial.districtKey)
  const [count, setCount] = useState(initial.count)
  const [requirePhone, setRequirePhone] = useState(initial.requirePhone || initial.intent === "BUSINESS")
  const [requireWebsite, setRequireWebsite] = useState(initial.requireWebsite)
  const [mode, setMode] = useState<Mode>(initial.mode ?? (initial.intent === "INDIVIDUAL" ? "BASIC" : "AI_PROSPECTING"))
  const [research, setResearch] = useState(initial.research)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [estimateError, setEstimateError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const idemKey = useRef<string | null>(null)

  const profile = list.find((p) => p.id === profileId) ?? null
  const isBusiness = intent === "BUSINESS"
  const wallet = me.data?.wallet
  const trialRemaining = wallet?.trialRemaining ?? 0

  // Default profile, then seed targeting from it (never overriding the link's prefill).
  useEffect(() => {
    if (!profileId && list.length) setProfileId((list.find((p) => p.isDefault) ?? list[0]).id)
  }, [list, profileId])
  useEffect(() => {
    if (!profile) return
    // An offer typed in the public funnel wins over the saved profile default.
    setOffer(initial.offer || profile.mainOffer)
    setCategoryKey((c) => c ?? profile.targetCategories[0] ?? null)
    setGov((g) => g ?? profile.targetGovernorates[0] ?? null)
  }, [profile, initial.offer])

  const governorate = GOVERNORATES.find((g) => g.key === gov)
  const cityNode = governorate?.cities.find((c) => c.key === city)
  const category = CATEGORIES.find((c) => c.key === categoryKey)
  const suggested = useMemo(() => new Set(profile?.targetCategories ?? []), [profile])
  const cats = useMemo(() => {
    const f = catFilter.trim()
    const all = [...CATEGORIES].sort((a, b) => Number(suggested.has(b.key)) - Number(suggested.has(a.key)))
    return f ? all.filter((c) => c.ar.includes(f) || c.en.toLowerCase().includes(f.toLowerCase()) || c.synonyms.some((s) => s.includes(f))) : all
  }, [catFilter, suggested])

  const effectiveMode: Mode = !isBusiness && mode === "AI_PROSPECTING" ? "BASIC" : mode
  const aiMode = effectiveMode === "AI_PROSPECTING"
  const body = useMemo(
    () => ({
      intent,
      mode: effectiveMode === "PREVIEW" ? "PREVIEW" : "PAID",
      categoryKey,
      keywords: keywords.trim() || null,
      governorateKey: gov,
      cityKey: city,
      districtKey: district,
      requestedCount: effectiveMode === "PREVIEW" ? Math.min(count, Math.max(1, trialRemaining)) : count,
      requirePhone,
      requireWebsite,
      campaign: {
        productMode: aiMode ? "AI_PROSPECTING" : "BASIC",
        businessProfileId: aiMode ? profileId : null,
        campaignName: campaignName.trim() || null,
        offerOverride: aiMode && profile && offer.trim() && offer.trim() !== profile.mainOffer ? offer.trim() : null,
        deepResearchCount: aiMode ? research : 0,
      },
    }),
    [intent, effectiveMode, aiMode, categoryKey, keywords, gov, city, district, count, trialRemaining, requirePhone, requireWebsite, profileId, campaignName, profile, offer, research],
  )
  const targetReady = (!!categoryKey || keywords.trim().length >= 2) && !!gov

  // Live quote as soon as "who" and "where" are known.
  useEffect(() => {
    idemKey.current = null
    if (!targetReady) {
      setEstimate(null)
      return
    }
    const ctrl = new AbortController()
    setEstimating(true)
    setEstimateError(null)
    const t = setTimeout(() => {
      api<Estimate>("/api/search/estimate", { body, signal: ctrl.signal })
        .then(setEstimate)
        .catch((e) => !ctrl.signal.aborted && setEstimateError(errorMessage(e)))
        .finally(() => !ctrl.signal.aborted && setEstimating(false))
    }, 350)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [body, targetReady])

  const needsQuickProfile = isBusiness && aiMode && !profile
  const goalReady = !isBusiness || !aiMode || (profile ? offer.trim().length >= 3 : quickName.trim().length >= 2 && quickOffer.trim().length >= 3)
  const stepReady = [goalReady, !!categoryKey || keywords.trim().length >= 2, !!gov, true, true]
  const firstMissing = stepReady.findIndex((r) => !r)
  const canVisit = (i: number) => firstMissing === -1 || i <= firstMissing

  /** Create a minimal profile inline so nobody gets bounced out of the flow. */
  async function ensureProfile() {
    if (!needsQuickProfile) return true
    try {
      const res = await api<{ profile: BusinessProfile }>("/api/profiles", { body: { businessName: quickName.trim(), mainOffer: quickOffer.trim(), services: [], targetCategories: [], targetGovernorates: [], targetCities: [] } })
      await profiles.mutate()
      setProfileId(res.profile.id)
      setOffer(res.profile.mainOffer)
      toast.success("اتعمل ملف لشركتك — تقدر تكمّله بعدين من «ملف شركتي».")
      return true
    } catch (e) {
      toast.error(errorMessage(e))
      return false
    }
  }

  async function next() {
    if (!stepReady[step]) return
    if (step === 0) {
      setBusy(true)
      const ok = await ensureProfile()
      setBusy(false)
      if (!ok) return
      // A prompt / deep link already chose who + where: jump to "how".
      if (initial.prefilled && targetReady) return setStep(3)
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }

  async function create() {
    if (!idemKey.current) idemKey.current = newIdempotencyKey()
    setBusy(true)
    try {
      const res = await api<{ job: { id: string } }>("/api/search/jobs", { body, idempotencyKey: idemKey.current })
      toast.success("الحملة بدأت — بنجمع الشركات دلوقتي")
      router.push(`/dashboard/results/${res.job.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }

  // Decision point only: research quota is 0 while configuring an AI campaign.
  const packagesForResearch = useSWR<{ packages: { key: string; name: string; priceMinor: number; deepResearch: number }[] }>(aiMode && (wallet?.researchAvailable ?? 0) === 0 ? "/api/packages" : null, fetcher)
  const researchPkg = packagesForResearch.data?.packages.filter((p) => p.deepResearch > 0).sort((a, b) => a.priceMinor - b.priceMinor)[0] ?? null
  const aiBlocked = aiMode && !!estimate?.ai && !estimate.ai.available
  // Exact shortfall for the in-context purchase (never shown as a guess: from the live estimate).
  const gap = estimate
    ? shortfall(
        { leads: estimate.maxCredits, ai: aiMode ? estimate.ai?.aiNeeded ?? 0 : 0, research: aiMode ? estimate.ai?.researchNeeded ?? 0 : 0 },
        { leads: estimate.availableCredits, ai: estimate.ai?.aiAvailable ?? 0, research: estimate.ai?.researchAvailable ?? 0 },
      )
    : null
  const cannotAfford = !!estimate && (!estimate.canAfford || (aiMode && !!estimate.ai && !estimate.ai.canAfford))
  const researchMax = Math.min(count, wallet?.researchAvailable ?? 0, estimate?.ai?.maxDeepResearchPerCampaign ?? 30)
  const whereLabel = [cityNode?.districts?.find((d) => d.key === district)?.ar, cityNode && cityNode.ar !== governorate?.ar ? cityNode.ar : null, governorate?.ar].filter(Boolean).join("، ")
  const whoLabel = category?.ar ?? (keywords.trim() || null)
  const modeLabel = aiMode ? "AI Prospecting" : effectiveMode === "PREVIEW" ? "معاينة مجانية" : "بيانات فقط"
  const goalLabel = isBusiness ? (aiMode ? offer.trim() || profile?.mainOffer || quickOffer.trim() || null : "عملاء لشركتك") : "فرص لمهارتك"
  const returnTo = {
    label: whoLabel && whereLabel ? `${whoLabel} في ${whereLabel}` : "حملتك",
    path: resumeUrl({
      intent,
      mode: effectiveMode,
      profileId,
      offer: aiMode ? offer.trim() || quickOffer.trim() || null : null,
      categoryKey,
      keywords,
      governorateKey: gov,
      cityKey: city,
      districtKey: district,
      count,
      requirePhone,
      requireWebsite,
      research: aiMode ? research : 0,
      campaignName,
    }),
  }
  const stepValue: (string | null)[] = [goalLabel, whoLabel, whereLabel || null, `${formatNumber(body.requestedCount)} شركة · ${modeLabel}`, null]

  return (
    <div className="mx-auto w-full max-w-[120rem] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8 2xl:px-12">
      {/* Compact header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <span className="rounded-[0.875rem] bg-white p-1.5 shadow-[0_0_0_1px_rgba(24,24,27,0.06),0_8px_20px_-10px_rgba(24,24,27,0.2)]">
            <HueDot hue="magenta" icon={<Sparkles />} size="lg" />
          </span>
          <div>
            <h1 className="text-[1.5rem] font-bold leading-tight tracking-tight text-foreground">
              {initial.fromOrder ? "كمّل حملتك" : initial.fromFunnel ? "حملتك جاهزة" : initial.welcome ? "يلا نعمل أول حملة" : "حملة جديدة"}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {initial.fromOrder ? (
                "رجعنالك كل اختياراتك من قبل الدفع — راجع التكلفة وابدأ."
              ) : initial.fromFunnel ? (
                "حفظنا إجاباتك — فاضل تختار عدد الشركات ونوع الحملة، وهتشوف التكلفة قبل أي خصم."
              ) : initial.fromPrompt ? (
                <>جهزنا اختياراتك من «{initial.fromPrompt}» — راجعها وكمّل.</>
              ) : (
                "٥ خطوات قصيرة، وهتشوف التكلفة قبل أي خصم."
              )}
            </p>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] 2xl:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Step form (wide) */}
        <section className={cn(cardBase, "min-w-0 p-5 sm:p-7")}>
          <p className="mb-2 text-[0.8125rem] font-semibold text-[#7c3aed]">
            خطوة {formatNumber(step + 1)} من {formatNumber(STEPS.length)}
          </p>

          {step === 0 ? (
            <>
              <StepHeading title="إيه هدفك من الحملة؟" />
              <div className="grid gap-3 md:grid-cols-2">
                <ChoiceCard selected={isBusiness} onClick={() => setIntent("BUSINESS")} icon={<Building2 />} hue="blue" title="عايز عملاء لشركتي" text="شركات تستهدفها بخدمتك، ومع كل شركة فكرة بيع ورسالة." />
                <ChoiceCard selected={!isBusiness} onClick={() => setIntent("INDIVIDUAL")} icon={<UserSearch />} hue="violet" title="بدوّر على فرص لمهارتي" text="جهات مناسبة لشغلك أو تدريبك تتواصل معاها." />
              </div>

              {isBusiness ? (
                <div className="mt-7 space-y-5 border-t border-border pt-6">
                  {profiles.isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="جاري التحميل" />
                  ) : list.length ? (
                    <>
                      {list.length > 1 ? (
                        <Field label="بتبيع باسم أنهي شركة؟">
                          <div className="flex flex-wrap gap-2">
                            {list.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                aria-pressed={p.id === profileId}
                                onClick={() => setProfileId(p.id)}
                                className={cn("inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors", p.id === profileId ? "border-foreground bg-foreground text-white" : "border-border bg-white hover:bg-[#fafaf9]", focusRing)}
                              >
                                <Briefcase className="h-4 w-4" aria-hidden /> {p.businessName}
                              </button>
                            ))}
                          </div>
                        </Field>
                      ) : null}
                      <Field label={`إيه اللي عايز تبيعه في الحملة دي${list.length === 1 && profile ? ` (${profile.businessName})` : ""}؟`} htmlFor="offer" hint="بنبني عليها فكرة البيع والرسالة لكل شركة. تغييرها هنا بيأثر على الحملة دي بس.">
                        <Textarea id="offer" rows={2} maxLength={300} className="bg-white text-[0.9375rem]" value={offer} onChange={(e) => setOffer(e.target.value)} />
                      </Field>
                    </>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2">
                      <Field label="اسم شركتك" htmlFor="qname">
                        <Input id="qname" maxLength={120} className="h-11 bg-white text-[0.9375rem]" placeholder="مثال: عين أمان" value={quickName} onChange={(e) => setQuickName(e.target.value)} />
                      </Field>
                      <Field label="بتبيع إيه بالظبط؟" htmlFor="qoffer" hint="هنحفظها كملف لشركتك — تقدر تعدّله بعدين.">
                        <Input id="qoffer" maxLength={300} className="h-11 bg-white text-[0.9375rem]" placeholder="مثال: تركيب كاميرات مراقبة للمحلات" value={quickOffer} onChange={(e) => setQuickOffer(e.target.value)} />
                      </Field>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-6">
                  <Callout tone="info">وجود جهة في النتايج مش معناه إن عندها وظيفة فاضية — دي جهات مناسبة تبحث عنها وتتواصل معاها باحترافية.</Callout>
                </div>
              )}
            </>
          ) : null}

          {step === 1 ? (
            <>
              <StepHeading title={isBusiness ? "مين الشركات اللي عايز توصلها؟" : "أنهي جهات تناسب مهارتك؟"} text="اختار نوع واحد، أو اكتبه بكلامك تحت." />
              <div className="relative mb-4 max-w-sm">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9b9b96]" aria-hidden />
                <Input aria-label="دوّر في الأنواع" className="h-10 bg-white pr-9" placeholder="دوّر… (مثلًا: عيادات)" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} />
              </div>
              <div role="radiogroup" aria-label="نوع النشاط" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {cats.map((c, i) => {
                  const Icon = CATEGORY_ICON[c.key] ?? Building2
                  const on = categoryKey === c.key
                  return (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setCategoryKey(on ? null : c.key)}
                      className={cn(
                        "relative flex items-center gap-2.5 rounded-xl border bg-white p-3 text-start transition-all",
                        on ? "border-foreground shadow-[0_0_0_1px_#18181b]" : "border-border hover:border-[#cfcfca] hover:bg-[#fcfcfb]",
                        focusRing,
                      )}
                    >
                      <HueDot hue={HUES[i % HUES.length]} icon={<Icon />} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{c.ar}</span>
                      {suggested.has(c.key) ? <span className="absolute -top-2 left-2 rounded-full bg-[#7c3aed] px-1.5 py-px text-[0.625rem] font-semibold text-white">مقترح</span> : null}
                      {on ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> : null}
                    </button>
                  )
                })}
              </div>
              <div className="mt-6 max-w-lg">
                <Field label="أو اكتبه بكلامك" htmlFor="kw" optional hint="مثال: «محلات إلكترونيات» أو «مصانع ملابس».">
                  <Input id="kw" maxLength={120} className="h-11 bg-white text-[0.9375rem]" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
                </Field>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <StepHeading title="فين بالظبط؟" text="المحافظة إجبارية — والمدينة والحي لو عايز نتايج أدق." />
              <div className="grid gap-4 md:grid-cols-3">
                <PlaceSelect
                  icon={<Map />}
                  hue="coral"
                  label="المحافظة"
                  value={gov}
                  placeholder="اختار المحافظة"
                  options={GOVERNORATES}
                  onChange={(v) => {
                    setGov(v)
                    setCity(null)
                    setDistrict(null)
                  }}
                />
                <PlaceSelect
                  icon={<Navigation />}
                  hue="blue"
                  label="المدينة"
                  value={city}
                  placeholder="كل المحافظة"
                  anyLabel="كل المحافظة"
                  disabled={!governorate}
                  options={governorate?.cities ?? []}
                  onChange={(v) => {
                    setCity(v)
                    setDistrict(null)
                  }}
                />
                <PlaceSelect
                  icon={<MapPin />}
                  hue="teal"
                  label="الحي"
                  value={district}
                  placeholder="كل المدينة"
                  anyLabel="كل المدينة"
                  disabled={!cityNode?.districts?.length}
                  options={cityNode?.districts ?? []}
                  onChange={setDistrict}
                />
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <StepHeading title="عايز كام شركة، وإزاي؟" text="الكريدت بيتخصم بس على الشركات المؤهلة اللي اتسلمت فعلًا." />
              <Field label="عدد الشركات">
                <div className="flex flex-wrap items-center gap-2">
                  {COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={count === n}
                      onClick={() => setCount(n)}
                      className={cn("h-10 min-w-[4rem] rounded-xl border px-3.5 text-sm font-bold tabular-nums transition-colors", count === n ? "border-foreground bg-foreground text-white" : "border-border bg-white hover:bg-[#fafaf9]", focusRing)}
                    >
                      {formatNumber(n)}
                    </button>
                  ))}
                  <Input aria-label="عدد مخصص" dir="ltr" inputMode="numeric" className="h-10 w-24 bg-white text-center font-semibold" value={String(count)} onChange={(e) => setCount(Math.max(1, Math.min(1000, Number(e.target.value.replace(/\D/g, "")) || 1)))} />
                </div>
              </Field>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <Toggle on={requirePhone} onChange={setRequirePhone} icon={<Phone />} title="لازم يكون فيه تليفون" text="ادفع بس على شركات تقدر تكلمها." />
                <Toggle on={requireWebsite} onChange={setRequireWebsite} icon={<Globe />} title="لازم يكون ليها موقع" text="عدد أقل، بس معلومات أغنى." />
              </div>
              <div className="mt-7 border-t border-border pt-6">
                <p className="mb-3 text-sm font-semibold text-foreground">نوع الحملة</p>
                <div className="grid gap-3 xl:grid-cols-3">
                  {isBusiness ? (
                    <ChoiceCard selected={aiMode} onClick={() => setMode("AI_PROSPECTING")} icon={<Sparkles />} hue="magenta" title="AI Prospecting" badge="موصى بيه" text="البيانات + ليه مناسبة + فكرة بيع + رسالة واتساب لكل شركة." />
                  ) : null}
                  <ChoiceCard selected={effectiveMode === "BASIC"} onClick={() => setMode("BASIC")} icon={<Database />} hue="blue" title="بيانات فقط" text="بيانات الشركات والتواصل المتاحة، من غير تحليل." />
                  <ChoiceCard
                    selected={effectiveMode === "PREVIEW"}
                    onClick={() => setMode("PREVIEW")}
                    disabled={trialRemaining <= 0}
                    icon={<Eye />}
                    hue="emerald"
                    title="معاينة مجانية"
                    text={trialRemaining > 0 ? `${formatNumber(trialRemaining)} نتيجة ببيانات تواصل مخفية جزئيًا.` : "خلصت المعاينات المجانية."}
                  />
                </div>
                {cannotAfford ? (
                  <p className="mt-4 rounded-xl border border-[#f3dfb6] bg-[#fffbf2] p-3.5 text-[0.8125rem] leading-6 text-[#7a5a1c]">
                    رصيدك الحالي مش كافي للعدد ده. كمّل للخطوة الأخيرة وهتلاقي الباقة اللي بتغطي الناقص، وحملتك هتفضل محفوظة لحد ما الدفع يتفعّل.
                  </p>
                ) : null}
                {initial.fromFunnel && effectiveMode === "PREVIEW" ? (
                  <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[0.8125rem] leading-6 text-emerald-900">
                    اخترنالك المعاينة المجانية علشان تشوف نتايج حقيقية لنفس حملتك قبل ما تدفع — بيانات التواصل بتبان جزئيًا. لما تعجبك، اشتري باقة وكمّل الحملة كاملة.
                  </p>
                ) : null}
                {aiMode ? (
                  <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#e7dcfb] bg-[#faf7ff] p-4">
                    <HueDot hue="violet" icon={<Lightbulb />} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-foreground">بحث متعمق (اختياري)</p>
                      <p className="text-[0.8125rem] leading-5 text-muted-foreground">نقرا موقع الشركة نفسها عشان التحليل يبقى أدق — متاح عندك {formatNumber(wallet?.researchAvailable ?? 0)}.</p>
                      {(wallet?.researchAvailable ?? 0) === 0 ? (
                        <p className="mt-1 text-xs leading-5 text-[#6d28d9]">
                          {DASHBOARD.researchHint(researchPkg?.name ?? null)}{" "}
                          {researchPkg ? (
                            <a href={`/dashboard/credits?${new URLSearchParams({ package: researchPkg.key, returnTo: returnTo.path, campaign: returnTo.label })}#buy`} className="font-semibold underline">
                              شوف الباقة
                            </a>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                    <Input aria-label="عدد البحث المتعمق" dir="ltr" inputMode="numeric" className="h-10 w-20 bg-white text-center font-semibold" value={String(research)} disabled={researchMax === 0} onChange={(e) => setResearch(Math.max(0, Math.min(researchMax, Number(e.target.value.replace(/\D/g, "")) || 0)))} />
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <StepHeading title="كله جاهز — ابدأ" text="راجع الملخص على الجنب، وتقدر ترجع لأي خطوة وتعدّل." />
              <div className="max-w-xl space-y-5">
                <Field label="اسم الحملة" htmlFor="cname" optional hint="عشان تلاقيها بسهولة بعدين.">
                  <Input id="cname" maxLength={120} className="h-11 bg-white text-[0.9375rem]" placeholder={whoLabel && whereLabel ? `${whoLabel} — ${whereLabel}` : "مثال: كاميرات — محلات الجيزة"} value={campaignName} onChange={(e) => setCampaignName(e.target.value)} />
                </Field>
                {estimate?.isDemo ? <Callout tone="demo">وضع تجريبي: النتايج والتحليلات بيانات وهمية للتجربة فقط.</Callout> : null}
                {aiBlocked ? <Callout tone="warning">{estimate?.ai?.reason} تقدر تكمّل بـ«بيانات فقط».</Callout> : null}
                {estimate && !estimate.providerAvailable ? <Callout tone="danger">{estimate.providerMessage ?? "مصدر البيانات مش متاح دلوقتي"}</Callout> : null}
                {cannotAfford && gap ? <ShortfallPanel gap={gap} returnTo={returnTo} onReduce={() => setStep(3)} /> : null}
                {estimate?.notes.length ? (
                  <ul className="space-y-2 text-[0.8125rem] leading-6 text-muted-foreground">
                    {estimate.notes.map((n) => (
                      <li key={n} className="flex gap-2">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden /> {n}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </>
          ) : null}

          {/* Navigation */}
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-5">
            {step > 0 ? (
              <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => setStep((s) => s - 1)}>
                <ArrowRight aria-hidden /> رجوع
              </Button>
            ) : null}
            <span className="flex-1" />
            {step < STEPS.length - 1 ? (
              <Button type="button" size="lg" className="min-w-[9rem]" disabled={!stepReady[step] || busy} onClick={() => void next()}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} التالي <ArrowLeft aria-hidden />
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                className="min-w-[11rem] bg-[linear-gradient(135deg,#18181b,#4c1d95)] hover:opacity-95"
                disabled={busy || estimating || !estimate || !estimate.providerAvailable || cannotAfford || aiBlocked || !targetReady}
                onClick={() => void create()}
              >
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Rocket aria-hidden />} ابدأ الحملة
              </Button>
            )}
          </div>
        </section>

        {/* Checklist + cost (narrow) */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <nav aria-label="خطوات الحملة" className={cn(cardBase, "p-3")}>
            <ol className="relative">
              {STEPS.map((s, i) => {
                const done = i < step && stepReady[i]
                const current = i === step
                const value = stepValue[i]
                return (
                  <li key={s.key} className="relative">
                    {i < STEPS.length - 1 ? <span aria-hidden className={cn("absolute right-[1.4375rem] top-11 h-[calc(100%-2.25rem)] w-0.5 rounded-full", done ? "bg-emerald-400" : "bg-border")} /> : null}
                    <button
                      type="button"
                      disabled={!canVisit(i) || busy}
                      onClick={() => setStep(i)}
                      aria-current={current ? "step" : undefined}
                      className={cn("relative flex w-full items-start gap-3 rounded-xl p-2.5 text-start transition-colors disabled:cursor-not-allowed", current ? "bg-[#f6f3ff]" : "hover:bg-[#fafaf9]", focusRing)}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors",
                          done ? "bg-emerald-500 text-white shadow-[0_4px_10px_-4px_rgba(16,185,129,0.8)]" : current ? "bg-foreground text-white ring-4 ring-[#e9e3ff]" : "border border-input bg-white text-[#9b9b96]",
                        )}
                      >
                        {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : formatNumber(i + 1)}
                      </span>
                      <span className="min-w-0 flex-1 pt-0.5">
                        <span className={cn("block text-sm font-bold", current || done ? "text-foreground" : "text-muted-foreground")}>{s.title}</span>
                        {value ? <span className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground">{value}</span> : null}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Cost */}
          <div className={cn(cardBase, "p-4")}>
            <p className="text-xs font-semibold text-muted-foreground">التكلفة</p>
            {!targetReady ? (
              <p className="mt-1.5 text-[0.8125rem] leading-6 text-muted-foreground">اختار «مين» و«فين» وهنحسبها على طول.</p>
            ) : estimating && !estimate ? (
              <p className="mt-2 flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> بنحسب…
              </p>
            ) : estimateError ? (
              <p className="mt-1.5 text-[0.8125rem] text-[#b4213f]">{estimateError}</p>
            ) : estimate ? (
              <div className="mt-2 space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <p className="text-2xl font-bold leading-none text-foreground tabular-nums">
                    {formatNumber(estimate.maxCredits)} <span className="text-[0.8125rem] font-medium text-muted-foreground">كريدت بحد أقصى</span>
                  </p>
                </div>
                <div className="flex items-center justify-between text-[0.8125rem]">
                  <span className="text-muted-foreground">رصيدك</span>
                  <span className={cn("font-semibold tabular-nums", estimate.canAfford ? "text-[#11704a]" : "text-[#b4213f]")}>{formatNumber(estimate.availableCredits)}</span>
                </div>
                {aiMode && estimate.ai ? (
                  <div className="flex items-center justify-between text-[0.8125rem]">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-[#a21caf]" aria-hidden /> تحليلات
                    </span>
                    <span className={cn("font-semibold tabular-nums", estimate.isDemo || estimate.ai.aiAvailable >= estimate.ai.aiNeeded ? "text-foreground" : "text-[#b4213f]")}>
                      {formatNumber(estimate.ai.aiNeeded)} / {formatNumber(estimate.ai.aiAvailable)}
                    </span>
                  </div>
                ) : null}
                <p className="border-t border-border pt-2.5 text-xs leading-5 text-muted-foreground">بتدفع بس على اللي اتسلم، والباقي بيرجعلك.</p>
              </div>
            ) : null}
          </div>

          <p className="flex gap-2 rounded-xl border border-[#f3dfb6] bg-[#fffbf2] p-3.5 text-[0.8125rem] leading-6 text-[#7a5a1c]">
            <Lightbulb className="mt-1 h-4 w-4 shrink-0" aria-hidden /> {TIPS[STEPS[step].key]}
          </p>
        </aside>
      </div>
    </div>
  )
}
