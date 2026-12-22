"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import useSWR from "swr"
import { useSession } from "next-auth/react"
import { ArrowLeft, Building2, Check, ChevronLeft, MapPin, Plus, Search, Table2, TrendingUp, Users, Sparkles, Rocket, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ActivityFeed, Callout, EmptyState, ErrorState, KpiStrip, Page, Panel, PanelLink, ProgressBar, SkeletonBlock, focusRing, type ActivityItem, type KpiItem } from "@/components/kit"
import { JobStatusBadge } from "@/components/kit/status-badge"
import { StatementCard } from "@/components/kit/statement"
import type { JobStatus } from "@/components/kit/status"
import { Guilloche } from "@/components/brand/guilloche"
import { fieldClass } from "@/components/ui/field"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { maskRef } from "@/lib/mask"
import { cn } from "@/lib/utils"
import { NEW_CAMPAIGN_HREF, PLAN_HREF } from "@/components/app/nav"
import { clientsFromCredits, isLowBalance, useLastPurchase } from "@/components/app/balance"
import { describeFilters, jobHref, type JobFilters } from "@/components/dashboard-app/shared"
import { NextStepCard } from "@/components/dashboard-app/next-step"
import { DASHBOARD, EMPTY, showTrialBalance } from "@/content/copy"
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
  state: DashboardState
  repeat: RepeatSuggestion[]
  creditsPerRecord: number
}

const H = DASHBOARD.home
const CHECKLIST_KEY = "gw:getting-started-dismissed"
const EXAMPLES = ["مطاعم في القاهرة الجديدة", "عيادات أسنان في الجيزة", "شركات عقارات في القاهرة", "مصانع في العاشر من رمضان"]

function activityTag(type: string): ActivityItem["tag"] {
  if (type.startsWith("SEARCH_COMPLETED") || type === "PAYMENT_APPROVED" || type === "AI_COMPLETED") return { label: type === "PAYMENT_APPROVED" ? "اتفعّل" : "جاهز", hue: "emerald" }
  if (type.includes("FAILED") || type.includes("REJECTED")) return { label: "محتاج انتباهك", hue: "magenta" }
  if (type.includes("NEEDS_INFO") || type.includes("PARTIAL")) return { label: "تنبيه", hue: "amber" }
  return { label: "تحديث", hue: "navy" }
}

/**
 * Customer home (design-system-b §1.3 «Balance card»): ONE next-step card from
 * the server state machine, the navy balance card (the app's only ink surface),
 * a 3-item checklist that starts at 1/3, and recent campaigns as statement lines.
 */
export default function DashboardHome() {
  const router = useRouter()
  const { data: session } = useSession()
  const { data, error, mutate } = useSWR<Summary>("/api/dashboard/summary", fetcher, { refreshInterval: 30_000 })
  // Free-preview claims follow caps.trial (served by /api/packages), never the config limit alone.
  const { data: catalog } = useSWR<{ trial?: { available: boolean } }>("/api/packages", fetcher)
  const trialOn = catalog?.trial?.available === true
  const lastPurchase = useLastPurchase()
  const firstName = session?.user?.name?.split(" ")[0]
  const [prompt, setPrompt] = useState("")
  // Client-only so server and browser time zones can't disagree during hydration.
  const [hello, setHello] = useState<string>(H.hello.plain)
  useEffect(() => setHello(new Date().getHours() < 12 ? H.hello.morning : H.hello.evening), [])

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = prompt.trim()
    router.push(text ? `${NEW_CAMPAIGN_HREF}?q=${encodeURIComponent(text)}` : NEW_CAMPAIGN_HREF)
  }

  if (error)
    return (
      <Page>
        <ErrorState message="معرفناش نحمّل الصفحة الرئيسية." onRetry={() => mutate()} supportHref="/contact?topic=SUPPORT" />
      </Page>
    )

  const isNew = !!data && data.recentJobs.length === 0
  const cpr = data?.creditsPerRecord ?? 1
  const low = !!data && isLowBalance(data.wallet.availableCredits, lastPurchase) && data.state.kind !== "insufficient"

  // New user with nothing to spend and no free preview → build the free plan first (/start).
  const state: DashboardState | undefined = data
    ? data.state.kind === "newUser"
      ? trialOn && data.state.trialRemaining > 0
        ? data.state
        : { ...data.state, trialRemaining: 0, href: PLAN_HREF }
      : data.state
    : undefined

  const promptForm = (
    <form onSubmit={submit} className="max-w-[40rem]">
      <label htmlFor="home-prompt" className="sr-only">
        {H.promptLabel}
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-subtle-foreground" aria-hidden />
          <input id="home-prompt" value={prompt} maxLength={120} onChange={(e) => setPrompt(e.target.value)} placeholder={H.promptPlaceholder} className={cn(fieldClass("lg"), "ps-11")} />
        </div>
        <Button type="submit" size="lg" className="shrink-0" aria-label={DASHBOARD.states.creditsReady.cta}>
          <ArrowLeft aria-hidden /> <span className="hidden sm:inline">{DASHBOARD.states.creditsReady.cta}</span>
        </Button>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {EXAMPLES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setPrompt(t)}
            className={cn("inline-flex h-11 shrink-0 items-center rounded-full border border-border-strong bg-card px-3.5 text-sm text-foreground transition-colors hover:bg-accent md:h-9", focusRing)}
          >
            {t}
          </button>
        ))}
      </div>
    </form>
  )

  return (
    <Page>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-meta text-muted-foreground">
            {hello}
            {firstName ? `، ${firstName}` : ""}
          </p>
          <h1 className="mt-0.5 font-display text-h2 font-semibold text-foreground">الرئيسية</h1>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {state && data ? (
            <NextStepCard state={state} wallet={{ available: clientsFromCredits(data.wallet.availableCredits, cpr), ai: data.wallet.aiAvailable ?? 0 }} newCampaignForm={promptForm} />
          ) : (
            <SkeletonBlock className="h-56 rounded-xl" />
          )}
        </div>
        <BalanceCard data={data} trialOn={trialOn} low={low} unpaid={!!data && !lastPurchase && data.wallet.availableCredits <= 0} reference={session?.user?.id ? maskRef(session.user.id) : undefined} />
      </div>

      {low && data ? (
        <Callout tone="warning" title={DASHBOARD.lowBalance.title}>
          <span>{DASHBOARD.lowBalance.body(formatNumber(clientsFromCredits(data.wallet.availableCredits, cpr)), formatNumber(clientsFromCredits(lastPurchase ?? 0, cpr)))} </span>
          <Link href="/dashboard/credits#buy" className="font-semibold underline underline-offset-4">
            {DASHBOARD.lowBalance.cta}
          </Link>
        </Callout>
      ) : null}

      {data ? <GettingStarted data={data} trial={trialOn} /> : null}

      {data && !isNew ? (
        <KpiStrip
          items={([
            { label: "عملاء وصلوك الشهر ده", value: formatNumber(data.kpis.delivered.thisMonth), hue: "blue", icon: <TrendingUp />, hint: `الإجمالي ${formatNumber(data.kpis.delivered.total)}` },
            { label: "عملاء بتتابعهم", value: formatNumber((data.kpis.contacted ?? 0) + (data.kpis.interested ?? 0)), hue: "emerald", icon: <Users />, hint: `${formatNumber(data.kpis.interested ?? 0)} مهتم`, href: "/dashboard/prospects" },
            { label: "رسايل أولى اتجهزت", value: formatNumber(data.kpis.insights ?? 0), hue: "violet", icon: <Sparkles /> },
            { label: "حملات شغالة", value: formatNumber(data.kpis.activeJobs), hue: "teal", icon: <Rocket />, href: "/dashboard/jobs" },
          ] satisfies KpiItem[]).filter((k, i) => i === 0 || k.value !== "0")}
        />
      ) : null}

      {data?.repeat.length ? <RepeatPanel items={data.repeat} /> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {!data ? (
            <SkeletonBlock className="h-64 rounded-xl" />
          ) : isNew ? (
            <EmptyState
              preview
              icon={<Table2 />}
              title={EMPTY.campaigns.title}
              description={EMPTY.campaigns.body}
              action={
                state?.kind === "planReady" || state?.kind === "newUser" ? undefined : (
                  <Button asChild size="lg" variant="outline">
                    <Link href={NEW_CAMPAIGN_HREF}>
                      <Plus aria-hidden /> {EMPTY.campaigns.cta}
                    </Link>
                  </Button>
                )
              }
            />
          ) : (
            <RecentCampaigns jobs={data.recentJobs} contacted={data.kpis.contacted ?? 0} interested={data.kpis.interested ?? 0} />
          )}
        </div>
        <Panel title={H.activity}>
          {!data ? (
            <SkeletonBlock className="h-40" />
          ) : (
            <ActivityFeed
              items={data.activity.map((a) => ({
                id: a.id,
                tag: activityTag(a.type),
                title: (
                  <>
                    <strong>{a.title}</strong> · {a.body}
                  </>
                ),
                time: formatDate(a.createdAt),
                href: a.link ?? undefined,
              }))}
              empty={<p className="py-4 text-sm text-muted-foreground">{EMPTY.activity.body}</p>}
            />
          )}
        </Panel>
      </div>
    </Page>
  )
}

/** The navy balance card (§1.3): guilloche, masked account ref, «رصيد عملاء» in text-kpi, 2 actions. */
function BalanceCard({ data, trialOn, low, unpaid, reference }: { data?: Summary; trialOn: boolean; low: boolean; unpaid: boolean; reference?: string }) {
  const B = DASHBOARD.balance
  const cpr = data?.creditsPerRecord ?? 1
  return (
    <section aria-labelledby="balance-title" className="surface-ink relative isolate flex flex-col overflow-hidden rounded-2xl p-5 shadow-xl sm:p-6">
      <Guilloche variant="rosette" className="absolute -bottom-40 -end-32 -z-10 size-96 text-white/[0.06]" />
      <div className="flex items-start justify-between gap-3">
        <h2 id="balance-title" className="text-sm font-semibold text-ink-muted">
          {B.title}
        </h2>
        {reference ? (
          <bdi dir="ltr" className="num text-xs text-ink-muted">
            {reference}
          </bdi>
        ) : null}
      </div>
      {data ? (
        <>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="num text-kpi font-semibold text-white">{formatNumber(clientsFromCredits(data.wallet.availableCredits, cpr))}</span>
            <span className="text-sm text-ink-muted">{B.leads}</span>
          </p>
          <div className="mt-2 space-y-1 text-meta text-ink-muted">
            {(data.wallet.aiAvailable ?? 0) > 0 ? (
              <p>
                <span className="num">{formatNumber(data.wallet.aiAvailable ?? 0)}</span> {B.ai}
              </p>
            ) : null}
            {data.wallet.reservedCredits > 0 ? <p>{B.reserved(formatNumber(clientsFromCredits(data.wallet.reservedCredits, cpr)))}</p> : null}
            {showTrialBalance(trialOn, data.wallet.trialRemaining) ? (
              <p>
                + <span className="num">{formatNumber(data.wallet.trialRemaining)}</span> {B.trial}
              </p>
            ) : null}
          </div>
          {unpaid ? (
            <p className="mt-4 border-t border-white/10 pt-3 text-meta text-ink-muted">{data.state.kind === "planReady" || data.state.kind === "pendingPayment" ? B.unpaid : B.unpaidNew}</p>
          ) : (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button asChild variant={low || data.state.kind === "insufficient" ? "default" : "outline"} className={cn(!(low || data.state.kind === "insufficient") && "border-white/25 bg-transparent text-white hover:bg-white/10")}>
              <Link href="/dashboard/credits">{B.link}</Link>
            </Button>
            <Button asChild variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10">
              <Link href={NEW_CAMPAIGN_HREF}>
                <Plus aria-hidden /> {B.newCampaign}
              </Link>
            </Button>
          </div>
          )}
        </>
      ) : (
        <div className="mt-3 h-24 animate-pulse rounded-lg bg-white/10 motion-reduce:animate-none" />
      )}
    </section>
  )
}

/** Recent campaigns as statement lines: name ······ delivered/requested, type · area · date, status. */
function RecentCampaigns({ jobs, contacted, interested }: { jobs: Summary["recentJobs"]; contacted: number; interested: number }) {
  return (
    <StatementCard
      title={H.recent}
      meta={`${formatNumber(jobs.length)} حملة`}
      footer={
        <>
          <span className="text-muted-foreground">
            <span className="num font-semibold text-foreground">{formatNumber(contacted)}</span> {DASHBOARD.home.week.contacted} ·{" "}
            <span className="num font-semibold text-foreground">{formatNumber(interested)}</span> {DASHBOARD.home.week.interested}
          </span>
          <PanelLink href="/dashboard/jobs">{H.recentAll}</PanelLink>
        </>
      }
    >
      {jobs.map((j) => {
        const f = describeFilters(j.filters)
        const status = (j.status in { QUEUED: 1, RUNNING: 1, PARTIAL: 1, COMPLETED: 1, FAILED: 1, CANCELLED: 1 } ? j.status : "QUEUED") as JobStatus
        return (
          <li key={j.id}>
            <Link href={jobHref(j)} className={cn("block px-5 py-3.5 transition-colors hover:bg-canvas", focusRing)}>
              <div className="flex items-baseline">
                <p className="min-w-0 truncate text-sm font-semibold text-foreground">{j.campaignName || `${f.what} · ${f.where}`}</p>
                <span aria-hidden className="leader" />
                <span className="num shrink-0 text-sm font-semibold text-foreground">
                  {formatNumber(j.fulfilledCount)}
                  <span className="font-normal text-muted-foreground"> / {formatNumber(j.requestedCount)}</span>
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="truncate text-meta text-muted-foreground">
                  {j.campaignName ? `${f.what} · ${f.where} · ` : ""}
                  {formatDate(j.createdAt, false)}
                </span>
                {j.mode === "PREVIEW" ? <Badge tone="neutral">{H.preview}</Badge> : null}
                {j.isDemo ? <Badge tone="warning">{H.demo}</Badge> : null}
                <span className="ms-auto flex items-center gap-1">
                  <JobStatusBadge status={status} />
                  <ChevronLeft className="size-4 text-subtle-foreground" aria-hidden />
                </span>
              </div>
              {j.status === "RUNNING" || j.status === "QUEUED" ? (
                <div className="mt-2">
                  <ProgressBar value={j.fulfilledCount} max={Math.max(1, j.requestedCount)} label="العملاء اللي وصلوا" />
                </div>
              ) : null}
            </Link>
          </li>
        )
      })}
    </StatementCard>
  )
}

/**
 * Getting-started checklist (goal gradient): 3 items, the first one already done.
 * Every open item leads to value, never to settings. Hidden once done or dismissed.
 */
function GettingStarted({ data, trial }: { data: Summary; trial: boolean }) {
  const C = DASHBOARD.checklist
  const [dismissed, setDismissed] = useState(true)
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(CHECKLIST_KEY) === "1")
    } catch {
      setDismissed(false)
    }
  }, [])

  const hasPlan = data.state.kind === "planReady" || data.recentJobs.length > 0
  const hasCampaign = data.recentJobs.length > 0
  const contactedAny = (data.kpis.contacted ?? 0) + (data.kpis.interested ?? 0) > 0
  const items = [
    { done: true, title: C.account.title, text: C.account.text, href: "" },
    hasPlan
      ? { done: hasCampaign, title: C.first.title, text: data.state.kind === "planReady" ? C.first.afterPayment : C.first.text(trial), href: data.state.kind === "planReady" ? "" : NEW_CAMPAIGN_HREF }
      : { done: false, title: C.plan.title, text: C.plan.text, href: PLAN_HREF },
    { done: contactedAny, title: C.contact.title, text: C.contact.text, href: hasCampaign ? jobHref(data.recentJobs[0]) : "" },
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
  // The next open item is the only one with a link (one action at a time).
  const nextIndex = items.findIndex((i) => !i.done)

  return (
    <section aria-labelledby="checklist-title" className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="checklist-title" className="text-base font-semibold text-foreground">
            {C.title}
          </h2>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="max-w-[16rem] flex-1">
              <ProgressBar value={doneCount} max={items.length} label="تقدّمك" tone="emerald" />
            </div>
            <span className="num text-meta text-muted-foreground">{C.progress(formatNumber(doneCount), formatNumber(items.length))}</span>
          </div>
        </div>
        <button onClick={dismiss} aria-label={C.dismiss} title={C.dismiss} className={cn("flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-canvas hover:text-foreground", focusRing)}>
          <X className="size-5" />
        </button>
      </div>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {items.map((i, idx) => {
          const active = idx === nextIndex && !!i.href
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "num flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  i.done ? "bg-success text-success-foreground" : idx === nextIndex ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "border-2 border-border-strong bg-card text-muted-foreground",
                )}
              >
                {i.done ? <Check className="size-4" strokeWidth={3} /> : idx + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-semibold", i.done ? "text-muted-foreground" : "text-foreground")}>
                  <span className="sr-only">{i.done ? "تم: " : "لسه: "}</span>
                  {i.title}
                </span>
                <span className="mt-0.5 block text-meta text-muted-foreground">{i.text}</span>
              </span>
              {active ? <ChevronLeft className="mt-1 size-5 shrink-0 text-primary" aria-hidden /> : null}
            </>
          )
          return (
            <li key={i.title}>
              {active ? (
                <Link href={i.href} className={cn("flex h-full items-start gap-3 rounded-lg border border-primary/30 bg-accent p-4 transition-colors hover:border-primary/60", focusRing)}>
                  {body}
                </Link>
              ) : (
                <div className={cn("flex h-full items-start gap-3 rounded-lg border p-4", i.done ? "border-transparent bg-canvas" : "bg-card")}>{body}</div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** «حملتك الجاية» — suggestions built only from this account's real campaigns. */
function RepeatPanel({ items }: { items: RepeatSuggestion[] }) {
  return (
    <Panel title={DASHBOARD.repeat.title} description={DASHBOARD.repeat.lead}>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((r) => (
          <li key={r.href} className="flex min-w-0 flex-col rounded-lg border bg-card p-4">
            <span className="flex items-center gap-1.5 text-meta font-medium text-muted-foreground">
              {r.kind === "newArea" ? <MapPin className="size-4" aria-hidden /> : <Building2 className="size-4" aria-hidden />}
              {r.targetLabel} · {r.areaLabel}
            </span>
            <p className="mt-2 flex-1 text-sm text-foreground">
              {r.kind === "newArea" && r.fromAreaLabel ? DASHBOARD.repeat.sameOfferNewArea(r.targetLabel, r.fromAreaLabel, r.areaLabel) : DASHBOARD.repeat.sameAreaNewTarget(r.targetLabel, r.areaLabel)}
            </p>
            <Link href={r.href} className={cn("mt-2 inline-flex h-11 items-center gap-1 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline", focusRing)}>
              {DASHBOARD.repeat.cta} <ArrowLeft className="size-4" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-meta text-subtle-foreground">{DASHBOARD.repeat.honesty}</p>
    </Panel>
  )
}
