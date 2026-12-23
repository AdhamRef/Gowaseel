"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import useSWR from "swr"
import { useSession } from "next-auth/react"
import { ArrowLeft, Check, ChevronLeft, Plus, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ActivityFeed, ErrorState, Page, Panel, PanelLink, ProgressBar, SkeletonBlock, cardBase, focusRing, type ActivityItem } from "@/components/kit"
import { fieldClass } from "@/components/ui/field"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { NEW_CAMPAIGN_HREF, PLAN_HREF } from "@/components/app/nav"
import { clientsFromCredits, isLowBalance, useLastPurchase } from "@/components/app/balance"
import { CampaignCard, SuggestionCard } from "@/components/dashboard-app/campaign-card"
import { jobHref, type JobListItem } from "@/components/dashboard-app/shared"
import { NextStepCard } from "@/components/dashboard-app/next-step"
import { DASHBOARD, showTrialBalance } from "@/content/copy"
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
    notInterested?: number
    profiles?: number
    insights?: number
  }
  series: { month: string; value: number }[]
  recentJobs: JobListItem[]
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
 * the server state machine on the blue stage, a 3-item checklist that starts at
 * 1/3, how far the customer got with their clients, the balance, and campaigns as cards.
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
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-subtle-foreground" aria-hidden />
          <input id="home-prompt" value={prompt} maxLength={120} onChange={(e) => setPrompt(e.target.value)} placeholder={H.promptPlaceholder} className={cn(fieldClass("lg"), "ps-11")} />
        </div>
        <Button type="submit" size="lg" className="shrink-0">
          {DASHBOARD.states.creditsReady.cta} <ArrowLeft aria-hidden />
        </Button>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {EXAMPLES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => router.push(`${NEW_CAMPAIGN_HREF}?q=${encodeURIComponent(t)}`)}
            className={cn("inline-flex h-11 shrink-0 items-center rounded-full border border-border-strong bg-card px-3.5 text-sm text-foreground transition-colors hover:bg-accent md:h-9", focusRing)}
          >
            {t}
          </button>
        ))}
      </div>
    </form>
  )

  const unpaid = !!data && !lastPurchase && data.wallet.availableCredits <= 0
  const jobs = data?.recentJobs.slice(0, 3) ?? []
  // Fill the last row of three; never a lonely card on its own row.
  // While a campaign runs there is nothing else to start yet.
  const ideas = data && data.state.kind !== "running" ? data.repeat.slice(0, jobs.length % 3 ? 3 - jobs.length : 3) : []

  return (
    <Page>
      <h1 className="font-display text-h1 font-bold text-foreground">
        {hello}
        {firstName ? `، ${firstName}` : ""}
      </h1>

      {state && data ? (
        <NextStepCard state={state} wallet={{ available: clientsFromCredits(data.wallet.availableCredits, cpr), ai: data.wallet.aiAvailable ?? 0 }} newCampaignForm={promptForm} />
      ) : (
        <SkeletonBlock className="h-72 rounded-3xl" />
      )}

      {/* While a transfer is open, finishing it is the only next step. */}
      {data && data.state.kind !== "pendingPayment" ? <GettingStarted data={data} trial={trialOn} /> : null}

      {isNew && unpaid ? null : (
        <div className={cn("grid gap-6", !isNew && "lg:grid-cols-[minmax(0,1fr)_24rem]")}>
          {data && !isNew ? <ProgressPanel kpis={data.kpis} /> : null}
          <BalanceCard data={data} trialOn={trialOn} low={low} lastPurchase={lastPurchase} unpaid={unpaid} />
        </div>
      )}

      {jobs.length ? (
        <section aria-labelledby="recent-title" className="space-y-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-title" className="font-display text-h2 font-bold text-foreground">
              {H.recent}
            </h2>
            <PanelLink href="/dashboard/jobs">{H.recentAll}</PanelLink>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((j) => (
              <li key={j.id}>
                <CampaignCard job={j} />
              </li>
            ))}
            {ideas.map((r) => (
              <li key={r.href}>
                <SuggestionCard item={r} />
              </li>
            ))}
          </ul>
          {ideas.length ? <p className="text-meta text-muted-foreground">{DASHBOARD.repeat.honesty}</p> : null}
        </section>
      ) : null}

      {data?.activity.length ? (
        <Panel title={H.activity}>
          <ActivityFeed
            items={data.activity.slice(0, 4).map((a) => ({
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
          />
        </Panel>
      ) : null}
    </Page>
  )
}

/** From «وصلك» to «مهتم»: three real counts, each bar measured against the clients delivered. */
function ProgressPanel({ kpis }: { kpis: Summary["kpis"] }) {
  const P = DASHBOARD.progress
  const interested = kpis.interested ?? 0
  const contacted = (kpis.contacted ?? 0) + interested + (kpis.notInterested ?? 0)
  const total = Math.max(kpis.delivered.total, contacted)
  const steps = [
    { label: P.delivered, value: total, bar: "bg-primary/25", hint: kpis.delivered.thisMonth ? P.month(formatNumber(kpis.delivered.thisMonth)) : null },
    { label: P.contacted, value: contacted, bar: "bg-primary", hint: null },
    { label: P.interested, value: interested, bar: "bg-success", hint: null },
  ]
  return (
    <section aria-labelledby="progress-title" className={cn(cardBase, "flex flex-col p-5 sm:p-6")}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="progress-title" className="font-display text-h3 font-bold text-foreground">
          {P.title}
        </h2>
        {contacted > 0 ? <PanelLink href="/dashboard/prospects">{P.link}</PanelLink> : null}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-3 sm:gap-6">
        {steps.map((s) => (
          <div key={s.label} className="flex min-w-0 flex-col">
            <dd className="num text-h1 font-bold leading-none text-foreground">{formatNumber(s.value)}</dd>
            <dt className="mt-2 text-meta text-muted-foreground">{s.label}</dt>
            <span aria-hidden className="order-last mt-3 block h-2 overflow-hidden rounded-full bg-muted">
              <span className={cn("block h-full rounded-full", s.bar)} style={{ width: `${total ? Math.max(s.value ? 3 : 0, (s.value / total) * 100) : 0}%` }} />
            </span>
          </div>
        ))}
      </dl>
      <p className="mt-auto pt-5 text-meta text-muted-foreground">{contacted ? steps[0].hint ?? P.hint : P.hint}</p>
    </section>
  )
}

/** What's left to spend, in clients; the low-balance note lives here instead of a separate banner. */
function BalanceCard({ data, trialOn, low, unpaid, lastPurchase }: { data?: Summary; trialOn: boolean; low: boolean; unpaid: boolean; lastPurchase: number | null }) {
  const B = DASHBOARD.balance
  const cpr = data?.creditsPerRecord ?? 1
  if (!data) return <SkeletonBlock className="h-52 rounded-2xl" />
  const left = clientsFromCredits(data.wallet.availableCredits, cpr)
  const of = clientsFromCredits(lastPurchase ?? 0, cpr)
  const urgent = low || data.state.kind === "insufficient"
  const extras = [
    (data.wallet.aiAvailable ?? 0) > 0 ? `${formatNumber(data.wallet.aiAvailable ?? 0)} ${B.ai}` : null,
    data.wallet.reservedCredits > 0 ? B.reserved(formatNumber(clientsFromCredits(data.wallet.reservedCredits, cpr))) : null,
    showTrialBalance(trialOn, data.wallet.trialRemaining) ? `${formatNumber(data.wallet.trialRemaining)} ${B.trial}` : null,
  ].filter(Boolean)
  return (
    <section aria-labelledby="balance-title" className={cn(cardBase, "flex flex-col p-5 sm:p-6")}>
      <h2 id="balance-title" className="font-display text-h3 font-bold text-foreground">
        {B.title}
      </h2>
      <p className="mt-5 flex items-baseline gap-2">
        <span className="num text-h1 font-bold leading-none text-foreground">{formatNumber(left)}</span>
        <span className="text-sm text-muted-foreground">{B.leads}</span>
      </p>
      {of > left ? (
        <div className="mt-3">
          <ProgressBar value={left} max={of} label={B.title} tone={low ? "amber" : "brand"} />
        </div>
      ) : null}
      {extras.length ? <p className="mt-2 text-meta text-muted-foreground">{extras.join(" · ")}</p> : null}
      {unpaid ? (
        <p className="mt-3 text-sm text-muted-foreground">{data.state.kind === "planReady" || data.state.kind === "pendingPayment" ? B.unpaid : B.unpaidNew}</p>
      ) : (
        <>
          {low ? (
            <p className="mt-3 text-sm font-medium text-warning-ink">{DASHBOARD.lowBalance.body(formatNumber(left), formatNumber(of))}</p>
          ) : null}
          <div className="mt-auto grid grid-cols-2 gap-2 pt-5 sm:max-w-md">
            <Button asChild variant={urgent ? "default" : "outline"}>
              <Link href="/dashboard/credits#buy">{B.link}</Link>
            </Button>
            {data.state.kind === "creditsReady" || data.state.kind === "running" ? null : (
              <Button asChild variant="outline">
                <Link href={NEW_CAMPAIGN_HREF}>
                  <Plus aria-hidden /> {B.newCampaign}
                </Link>
              </Button>
            )}
          </div>
        </>
      )}
    </section>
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

  // Someone who already has balance goes straight to a campaign, not back to the free plan.
  const hasPlan = data.state.kind === "planReady" || data.recentJobs.length > 0 || data.wallet.availableCredits > 0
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
    <section aria-labelledby="checklist-title" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="checklist-title" className="font-display text-h3 font-bold text-foreground">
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
