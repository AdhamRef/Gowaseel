"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import useSWR from "swr"
import { useSession } from "next-auth/react"
import { ArrowLeft, ArrowUp, Briefcase, Building2, Check, ChevronLeft, Coins, FileSpreadsheet, MapPin, Rocket, Search, Sparkles, Star, Table2, TrendingUp, UserSearch, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ActivityFeed, EmptyState, ErrorState, HueDot, KpiCard, Panel, PanelLink, ProgressBar, SkeletonBlock, StatusPill, cardBase, focusRing, type ActivityItem } from "@/components/kit"
import { BarChart } from "@/components/kit/chart"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber, JOB_STATUS } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { CREATE_ITEMS, NEW_CAMPAIGN_HREF } from "@/components/app/nav"
import { describeFilters, jobHref, type JobFilters } from "@/components/dashboard-app/shared"
import { NextStepCard } from "@/components/dashboard-app/next-step"
import { DASHBOARD, EMPTY } from "@/content/copy"
import type { DashboardState } from "@/server/dashboard/state"
import type { RepeatSuggestion } from "@/server/dashboard/repeat"

interface Summary {
  wallet: { availableCredits: number; reservedCredits: number; trialRemaining: number; aiAvailable?: number; researchAvailable?: number }
  kpis: {
    delivered: { total: number; thisMonth: number; trend: { value: number; direction: "up" | "down" | "flat" } }
    lists: number
    exports: number
    activeJobs: number
    savedLeads?: number
    interested?: number
    contacted?: number
    profiles?: number
    insights?: number
  }
  series: { month: string; value: number }[]
  recentJobs: {
    id: string
    intent: string
    mode: string
    filters: JobFilters
    status: string
    requestedCount: number
    fulfilledCount: number
    actualCharged: number
    isDemo: boolean
    createdAt: string
    productMode?: string | null
    campaignName?: string | null
    aiStatus?: string | null
    aiDelivered?: number | null
  }[]
  activity: { id: string; type: string; title: string; body: string; link: string | null; createdAt: string }[]
  /** Phase 5: the single next step (server/dashboard/state.ts) and repeat ideas from real campaigns. */
  state: DashboardState
  repeat: RepeatSuggestion[]
  creditsPerRecord: number
}

const CHECKLIST_KEY = "gw:getting-started-dismissed"
const EXAMPLES = ["مطاعم في القاهرة الجديدة", "عيادات أسنان في الجيزة", "شركات عقارات في القاهرة", "مصانع في العاشر من رمضان"]

const monthFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { month: "short", timeZone: "UTC" })
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)))
}

function greeting(h: number) {
  return h < 12 ? "صباح الخير" : "مساء الخير"
}

function activityTag(type: string): ActivityItem["tag"] {
  if (type.startsWith("SEARCH_COMPLETED") || type === "PAYMENT_APPROVED" || type === "AI_COMPLETED") return { label: type === "PAYMENT_APPROVED" ? "اتفعّل" : "جاهز", hue: "emerald" }
  if (type.includes("FAILED") || type.includes("REJECTED")) return { label: "محتاج انتباهك", hue: "magenta" }
  if (type.includes("NEEDS_INFO") || type.includes("PARTIAL")) return { label: "تنبيه", hue: "amber" }
  return { label: "تحديث", hue: "navy" }
}

const AI_STATUS: Record<string, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" | "brand" }> = {
  PENDING: { label: "التحليل مستني", tone: "neutral" },
  RUNNING: { label: "بيحلل", tone: "brand" },
  COMPLETED: { label: "التحليل جاهز", tone: "success" },
  PARTIAL: { label: "تحليل جزئي", tone: "warning" },
  FAILED: { label: "التحليل متجهزش", tone: "danger" },
}

export default function DashboardHome() {
  const router = useRouter()
  const { data: session } = useSession()
  const { data, error, isLoading, mutate } = useSWR<Summary>("/api/dashboard/summary", fetcher, { refreshInterval: 30_000 })
  const firstName = session?.user?.name?.split(" ")[0]
  const [prompt, setPrompt] = useState("")
  // Client-only so server and browser time zones can't disagree during hydration.
  const [hello, setHello] = useState<string>()
  useEffect(() => setHello(greeting(new Date().getHours())), [])

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = prompt.trim()
    router.push(text ? `${NEW_CAMPAIGN_HREF}?q=${encodeURIComponent(text)}` : NEW_CAMPAIGN_HREF)
  }

  if (error)
    return (
      <div className="px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState message="معرفناش نحمّل الصفحة الرئيسية." onRetry={() => mutate()} />
      </div>
    )

  const isNew = !!data && data.recentJobs.length === 0

  const promptForm = (
    <form onSubmit={submit} className="max-w-3xl">
      <div className="border-gradient flex items-center gap-2 rounded-2xl bg-card p-2 shadow-[0_14px_40px_-16px_rgba(79,125,243,0.45),0_2px_6px_rgba(0,0,0,0.4)] transition-shadow focus-within:shadow-[0_16px_44px_-14px_rgba(79,125,243,0.6),0_2px_6px_rgba(0,0,0,0.45)]">
        <Sparkles className="mr-2.5 h-5 w-5 shrink-0 text-mint-ink" aria-hidden />
        <label htmlFor="home-prompt" className="sr-only">
          اكتب نوع الشركات والمنطقة
        </label>
        <input
          id="home-prompt"
          value={prompt}
          maxLength={120}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="مثلًا: مطاعم في المعادي، أو عيادات أسنان في الجيزة"
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="lg" className="h-12 shrink-0 rounded-xl px-5 text-[0.9375rem]" aria-label={DASHBOARD.states.creditsReady.cta}>
          <ArrowUp aria-hidden /> <span className="hidden sm:inline">{DASHBOARD.states.creditsReady.cta}</span>
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((t) => (
          <button key={t} type="button" onClick={() => setPrompt(t)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 text-xs font-medium text-foreground/80 transition-colors hover:border-[#3A4E80] hover:bg-card", focusRing)}>
            <Search className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> {t}
          </button>
        ))}
      </div>
    </form>
  )

  return (
    <div className="mx-auto w-full max-w-[120rem] space-y-7 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8 2xl:px-12">
      {/* Hero: greeting + the ONE next step for this account's real state */}
      <section className="bg-hero-mesh relative isolate overflow-hidden rounded-3xl border border-border px-5 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)] sm:px-9 sm:py-11">
        <div aria-hidden className="bg-grid-lines mask-radial-top pointer-events-none absolute inset-0 -z-10 opacity-70" />
        <div className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/75 px-3 py-1 text-[0.8125rem] font-medium text-muted-foreground shadow-xs backdrop-blur">
              <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />
              {hello ?? "أهلًا"}
              {firstName ? `، ${firstName}` : ""}
            </p>
            <div className="mt-4">
              {data ? (
                <NextStepCard state={data.state} wallet={{ available: data.wallet.availableCredits, ai: data.wallet.aiAvailable ?? 0 }} newCampaignForm={promptForm} />
              ) : (
                <SkeletonBlock className="h-44 rounded-2xl" />
              )}
            </div>
          </div>

          {/* Balance card */}
          <div className="rounded-2xl border border-border/80 bg-card/80 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_-28px_rgba(0,0,0,0.8)] backdrop-blur">
            <p className="text-sm font-semibold text-muted-foreground">{DASHBOARD.balance.title}</p>
            {data ? (
              <>
                <p className="mt-2 text-[2.25rem] font-bold leading-none text-foreground tabular-nums">
                  {formatNumber(data.wallet.availableCredits)} <span className="text-base font-medium text-muted-foreground">كريدت</span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-violet-500/10 p-3">
                    <p className="flex items-center gap-1 text-xs font-medium text-violet-300">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden /> {DASHBOARD.balance.ai}
                    </p>
                    <p className="mt-1 text-xl font-bold text-foreground tabular-nums">{formatNumber(data.wallet.aiAvailable ?? 0)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-500/10 p-3">
                    <p className="text-xs font-medium text-emerald-300">{DASHBOARD.balance.trial}</p>
                    <p className="mt-1 text-xl font-bold text-foreground tabular-nums">{formatNumber(data.wallet.trialRemaining)}</p>
                  </div>
                </div>
                <Button asChild variant="outline" className="mt-4 w-full">
                  <Link href="/dashboard/credits">
                    <Coins aria-hidden /> {DASHBOARD.balance.link}
                  </Link>
                </Button>
              </>
            ) : (
              <SkeletonBlock className="mt-3 h-32" />
            )}
          </div>
        </div>
      </section>

      {/* KPIs — hidden for brand-new accounts (all zeros help nobody) */}
      {data && isNew ? null : data ? (
        <section aria-label="ملخص سريع" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="شركات اتسلمت الشهر ده" value={formatNumber(data.kpis.delivered.thisMonth)} hue="emerald" icon={<TrendingUp />} hint={`الإجمالي ${formatNumber(data.kpis.delivered.total)}`} trend={data.kpis.delivered.trend.direction === "flat" ? undefined : { value: formatNumber(data.kpis.delivered.trend.value), direction: data.kpis.delivered.trend.direction }} />
          <KpiCard label="تحليلات ورسايل اتجهزت" value={formatNumber(data.kpis.insights ?? 0)} hue="violet" icon={<Sparkles />} hint="فكرة بيع + رسالة لكل شركة" />
          <KpiCard label="العملاء المحفوظين" value={formatNumber(data.kpis.savedLeads ?? 0)} hue="amber" icon={<Star />} hint={`${formatNumber(data.kpis.contacted ?? 0)} اتواصلت · ${formatNumber(data.kpis.interested ?? 0)} مهتم`} />
          <KpiCard label="حملات شغالة دلوقتي" value={formatNumber(data.kpis.activeJobs)} hue="blue" icon={<Rocket />} hint={`${formatNumber(data.kpis.lists)} قائمة · ${formatNumber(data.kpis.exports)} ملف اتصدّر`} />
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-[8.5rem] rounded-2xl" />
          ))}
        </div>
      )}

      {data ? <GettingStarted data={data} /> : null}

      {data?.repeat.length ? <RepeatPanel items={data.repeat} /> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_25rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="min-w-0 space-y-6">
          {/* Recent campaigns */}
            <Panel title="آخر الحملات" description="افتح أي حملة تشوف الشركات وبيانات التواصل ورسايل البداية" actions={data?.recentJobs.length ? <PanelLink href="/dashboard/jobs">كل الحملات</PanelLink> : null} padded={false}>
            {isLoading || !data ? (
              <div className="space-y-2 p-5">
                <SkeletonBlock className="h-14" />
                <SkeletonBlock className="h-14" />
                <SkeletonBlock className="h-14" />
              </div>
            ) : isNew ? (
              <EmptyState
                icon={<Table2 />}
                title={EMPTY.campaigns.title}
                description={EMPTY.campaigns.body}
                action={
                  <Button asChild size="lg">
                    <Link href={NEW_CAMPAIGN_HREF}>
                      <Rocket aria-hidden /> {EMPTY.campaigns.cta}
                    </Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {data.recentJobs.map((j) => {
                  const f = describeFilters(j.filters)
                  const st = JOB_STATUS[j.status] ?? { label: j.status, tone: "neutral" as const }
                  const ai = j.productMode === "AI_PROSPECTING"
                  const aiSt = ai && j.aiStatus ? AI_STATUS[j.aiStatus] : null
                  return (
                    <li key={j.id}>
                      <Link href={jobHref(j)} className={cn("grid items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-white/[0.04] sm:grid-cols-[minmax(0,1fr)_11rem_auto]", focusRing)}>
                        <span className="flex min-w-0 items-center gap-3.5">
                          <HueDot hue={ai ? "magenta" : j.intent === "BUSINESS" ? "blue" : "violet"} icon={ai ? <Sparkles /> : j.intent === "BUSINESS" ? <Building2 /> : <UserSearch />} size="lg" />
                          <span className="min-w-0">
                            <span className="block truncate text-[0.9375rem] font-bold text-foreground">{j.campaignName || `${f.what} — ${f.where}`}</span>
                            <span className="block truncate text-[0.8125rem] text-muted-foreground">
                              {j.campaignName ? `${f.what} · ${f.where} · ` : ""}
                              {formatDate(j.createdAt, false)}
                              {j.mode === "PREVIEW" ? " · معاينة" : ""}
                              {j.isDemo ? " · تجريبي" : ""}
                            </span>
                          </span>
                        </span>
                        <span className="hidden sm:block">
                          <span className="mb-1.5 flex justify-between text-xs text-muted-foreground tabular-nums">
                            <span>
                              <span className="font-semibold text-foreground">{formatNumber(j.fulfilledCount)}</span> / {formatNumber(j.requestedCount)}
                            </span>
                            {ai ? <span>{formatNumber(j.aiDelivered ?? 0)} تحليل</span> : null}
                          </span>
                          <ProgressBar value={j.fulfilledCount} max={Math.max(1, j.requestedCount)} label="الشركات المسلّمة" tone={ai ? "brand" : "emerald"} />
                        </span>
                        <span className="flex items-center gap-2">
                          {aiSt ? <StatusPill label={aiSt.label} tone={aiSt.tone} /> : null}
                          <StatusPill label={st.label} tone={st.tone} dot />
                          <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          {data && !isNew ? (
            <Panel title="الاستخدام" description="الشركات المؤهلة اللي اتسلمتلك آخر 6 شهور">
              <BarChart caption="الشركات المستلمة شهريًا" height={170} data={data.series.map((s) => ({ label: monthLabel(s.month), value: s.value }))} format={(n) => `${formatNumber(n)} شركة`} />
            </Panel>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Panel title="ابدأ بسرعة" padded>
            <ul className="grid grid-cols-1 gap-2.5">
              {CREATE_ITEMS.slice(0, 4).map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className={cn("lift flex items-center gap-3 rounded-xl border border-border bg-card p-3.5", focusRing)}>
                    <HueDot hue={c.hue} icon={<c.icon />} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">{c.label}</span>
                      <span className="block truncate text-[0.8125rem] text-muted-foreground">{c.hint}</span>
                    </span>
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="آخر النشاط">
            {isLoading || !data ? (
              <SkeletonBlock className="h-40" />
            ) : (
              <ActivityFeed
                items={data.activity.map((a) => ({
                  id: a.id,
                  tag: activityTag(a.type),
                  title: (
                    <>
                      <strong>{a.title}</strong> — {a.body}
                    </>
                  ),
                  time: formatDate(a.createdAt),
                  href: a.link ?? undefined,
                }))}
                empty={<EmptyState title={EMPTY.activity.title} description={EMPTY.activity.body} icon={<Coins />} />}
              />
            )}
          </Panel>
        </aside>
      </div>

    </div>
  )
}

/** Getting-started checklist, derived from real account state. Hidden once done or dismissed. */
function GettingStarted({ data }: { data: Summary }) {
  const [dismissed, setDismissed] = useState(true)
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(CHECKLIST_KEY) === "1")
    } catch {
      setDismissed(false)
    }
  }, [])

  const items = [
    { done: (data.kpis.profiles ?? 0) > 0, title: "عرّفنا بشركتك", text: "بتبيع إيه ومين عميلك — دقيقتين.", href: "/start", cta: "ابدأ", icon: Briefcase },
    { done: data.recentJobs.length > 0, title: "اعمل أول حملة", text: "جرّب بمعاينة مجانية أو بعدد صغير.", href: NEW_CAMPAIGN_HREF, cta: "ابدأ", icon: Rocket },
    { done: (data.kpis.savedLeads ?? 0) > 0, title: "احفظ أول عميل", text: "علّم الشركات اللي هتتابع معاها.", href: data.recentJobs.length ? "/dashboard/jobs" : NEW_CAMPAIGN_HREF, cta: "افتح", icon: Star },
    { done: data.kpis.exports > 0, title: "صدّر أول ملف", text: "نزّل الشركات ورسايل البداية Excel أو CSV.", href: data.recentJobs.length ? jobHref(data.recentJobs[0]) : NEW_CAMPAIGN_HREF, cta: "افتح", icon: FileSpreadsheet },
  ]
  const doneCount = items.filter((i) => i.done).length
  if (dismissed || doneCount === items.length) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(CHECKLIST_KEY, "1")
    } catch {
      /* storage unavailable */
    }
  }

  return (
    <section aria-label="ابدأ مع جوميكسو" className={cn(cardBase, "relative isolate overflow-hidden")}>
      <div aria-hidden className="glow-violet pointer-events-none absolute inset-0 -z-10" />
      <div className="flex items-center gap-4 px-5 pb-1 pt-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-foreground">ابدأ مع جوميكسو</h2>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="max-w-xs flex-1">
              <ProgressBar value={doneCount} max={items.length} label="تقدّمك" tone="emerald" />
            </div>
            <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
              {formatNumber(doneCount)} من {formatNumber(items.length)}
            </span>
          </div>
        </div>
        <button onClick={dismiss} aria-label="اخفي القائمة" title="اخفي" className={cn("flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.06] hover:text-foreground", focusRing)}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} className={cn("flex items-start gap-3 rounded-xl border p-4", i.done ? "border-emerald-500/25 bg-emerald-500/[0.07]" : "border-border bg-card")}>
            <span aria-hidden className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", i.done ? "bg-emerald-500 text-white" : "bg-white/[0.06] text-muted-foreground")}>
              {i.done ? <Check className="h-4 w-4" /> : <i.icon className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-bold", i.done ? "text-muted-foreground line-through decoration-emerald-500/50" : "text-foreground")}>
                <span className="sr-only">{i.done ? "تم: " : "لسه: "}</span>
                {i.title}
              </p>
              <p className="mt-0.5 text-[0.8125rem] leading-5 text-muted-foreground">{i.text}</p>
              {!i.done ? (
                <Link href={i.href} className={cn("mt-1.5 inline-flex items-center gap-0.5 rounded-sm text-[0.8125rem] font-semibold text-foreground underline-offset-2 hover:underline", focusRing)}>
                  {i.cta} <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** «حملتك الجاية» — suggestions built only from this account's real campaigns. */
function RepeatPanel({ items }: { items: RepeatSuggestion[] }) {
  return (
    <section aria-labelledby="repeat-title" className={cn(cardBase, "p-5")}>
      <h2 id="repeat-title" className="text-base font-bold text-foreground">
        {DASHBOARD.repeat.title}
      </h2>
      <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{DASHBOARD.repeat.lead}</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((r) => (
          <li key={r.href} className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              {r.kind === "newArea" ? <MapPin className="h-3.5 w-3.5" aria-hidden /> : <Building2 className="h-3.5 w-3.5" aria-hidden />}
              {r.targetLabel} · {r.areaLabel}
            </span>
            <p className="mt-2 flex-1 text-sm leading-6 text-foreground">
              {r.kind === "newArea" && r.fromAreaLabel
                ? DASHBOARD.repeat.sameOfferNewArea(r.targetLabel, r.fromAreaLabel, r.areaLabel)
                : DASHBOARD.repeat.sameAreaNewTarget(r.targetLabel, r.areaLabel)}
            </p>
            <Link href={r.href} className={cn("mt-3 inline-flex items-center gap-1 self-start rounded-sm text-[0.8125rem] font-bold text-foreground underline-offset-2 hover:underline", focusRing)}>
              {DASHBOARD.repeat.cta} <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">{DASHBOARD.repeat.honesty}</p>
    </section>
  )
}
