"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, ArrowRight, Briefcase, Check, ChevronDown, Database, Eye, Lightbulb, Loader2, MessageSquareText, Pencil, Rocket, Search } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { Callout, Page, PageHeader, Steps, cardBase, focusRing } from "@/components/kit"
import { ActionBar } from "@/components/kit/action-bar"
import { Receipt, ReceiptRow, ReceiptTotal } from "@/components/kit/receipt"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FIELD_HELP, FIELD_LABEL, FIELD_OPTIONAL } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import { CATEGORIES, MAX_TYPES, defaultSearchTermsFor, hybridKeywords } from "@/server/taxonomy/categories"
import { normalizeName } from "@/server/normalize/arabic"
import { MAX_TERMS } from "@/lib/client/campaign-draft"
import { BusinessTypesPicker, GROUP_COUNT, TYPE_COUNT } from "@/components/inputs/business-type-picker"
import { KeywordInput } from "@/components/inputs/keyword-input"
import { CountInput } from "@/components/inputs/count-input"
import { SearchSelect } from "@/components/inputs/search-select"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import type { CampaignPrefill } from "@/server/campaigns/prefill"
import { resumeUrl, shortfall } from "@/server/campaigns/resume"
import { errorMessage, useMe, type BusinessProfile } from "./shared"
import { ShortfallPanel } from "./shortfall-panel"
import { ContactRequirements, LeadFilters, cleanFilters, type EnrichmentInfo, type FilterSupportMap, type LeadFiltersValue } from "./lead-filters"
import { leadFiltersCopy } from "@/content/copy/lead-filters"
import { DASHBOARD } from "@/content/copy"
import { BUILDER_STEPS, builderStartStep, creditsToClients, needsOffer, previewModeVisible, shouldCreateQuickProfile, stepReadiness, type BuilderMode } from "./campaign-steps"

/**
 * The one campaign builder. Every "new" entry in the app (sidebar, home
 * prompt, onboarding, old /dashboard/search links) lands here.
 * 3 steps: who + where → how many / mode (business profile asked here, only
 * for AI messages) → review. Live cost in a receipt on desktop and in a
 * sticky action bar on phones.
 */

type Intent = "BUSINESS" | "INDIVIDUAL"
type Mode = BuilderMode

interface Estimate {
  requestedCount: number
  maxCredits: number
  availableCredits: number
  trialRemaining: number
  canAfford: boolean
  isDemo: boolean
  providerAvailable: boolean
  providerMessage: string | null
  filterSupport?: FilterSupportMap
  unsupportedFilters?: string[]
  enrichment?: EnrichmentInfo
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

const COUNTS = [25, 50, 100, 150, 300]

const TIPS: Record<string, string> = {
  target: "حدّد المدينة أو الحي لو تقدر: القايمة بتبقى أقرب ليك وأسهل في المتابعة.",
  how: "«لازم رقم تليفون» = مش هتدفع غير على عملاء تقدر تكلّمهم.",
  review: "بنحجز الحد الأقصى بس، وبنخصم على اللي وصلك فعلًا. الباقي بيرجع لرصيدك.",
}

/* ------------------------------------------------------------------ */

function ChoiceCard({ selected, onClick, icon, title, text, badge, disabled }: { selected: boolean; onClick: () => void; icon: ReactNode; title: string; text: string; badge?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-2xl border bg-card p-4 text-start transition-[border-color,box-shadow,background-color] duration-[var(--dur-1)] disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong hover:border-input",
        focusRing,
      )}
    >
      <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-5", selected ? "bg-primary text-primary-foreground" : "bg-accent text-primary")}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-foreground">{title}</span>
          {badge ? <span className="inline-flex h-6 items-center rounded-full bg-info-soft px-2 text-xs font-semibold text-info-ink">{badge}</span> : null}
        </span>
        <span className="mt-1 block text-meta text-muted-foreground">{text}</span>
      </span>
      <span aria-hidden className={cn("mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card")}>
        {selected ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
    </button>
  )
}

function StepHeading({ title, text }: { title: string; text?: ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="font-display text-h3 font-semibold text-foreground">{title}</h2>
      {text ? <p className="mt-1 text-sm text-muted-foreground">{text}</p> : null}
    </div>
  )
}

function Field({ label, hint, htmlFor, optional, children, id }: { label: string; hint?: ReactNode; htmlFor?: string; optional?: boolean; children: ReactNode; id?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={FIELD_LABEL}>
        {label}
        {optional ? <span className={cn("ms-1.5", FIELD_OPTIONAL)}>(اختياري)</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={id} className={FIELD_HELP}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function PlaceSelect({ id, label, value, placeholder, disabled, onChange, options, anyLabel, search }: {
  id: string
  label: string
  value: string | null
  placeholder: string
  disabled?: boolean
  onChange: (v: string | null) => void
  options: { key: string; ar: string; en?: string; aliases?: string[] }[]
  anyLabel?: string
  search: string
}) {
  // Arabic names only in the list (no English hints in the Arabic UI); English still matches the search.
  const groups = useMemo(() => [{ key: "all", options: options.map((o) => ({ value: o.key, label: o.ar, keywords: [...(o.aliases ?? []), ...(o.en ? [o.en] : [])] })) }], [options])
  return (
    <Field label={label} htmlFor={id}>
      <SearchSelect id={id} ariaLabel={label} value={value} onChange={onChange} disabled={disabled} anyLabel={anyLabel} placeholder={placeholder} searchPlaceholder={search} emptyText="مفيش مكان بالاسم ده." groups={groups} size="lg" />
    </Field>
  )
}

/* ------------------------------------------------------------------ */

export function CampaignBuilder({ initial }: { initial: CampaignPrefill }) {
  const router = useRouter()
  const me = useMe()
  const profiles = useSWR<{ items: BusinessProfile[] }>("/api/profiles", fetcher)
  const list = useMemo(() => profiles.data?.items ?? [], [profiles.data])
  // Free-preview claims follow caps.trial (served by /api/packages), never the config limit alone.
  const catalog = useSWR<{ aiAvailable?: boolean; trial?: { available: boolean }; packages: { key: string; name: string; priceMinor: number; deepResearch: number }[] }>("/api/packages", fetcher)
  const walletInfo = useSWR<{ creditsPerRecord?: number }>("/api/wallet", fetcher)
  const cpr = Math.max(1, walletInfo.data?.creditsPerRecord ?? 1)
  const trialOn = previewModeVisible(catalog.data?.trial?.available === true)
  // First messages are offered only while they can really be written (admin switch + key).
  const aiOn = catalog.data?.aiAvailable === true

  const [step, setStep] = useState(() => builderStartStep(initial))
  const [intent, setIntent] = useState<Intent>(initial.intent)
  const [profileId, setProfileId] = useState<string | null>(initial.profileId)
  const [offer, setOffer] = useState("")
  const [quickName, setQuickName] = useState("")
  const [quickOffer, setQuickOffer] = useState(initial.offer)
  const [campaignName, setCampaignName] = useState(initial.campaignName)
  // Every targeted type, main one first.
  const [categoryKeys, setCategoryKeys] = useState<string[]>(() => (initial.categoryKeys.length ? initial.categoryKeys : initial.categoryKey ? [initial.categoryKey] : []))
  const categoryKey = categoryKeys[0] ?? null
  const [keywords, setKeywords] = useState(initial.keywords)
  // Search keywords, in search order (seeded from the link, else the type's suggestions).
  const [terms, setTerms] = useState<string[]>(() => initial.searchTerms ?? defaultSearchTermsFor(initial.categoryKeys.length ? initial.categoryKeys : [initial.categoryKey], initial.keywords))
  const [termsOpen, setTermsOpen] = useState(false)
  const [gov, setGov] = useState<string | null>(initial.governorateKey)
  const [city, setCity] = useState<string | null>(initial.cityKey)
  const [district, setDistrict] = useState<string | null>(initial.districtKey)
  const [count, setCount] = useState(initial.count)
  const [requirePhone, setRequirePhone] = useState(initial.requirePhone || initial.intent === "BUSINESS")
  const [requireWebsite, setRequireWebsite] = useState(initial.requireWebsite)
  const [mode, setMode] = useState<Mode>(initial.mode ?? (initial.intent === "INDIVIDUAL" ? "BASIC" : "AI_PROSPECTING"))
  const [research, setResearch] = useState(initial.research)
  const [filters, setFilters] = useState<LeadFiltersValue>({})
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [estimateError, setEstimateError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const idemKey = useRef<string | null>(null)
  const formTop = useRef<HTMLDivElement>(null)

  const profile = list.find((p) => p.id === profileId) ?? null
  const isBusiness = intent === "BUSINESS"
  const wallet = me.data?.wallet
  const trialRemaining = wallet?.trialRemaining ?? 0

  // Default profile, then seed targeting from it (never overriding the link's prefill).
  useEffect(() => {
    if (!profileId && list.length) setProfileId((list.find((p) => p.isDefault) ?? list[0]).id)
  }, [list, profileId])
  const targetRef = useRef({ categoryKey, keywords })
  targetRef.current = { categoryKey, keywords }
  useEffect(() => {
    if (!profile) return
    // An offer typed in the public funnel wins over the saved profile default.
    setOffer(initial.offer || profile.mainOffer)
    const seed = profile.targetCategories[0]
    if (seed && !targetRef.current.categoryKey && !targetRef.current.keywords.trim()) {
      setCategoryKeys([seed])
      setTerms(defaultSearchTermsFor([seed]))
    }
    setGov((g) => g ?? profile.targetGovernorates[0] ?? null)
  }, [profile, initial.offer])

  // A preview chosen while the trial is off falls back to "without messages".
  useEffect(() => {
    if (catalog.data && !trialOn && mode === "PREVIEW") setMode("BASIC")
  }, [catalog.data, trialOn, mode])

  // "With messages" stays the default only when it can run and there is balance for it; a customer's own choice wins.
  const modePicked = useRef(false)
  const aiBalance = wallet ? wallet.aiAvailable ?? 0 : null
  useEffect(() => {
    if (mode !== "AI_PROSPECTING") return
    if (catalog.error || (catalog.data && !aiOn)) setMode("BASIC")
    else if (aiOn && aiBalance === 0 && !modePicked.current && !initial.mode) setMode("BASIC")
  }, [catalog.data, catalog.error, aiOn, aiBalance, mode, initial.mode])
  function pickMode(m: Mode) {
    modePicked.current = true
    setMode(m)
  }

  /**
   * Types changed: the keywords restart from the mix of every chosen type's
   * strongest suggestions — keywords the customer typed themselves are kept.
   */
  function pickTypes(v: { categoryKeys: string[]; customText: string }) {
    const known = new Set([...hybridKeywords(categoryKeys), keywords.trim()].map(normalizeName))
    const own = terms.filter((t) => !known.has(normalizeName(t)))
    const next = [...defaultSearchTermsFor(v.categoryKeys, v.customText), ...own]
    const seen = new Set<string>()
    setCategoryKeys(v.categoryKeys.slice(0, MAX_TYPES))
    setKeywords(v.customText)
    setTerms(next.filter((t) => !seen.has(normalizeName(t)) && !!seen.add(normalizeName(t))).slice(0, MAX_TERMS))
  }

  const governorate = GOVERNORATES.find((g) => g.key === gov)
  const cityNode = governorate?.cities.find((c) => c.key === city)
  const suggestedTypes = useMemo(() => profile?.targetCategories ?? [], [profile])
  const termSuggestions = useMemo(() => hybridKeywords(categoryKeys), [categoryKeys])
  const termDefaults = useMemo(() => defaultSearchTermsFor(categoryKeys, keywords), [categoryKeys, keywords])

  const effectiveMode: Mode = !isBusiness && mode === "AI_PROSPECTING" ? "BASIC" : mode
  const aiMode = effectiveMode === "AI_PROSPECTING"
  const body = useMemo(
    () => ({
      intent,
      mode: effectiveMode === "PREVIEW" ? "PREVIEW" : "PAID",
      categoryKey,
      categoryKeys: categoryKeys.length > 1 ? categoryKeys : null,
      keywords: keywords.trim() || null,
      searchTerms: terms.length ? terms : null,
      governorateKey: gov,
      cityKey: city,
      districtKey: district,
      requestedCount: effectiveMode === "PREVIEW" ? Math.min(count, Math.max(1, trialRemaining)) : count,
      requirePhone,
      requireWebsite,
      filters: cleanFilters(filters),
      campaign: {
        productMode: aiMode ? "AI_PROSPECTING" : "BASIC",
        businessProfileId: aiMode ? profileId : null,
        campaignName: campaignName.trim() || null,
        offerOverride: aiMode && profile && offer.trim() && offer.trim() !== profile.mainOffer ? offer.trim() : null,
        deepResearchCount: aiMode ? research : 0,
      },
    }),
    [intent, effectiveMode, aiMode, categoryKey, categoryKeys, keywords, terms, gov, city, district, count, trialRemaining, requirePhone, requireWebsite, filters, profileId, campaignName, profile, offer, research],
  )
  const hasType = !!categoryKey || keywords.trim().length >= 2
  const targetReady = hasType && !!gov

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

  const readiness = { intent, mode: effectiveMode, hasType, hasGovernorate: !!gov, hasProfile: !!profile, offer, quickName, quickOffer }
  const stepReady = stepReadiness(readiness)
  const firstMissing = stepReady.findIndex((r) => !r)
  const canVisit = (i: number) => firstMissing === -1 || i <= firstMissing
  const last = BUILDER_STEPS.length - 1

  /** Create a minimal profile inline (AI messages only, right before launch) so nobody gets bounced out of the flow. */
  async function ensureProfile() {
    if (!shouldCreateQuickProfile(readiness)) return true
    try {
      const res = await api<{ profile: BusinessProfile }>("/api/profiles", { body: { businessName: quickName.trim(), mainOffer: quickOffer.trim(), services: [], targetCategories: [], targetGovernorates: [], targetCities: [] } })
      await profiles.mutate()
      setProfileId(res.profile.id)
      setOffer(res.profile.mainOffer)
      toast.success("حفظنا بيانات شغلك. تقدر تكمّلها بعدين من «ملف شركتي».")
      return res.profile.id
    } catch (e) {
      toast.error(errorMessage(e))
      return false
    }
  }

  function goTo(i: number) {
    setStep(i)
    formTop.current?.scrollIntoView({ block: "start", behavior: "smooth" })
  }

  /** The button never sits there greyed out: it says what is missing and takes the customer to it. */
  function showMissing() {
    const [id, message] =
      step === 0
        ? hasType
          ? ["gov", "اختار المحافظة عشان نكمّل"]
          : ["biz-type", "اختار نوع النشاط عشان نكمّل"]
        : profile
          ? ["offer", "اكتب بتبيع إيه عشان نكمّل"]
          : quickOffer.trim().length < 3
            ? ["qoffer", "اكتب بتبيع إيه عشان نكمّل"]
            : ["qname", "اكتب اسم شغلك عشان نكمّل"]
    toast.error(message)
    const el = document.getElementById(id)
    el?.scrollIntoView({ block: "center" })
    el?.focus({ preventScroll: true })
  }

  function next() {
    if (!stepReady[step]) return showMissing()
    goTo(Math.min(last, step + 1))
  }

  async function create() {
    if (!idemKey.current) idemKey.current = newIdempotencyKey()
    setBusy(true)
    const created = await ensureProfile()
    if (created === false) return setBusy(false)
    const payload = typeof created === "string" ? { ...body, campaign: { ...body.campaign, businessProfileId: created } } : body
    try {
      const res = await api<{ job: { id: string } }>("/api/search/jobs", { body: payload, idempotencyKey: idemKey.current })
      toast.success("حملتك بدأت. بنجمع عملاءك دلوقتي.")
      router.push(`/dashboard/results/${res.job.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }

  // Decision point only: research quota is 0 while configuring an AI campaign.
  const researchPkg = aiMode && (wallet?.researchAvailable ?? 0) === 0 ? catalog.data?.packages.filter((p) => p.deepResearch > 0).sort((a, b) => a.priceMinor - b.priceMinor)[0] ?? null : null
  const aiBlocked = aiMode && !!estimate?.ai && !estimate.ai.available
  // Exact shortfall for the in-context purchase (from the live estimate, never a guess).
  const gap = estimate
    ? shortfall(
        { leads: estimate.maxCredits, ai: aiMode ? estimate.ai?.aiNeeded ?? 0 : 0, research: aiMode ? estimate.ai?.researchNeeded ?? 0 : 0 },
        { leads: estimate.availableCredits, ai: estimate.ai?.aiAvailable ?? 0, research: estimate.ai?.researchAvailable ?? 0 },
      )
    : null
  const cannotAfford = !!estimate && (!estimate.canAfford || (aiMode && !!estimate.ai && !estimate.ai.canAfford))
  const researchMax = Math.min(count, wallet?.researchAvailable ?? 0, estimate?.ai?.maxDeepResearchPerCampaign ?? 30)
  const whereLabel = [cityNode?.districts?.find((d) => d.key === district)?.ar, cityNode && cityNode.ar !== governorate?.ar ? cityNode.ar : null, governorate?.ar].filter(Boolean).join("، ")
  const typeNames = categoryKeys.map((k) => CATEGORIES.find((c) => c.key === k)?.ar).filter(Boolean)
  const whoLabel = [...typeNames, keywords.trim()].filter(Boolean).join(" + ") || null
  // One kind of campaign only → nothing to choose, so nothing to show.
  const hasModes = trialOn || (isBusiness && aiOn)
  const modeLabel = aiMode ? "بالرسايل" : effectiveMode === "PREVIEW" ? "معاينة ببلاش" : "من غير رسايل"
  const returnTo = {
    label: whoLabel && whereLabel ? `${whoLabel} في ${whereLabel}` : "حملتك",
    path: resumeUrl({
      intent,
      mode: effectiveMode,
      profileId,
      offer: aiMode ? offer.trim() || quickOffer.trim() || null : null,
      categoryKey,
      categoryKeys,
      keywords,
      searchTerms: terms,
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

  // Drop the demo note: the demo callout above already says it.
  const notes = (estimate?.notes ?? [])
    .filter((n) => !(estimate?.isDemo && n.startsWith("وضع تجريبي")))
    .map((n) => n.replace(/ — /g, "، "))
  const costClients = estimate ? creditsToClients(estimate.maxCredits, cpr) : null
  const balanceClients = estimate ? creditsToClients(estimate.availableCredits, cpr) : null
  const costText = !targetReady
    ? "اختار مين وفين"
    : estimating && !estimate
      ? "بنحسب…"
      : estimate
        ? effectiveMode === "PREVIEW"
          ? `${formatNumber(body.requestedCount)} عميل ببلاش`
          : `${formatNumber(costClients ?? 0)} عميل من رصيدك`
        : "—"
  const launchDisabled = busy || estimating || !estimate || !estimate.providerAvailable || cannotAfford || aiBlocked || !targetReady || !!estimate.unsupportedFilters?.length || firstMissing !== -1
  const primary =
    step < last ? (
      <Button type="button" size="xl" disabled={busy} onClick={next}>
        التالي <ArrowLeft aria-hidden />
      </Button>
    ) : (
      <Button type="button" size="xl" disabled={launchDisabled} loading={busy} onClick={() => void create()}>
        {busy ? null : <Rocket aria-hidden />} ابدأ الحملة
      </Button>
    )

  const title = initial.fromOrder ? "كمّل حملتك" : initial.fromFunnel ? "حملتك جاهزة" : initial.welcome ? "يلا نجهّز أول حملة" : "حملة جديدة"
  const lead = initial.fromOrder ? (
    "رجّعنالك كل اختياراتك من قبل الدفع. راجع التكلفة وابدأ."
  ) : initial.fromFunnel ? (
    "حفظنا إجاباتك. فاضل تختار عدد العملاء، وهتشوف التكلفة قبل أي خصم."
  ) : initial.fromPrompt ? (
    <>جهّزنا اختياراتك من «{initial.fromPrompt}». راجعها وكمّل.</>
  ) : (
    "3 خطوات قصيرة، وهتشوف التكلفة قبل أي خصم."
  )

  return (
    <Page className="pb-28 md:pb-16">
      <PageHeader back={{ href: "/dashboard/jobs", label: "الحملات" }} title={title} description={lead} />

      <div ref={formTop} className="scroll-mt-20">
        <div className="hidden md:block">
          <Steps steps={BUILDER_STEPS.map((s) => s.title)} current={step} />
        </div>
        {/* Phones: one line + a 3-part bar (the full stepper wraps at 375px). */}
        <div className="md:hidden" aria-label="خطوات الحملة">
          <p className="text-sm text-muted-foreground">
            <span className="num font-semibold text-foreground">
              خطوة {formatNumber(step + 1)} من {formatNumber(BUILDER_STEPS.length)}
            </span>{" "}
            · {BUILDER_STEPS[step].title}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden>
            {BUILDER_STEPS.map((s, i) => (
              <span key={s.key} className={cn("h-1.5 rounded-full", i < step ? "bg-success" : i === step ? "bg-primary" : "bg-border-strong")} />
            ))}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Step form */}
        <section aria-label={BUILDER_STEPS[step].title} className={cn(cardBase, "min-w-0 p-5 sm:p-7")}>
          {step === 0 ? (
            <>
              <StepHeading title={isBusiness ? "مين عملاءك، وفين؟" : "أنهي جهات تناسب مهارتك، وفين؟"} text="اختار نوع النشاط والمنطقة، وهنحسبلك التكلفة على طول." />
              <div className="space-y-6">
                <SegmentedTabs<Intent>
                  label="بتدوّر على إيه"
                  value={intent}
                  onChange={setIntent}
                  options={[
                    { value: "BUSINESS", label: "عملاء لشغلي" },
                    { value: "INDIVIDUAL", label: "فرص لمهارتي" },
                  ]}
                />
                <Field
                  label="نوع النشاط"
                  htmlFor="biz-type"
                  hint={`أكتر من ${formatNumber(Math.floor(TYPE_COUNT / 10) * 10)} نوع في ${formatNumber(GROUP_COUNT)} مجال. اختار لحد ${formatNumber(MAX_TYPES)}، أو اكتب النوع بكلامك.${suggestedTypes.length ? " أنواع ملف شغلك في أول القايمة." : ""}`}
                >
                  <BusinessTypesPicker id="biz-type" categoryKeys={categoryKeys} customText={keywords} onChange={pickTypes} suggested={suggestedTypes} max={MAX_TYPES} />
                </Field>

                <fieldset>
                  <legend className={FIELD_LABEL}>المنطقة</legend>
                  <div className="grid gap-4 md:grid-cols-3">
                    <PlaceSelect
                      id="gov"
                      label="المحافظة"
                      value={gov}
                      placeholder="اختار المحافظة"
                      search="دوّر في المحافظات…"
                      options={GOVERNORATES}
                      onChange={(v) => {
                        setGov(v)
                        setCity(null)
                        setDistrict(null)
                      }}
                    />
                    <PlaceSelect
                      id="city"
                      label="المدينة"
                      value={city}
                      placeholder="كل المحافظة"
                      anyLabel="كل المحافظة"
                      search="دوّر في المدن…"
                      disabled={!governorate}
                      options={governorate?.cities ?? []}
                      onChange={(v) => {
                        setCity(v)
                        setDistrict(null)
                      }}
                    />
                    <PlaceSelect id="district" label="الحي" value={district} placeholder="كل المدينة" anyLabel="كل المدينة" search="دوّر في الأحياء…" disabled={!cityNode?.districts?.length} options={cityNode?.districts ?? []} onChange={setDistrict} />
                  </div>
                  <p className={FIELD_HELP}>المحافظة لازم. المدينة والحي لو عايز قايمة أقرب ليك. بنغطي مصر بس دلوقتي.</p>
                </fieldset>

                {/* Search words: advanced, folded by default */}
                <div className="rounded-2xl border border-border bg-canvas">
                  <button
                    type="button"
                    aria-expanded={termsOpen}
                    aria-controls="kw-panel"
                    onClick={() => setTermsOpen((o) => !o)}
                    className={cn("flex min-h-12 w-full items-center gap-3 rounded-xl px-4 py-2 text-start", focusRing)}
                  >
                    <Search className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">كلمات البحث</span>
                      <span className="block truncate text-meta text-muted-foreground">
                        {terms.length ? `بندوّر بـ ${formatNumber(terms.length)} ${terms.length >= 3 && terms.length <= 10 ? "كلمات" : "كلمة"}: ${terms.slice(0, 3).join("، ")}${terms.length > 3 ? "…" : ""}` : "هنقترحها لما تختار النوع"}
                      </span>
                    </span>
                    <span className="text-meta font-semibold text-primary">{termsOpen ? "اقفل" : "عدّل"}</span>
                    <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--dur-2)]", termsOpen && "rotate-180")} aria-hidden />
                  </button>
                  {termsOpen ? (
                    <div id="kw-panel" className="border-t border-border p-4">
                      <p id="kw-hint" className="mb-3 text-meta text-muted-foreground">
                        بندوّر بالكلمات دي بالترتيب. شيل اللي مش مناسب، وضيف اللي الناس بتقوله.
                      </p>
                      <KeywordInput
                        id="kw"
                        value={terms}
                        onChange={setTerms}
                        suggestions={termSuggestions}
                        defaults={categoryKey ? termDefaults : undefined}
                        ordered
                        max={MAX_TERMS}
                        describedBy="kw-hint"
                        placeholder="اكتب كلمة واضغط Enter، مثلًا: مطعم مشويات"
                      />
                    </div>
                  ) : null}
                </div>

                {!isBusiness ? <Callout tone="info">وجود جهة في القايمة مش معناه إن عندها وظيفة فاضية. دي جهات مناسبة لشغلك تتواصل معاها باحترافية.</Callout> : null}
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <StepHeading title="عايز كام عميل، وإزاي؟" text="مش بيتخصم من رصيدك غير العملاء اللي يوصلوك فعلًا، والباقي بيرجع لرصيدك." />
              <div className="space-y-6">
                <Field label="عدد العملاء" htmlFor="count">
                  <CountInput id="count" label="عدد العملاء" unit="عميل" value={count} onChange={setCount} presets={COUNTS} />
                </Field>
                <ContactRequirements
                  requirePhone={requirePhone}
                  onRequirePhone={setRequirePhone}
                  requireWebsite={requireWebsite}
                  preferWebsite={!!filters.preferWebsite}
                  onWebsite={(w) => {
                    setRequireWebsite(w.requireWebsite)
                    setFilters((f) => ({ ...f, preferWebsite: w.preferWebsite || undefined }))
                  }}
                />
                <LeadFilters value={filters} onChange={setFilters} support={estimate?.filterSupport ?? {}} enrichment={estimate?.enrichment ?? null} open={filtersOpen} onToggle={() => setFiltersOpen((o) => !o)} />
                {estimate?.unsupportedFilters?.length ? <Callout tone="warning">{leadFiltersCopy().unsupportedWarning}</Callout> : null}

                {hasModes ? <div className="border-t border-border pt-6">
                  <p className={FIELD_LABEL}>نوع الحملة</p>
                  <div className={cn("grid gap-3", trialOn ? "xl:grid-cols-3" : "md:grid-cols-2")}>
                    {isBusiness && aiOn ? (
                      <ChoiceCard selected={aiMode} onClick={() => pickMode("AI_PROSPECTING")} icon={<MessageSquareText />} title="بالرسايل" badge="بننصح بيها" text="ومع كل عميل سبب اختياره ورسالة أولى تعدّلها وتبعتها." />
                    ) : null}
                    <ChoiceCard selected={effectiveMode === "BASIC"} onClick={() => pickMode("BASIC")} icon={<Database />} title="من غير رسايل" text="اسم العميل وبيانات التواصل المتاحة، من غير رسايل." />
                    {trialOn ? (
                      <ChoiceCard
                        selected={effectiveMode === "PREVIEW"}
                        onClick={() => pickMode("PREVIEW")}
                        disabled={trialRemaining <= 0}
                        icon={<Eye />}
                        title="معاينة ببلاش"
                        text={trialRemaining > 0 ? `أول ${formatNumber(trialRemaining)} عميل، وبيانات التواصل باينة جزئيًا.` : "استخدمت المعاينة الببلاش."}
                      />
                    ) : null}
                  </div>

                  {initial.fromFunnel && effectiveMode === "PREVIEW" ? (
                    <div className="mt-4">
                      <Callout tone="success">اخترنالك المعاينة الببلاش عشان تشوف عملاء حقيقيين لنفس خطتك قبل ما تدفع. لما تعجبك، زوّد رصيدك وكمّل نفس الحملة.</Callout>
                    </div>
                  ) : null}
                </div> : null}

                {/* Only AI messages need to know what you sell — asked here, never before the target. */}
                {needsOffer(intent, effectiveMode) ? (
                  <div className="space-y-5 rounded-2xl border border-border bg-canvas p-4 sm:p-5">
                    <div>
                      <p className="text-sm font-semibold text-foreground">الرسالة الأولى هتتكتب على أساس إيه؟</p>
                      <p className="text-meta text-muted-foreground">بنحتاجها للرسايل بس. تقدر تعدّلها بعدين من «ملف شركتي».</p>
                    </div>
                    {profiles.isLoading ? (
                      <Loader2 className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" role="img" aria-label="جاري التحميل" />
                    ) : list.length ? (
                      <>
                        {list.length > 1 ? (
                          <Field label="بتبيع باسم أنهي شغل؟">
                            <div className="flex flex-wrap gap-2">
                              {list.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  aria-pressed={p.id === profileId}
                                  onClick={() => setProfileId(p.id)}
                                  className={cn(
                                    "inline-flex h-11 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
                                    p.id === profileId ? "border-primary bg-accent text-accent-foreground" : "border-border-strong bg-card text-foreground hover:bg-canvas",
                                    focusRing,
                                  )}
                                >
                                  <Briefcase className="size-4" aria-hidden /> {p.businessName}
                                </button>
                              ))}
                            </div>
                          </Field>
                        ) : null}
                        <Field label={`بتبيع إيه في الحملة دي${list.length === 1 && profile ? ` (${profile.businessName})` : ""}؟`} htmlFor="offer" hint="تغييرها هنا بيأثر على الحملة دي بس.">
                          <Textarea id="offer" rows={2} maxLength={300} fieldSize="lg" value={offer} onChange={(e) => setOffer(e.target.value)} />
                        </Field>
                      </>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        <Field label="بتبيع إيه بالظبط؟" htmlFor="qoffer" hint="مثلًا: تركيب كاميرات مراقبة للمحلات">
                          <Input id="qoffer" fieldSize="lg" maxLength={300} value={quickOffer} onChange={(e) => setQuickOffer(e.target.value)} />
                        </Field>
                        <Field label="اسم شغلك" htmlFor="qname" hint="بيظهر في توقيع الرسالة.">
                          <Input id="qname" fieldSize="lg" maxLength={120} placeholder="مثلًا: عين أمان" value={quickName} onChange={(e) => setQuickName(e.target.value)} />
                        </Field>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <label htmlFor="research" className="text-sm font-semibold text-foreground">
                          قراية موقع العميل <span className={FIELD_OPTIONAL}>(اختياري)</span>
                        </label>
                        <p className="text-meta text-muted-foreground">بنقرا موقع العميل نفسه عشان الرسالة تبقى أدق. متاح عندك {formatNumber(wallet?.researchAvailable ?? 0)}.</p>
                        {(wallet?.researchAvailable ?? 0) === 0 ? (
                          <p className="mt-1 text-meta text-muted-foreground">
                            {DASHBOARD.researchHint(researchPkg?.name ?? null)}{" "}
                            {researchPkg ? (
                              <Link href={`/dashboard/credits?${new URLSearchParams({ package: researchPkg.key, returnTo: returnTo.path, campaign: returnTo.label })}#buy`} className={cn("font-semibold text-primary underline underline-offset-4", focusRing)}>
                                شوف الباقة
                              </Link>
                            ) : null}
                          </p>
                        ) : null}
                      </div>
                      <Input id="research" dir="ltr" inputMode="numeric" className="num w-full text-center font-semibold sm:w-24" value={String(research)} disabled={researchMax === 0} onChange={(e) => setResearch(Math.max(0, Math.min(researchMax, Number(e.target.value.replace(/\D/g, "")) || 0)))} />
                    </div>
                  </div>
                ) : null}

                {cannotAfford ? <Callout tone="warning">رصيدك مش مكفّي العدد ده. كمّل للخطوة الأخيرة وهتلاقي الرصيد اللي يكمّل الناقص، وحملتك هتفضل محفوظة.</Callout> : null}
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <StepHeading title="كله جاهز. راجع وابدأ" text="تقدر ترجع لأي خطوة وتعدّل قبل ما تبدأ." />
              <div className="max-w-xl space-y-5">
                <Field label="اسم الحملة" htmlFor="cname" optional hint="عشان تلاقيها بسهولة بعدين.">
                  <Input id="cname" fieldSize="lg" maxLength={120} placeholder={whoLabel && whereLabel ? `${whoLabel} · ${whereLabel}` : "مثلًا: كاميرات · محلات الجيزة"} value={campaignName} onChange={(e) => setCampaignName(e.target.value)} />
                </Field>
                {/* Mobile summary (the receipt sits beside the form on desktop). */}
                <dl className="divide-y divide-border rounded-2xl border border-border lg:hidden">
                  {[
                    { k: "مين", v: whoLabel, s: 0 },
                    { k: "فين", v: whereLabel, s: 0 },
                    hasModes ? { k: "العدد والنوع", v: `${formatNumber(body.requestedCount)} عميل · ${modeLabel}`, s: 1 } : { k: "العدد", v: `${formatNumber(body.requestedCount)} عميل`, s: 1 },
                  ].map((r) => (
                    <div key={r.k} className="flex items-center gap-3 px-4 py-3">
                      <dt className="w-20 shrink-0 text-meta text-muted-foreground">{r.k}</dt>
                      <dd className="min-w-0 flex-1 text-sm font-semibold text-foreground">{r.v || "—"}</dd>
                      <dd className="shrink-0">
                        <button type="button" onClick={() => goTo(r.s)} className={cn("inline-flex size-11 items-center justify-center rounded-lg text-primary hover:bg-accent", focusRing)} aria-label={`عدّل ${r.k}`}>
                          <Pencil className="size-4" aria-hidden />
                        </button>
                      </dd>
                    </div>
                  ))}
                </dl>
                {estimate?.isDemo ? <Callout tone="demo">وضع تجريبي: العملاء والرسايل هنا بيانات للتجربة بس.</Callout> : null}
                {aiBlocked ? <Callout tone="warning">{estimate?.ai?.reason} تقدر تكمّل «من غير رسايل».</Callout> : null}
                {estimate && !estimate.providerAvailable ? <Callout tone="danger">{estimate.providerMessage ?? "مش قادرين نجمع عملاء دلوقتي. جرّب كمان شوية، ومفيش أي خصم من رصيدك."}</Callout> : null}
                {cannotAfford && gap ? <ShortfallPanel gap={gap} returnTo={returnTo} onReduce={() => goTo(1)} /> : null}
                {notes.length ? (
                  <ul className="space-y-2 text-meta text-muted-foreground">
                    {notes.map((n) => (
                      <li key={n} className="flex gap-2">
                        <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden /> {n}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </>
          ) : null}

          {/* Navigation (the primary action lives in the sticky bar on phones) */}
          <div className={cn("mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-5", step === 0 && "max-md:hidden")}>
            {step > 0 ? (
              <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => goTo(step - 1)}>
                <ArrowRight aria-hidden /> رجوع
              </Button>
            ) : null}
            <span className="flex-1" />
            <div className="hidden md:block">
              {step < last ? (
                <Button type="button" size="lg" className="min-w-[9rem]" disabled={busy} onClick={next}>
                  التالي <ArrowLeft aria-hidden />
                </Button>
              ) : (
                <Button type="button" size="lg" className="min-w-[11rem]" disabled={launchDisabled} loading={busy} onClick={() => void create()}>
                  {busy ? null : <Rocket aria-hidden />} ابدأ الحملة
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Desktop: the campaign as a receipt + live cost */}
        <aside className="hidden space-y-4 lg:sticky lg:top-20 lg:block">
          <Receipt title="ملخص حملتك">
            {[
              { k: "مين", v: whoLabel, s: 0 },
              { k: "فين", v: whereLabel || null, s: 0 },
              { k: "العدد", v: `${formatNumber(body.requestedCount)} عميل`, s: 1 },
              ...(hasModes ? [{ k: "النوع", v: modeLabel, s: 1 }] : []),
            ].map((r) => (
              <div key={r.k} className="flex items-baseline gap-1 text-sm">
                <dt className="shrink-0 text-muted-foreground">{r.k}</dt>
                <span aria-hidden className="leader" />
                <dd className="min-w-0 max-w-[11rem] truncate font-semibold text-foreground" title={r.v ?? undefined}>
                  {canVisit(r.s) && r.s !== step ? (
                    <button type="button" onClick={() => goTo(r.s)} className={cn("truncate rounded-sm hover:text-primary hover:underline", focusRing)}>
                      {r.v || "—"}
                    </button>
                  ) : (
                    r.v || "—"
                  )}
                </dd>
              </div>
            ))}
            {!targetReady ? (
              <div className="mt-4 border-t border-dashed border-border-strong pt-4 text-meta text-muted-foreground">
                <dt className="sr-only">التكلفة</dt>
                <dd>اختار «مين» و«فين» وهنحسب التكلفة على طول.</dd>
              </div>
            ) : estimating && !estimate ? (
              <div className="mt-4 border-t border-dashed border-border-strong pt-4 text-meta text-muted-foreground">
                <dt className="sr-only">التكلفة</dt>
                <dd className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> بنحسب…
                </dd>
              </div>
            ) : estimateError ? (
              <div className="mt-4 border-t border-dashed border-border-strong pt-4 text-meta text-destructive-ink">
                <dt className="sr-only">التكلفة</dt>
                <dd role="alert">{estimateError}</dd>
              </div>
            ) : estimate ? (
              <>
                <ReceiptTotal
                  label={effectiveMode === "PREVIEW" ? "ببلاش" : "بحد أقصى"}
                  value={
                    <>
                      {formatNumber(effectiveMode === "PREVIEW" ? body.requestedCount : costClients ?? 0)} <span className="text-base font-semibold text-muted-foreground">عميل</span>
                    </>
                  }
                  note="مش بيتخصم من رصيدك غير اللي وصلك، والباقي بيرجع لرصيدك."
                />
                <ReceiptRow className="mt-3" label="رصيدك" value={<span className={estimate.canAfford ? "text-success-ink" : "text-destructive-ink"}>{formatNumber(balanceClients ?? 0)} عميل</span>} />
                  {aiMode && estimate.ai ? (
                    <ReceiptRow
                      className="mt-2"
                      label="رسايل أولى"
                      value={
                        <span className={estimate.isDemo || estimate.ai.aiAvailable >= estimate.ai.aiNeeded ? "text-foreground" : "text-destructive-ink"}>
                          {formatNumber(estimate.ai.aiNeeded)} من {formatNumber(estimate.ai.aiAvailable)}
                        </span>
                      }
                    />
                  ) : null}
              </>
            ) : null}
          </Receipt>

          <p className="flex gap-2 rounded-2xl border border-border bg-card p-4 text-meta text-muted-foreground">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {TIPS[BUILDER_STEPS[step].key]}
          </p>
        </aside>
      </div>

      <ActionBar label="التكلفة" value={costText}>
        {primary}
      </ActionBar>
    </Page>
  )
}
