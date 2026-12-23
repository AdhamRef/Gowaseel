"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Check, CircleDashed, Loader2, MessageCircle, Phone } from "lucide-react"
import { DASHBOARD, PAYMENT } from "@/content/copy"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { PLANS, planCompanies } from "@/content/plans"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ProgressBar } from "@/components/kit"
import { Stage, StageCard, StageStat, stageButton, stageLink } from "@/components/kit/stage"
import { Tracker } from "@/components/kit/tracker"
import { LiveDot } from "@/components/kit/status-badge"
import { TONE_SOFT } from "@/components/kit/status"
import { cn } from "@/lib/utils"
import type { CampaignStage, DashboardState, PlanReadyState } from "@/server/dashboard/state"
import { FirstClients } from "./first-clients"

const S = DASHBOARD.states

/** Real campaign stages (queued → collecting → messages → done); no percentages invented. */
export function CampaignStages({ stage, ai, className }: { stage: CampaignStage; ai: boolean; className?: string }) {
  const steps = [
    { key: "collect", label: DASHBOARD.stageSteps.collect },
    { key: "dedup", label: DASHBOARD.stageSteps.dedup },
    ...(ai ? [{ key: "ai", label: DASHBOARD.stageSteps.ai }] : []),
    { key: "done", label: DASHBOARD.stageSteps.done },
  ]
  // Collecting and de-duplicating happen together while the search runs.
  const isNow = (k: string) => (stage === "collecting" && (k === "collect" || k === "dedup")) || (stage === "ai" && k === "ai")
  const isDone = (k: string) => stage === "done" || (stage === "ai" && (k === "collect" || k === "dedup"))
  return (
    <ol aria-label="مراحل الحملة" className={cn("flex flex-wrap items-center gap-x-2 gap-y-2 text-meta", className)}>
      {steps.map((s, i) => {
        const done = isDone(s.key)
        const now = isNow(s.key)
        return (
          <li key={s.key} className="flex items-center gap-2" aria-current={now ? "step" : undefined}>
            <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-medium", done ? TONE_SOFT.success : now ? TONE_SOFT.info : "bg-card text-muted-foreground ring-1 ring-inset ring-border")}>
              {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : now ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <CircleDashed className="size-3.5" aria-hidden />}
              {s.label}
            </span>
            {i < steps.length - 1 ? <span aria-hidden className={cn("h-0.5 w-3 rounded-full max-sm:hidden", done ? "bg-success" : "bg-border-strong")} /> : null}
          </li>
        )
      })}
    </ol>
  )
}

/** The next step on the blue stage: a title, one line and ONE white button, with a white card beside it. */
function Shell({ eyebrow, title, children, visual }: { eyebrow?: ReactNode; title: string; children: ReactNode; visual?: ReactNode }) {
  return (
    <Stage labelledBy="next-step-title" visual={visual}>
      {eyebrow ? <div className="mb-2 text-meta font-semibold text-white/85">{eyebrow}</div> : null}
      <h2 id="next-step-title" className="font-display text-h1 font-bold text-white">
        {title}
      </h2>
      <div className="mt-3 space-y-5 text-base text-white/90">{children}</div>
    </Stage>
  )
}

/** The stage's one button. */
function Go({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild size="xl" className={cn(stageButton, "max-sm:w-full")}>
      <Link href={href}>
        {children} <ArrowLeft aria-hidden />
      </Link>
    </Button>
  )
}

/** Where the transfer stands: sent → reviewed → balance. */
function PaySteps({ status }: { status: string }) {
  const now = status === "AWAITING_TRANSFER" ? 0 : 1
  return (
    <StageCard>
      <Tracker label="خطوات الدفع" orientation="vertical" steps={S.pendingPayment.steps.map((label, i) => ({ label, state: i < now ? "done" : i === now ? "current" : "todo" }))} />
    </StageCard>
  )
}

const needText = (n: { leads: number; ai: number; research: number }) =>
  [n.leads ? `${formatNumber(n.leads)} عميل` : null, n.ai ? `${formatNumber(n.ai)} رسالة أولى` : null, n.research ? `${formatNumber(n.research)} قراية موقع` : null].filter(Boolean).join(" و")

/** Where «كمّل الدفع» goes: the open order, else checkout prefilled with this plan + its package. */
export function planReadyHref(state: Pick<PlanReadyState, "plan" | "order">): string {
  if (state.order) return `/dashboard/billing/${state.order.id}`
  const qs = new URLSearchParams({ plan: state.plan.id })
  if (state.plan.packageKey) qs.set("package", state.plan.packageKey)
  return `/dashboard/credits?${qs}#buy`
}

/** Unpaid sign-up with a saved plan: plan summary as a mini receipt + order status + «كمّل الدفع». */
function PlanReadyCard({ state }: { state: PlanReadyState }) {
  const P = S.planReady
  const { plan, order } = state
  const amount = order?.amountMinor ?? plan.priceMinor
  const status = order?.status
  const pkg = plan.packageKey ? PLANS.find((p) => p.key === plan.packageKey) : null
  const pkgClients = pkg ? planCompanies(pkg) : null
  return (
    <Shell
      eyebrow={
        <span className="inline-flex flex-wrap items-center gap-2">
          {P.eyebrow}
          {status ? (
            <Badge tone={status === "NEEDS_INFO" ? "warning" : status === "PENDING_REVIEW" ? "live" : "info"} dot={status !== "PENDING_REVIEW"}>
              {status === "PENDING_REVIEW" ? <LiveDot /> : null}
              {P.order[status] ?? status}
            </Badge>
          ) : null}
        </span>
      }
      title={P.title(plan.label || plan.types.join("، "))}
      visual={
        <StageCard>
          <dl aria-label="ملخص خطتك">
            {plan.types.length ? <Row label={P.rows.types} value={plan.types.join("، ")} /> : null}
            {plan.area ? <Row label={P.rows.area} value={plan.area} /> : null}
            {pkgClients ? <Row label={P.rows.count} value={<span className="num">{formatNumber(pkgClients)}</span>} /> : null}
            {order ? <Row label={P.rows.order} value={<bdi dir="ltr" className="num">{order.reference}</bdi>} /> : null}
            {amount ? (
              <div className="mt-3 flex items-end justify-between gap-3 border-t border-dashed border-border-strong pt-3">
                <dt className="pb-1 text-sm font-semibold text-foreground">{P.rows.total}</dt>
                <dd className="num text-h1 font-bold leading-tight text-foreground">{formatEgp(amount)}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-3 text-meta text-muted-foreground">{P.terms}</p>
        </StageCard>
      }
    >
      <p>{status ? P.orderBody[status] ?? P.body : plan.packageKey ? P.body : P.bodyNoPackage}</p>
      {status === "PENDING_REVIEW" ? <p className="text-meta">{PAYMENT.noApprovalTime}</p> : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Go href={planReadyHref(state)}>{status ? P.ctaOrder[status] ?? P.cta : P.cta}</Go>
        {!order ? (
          <Link href={`/dashboard/plans/${plan.id}`} className={stageLink}>
            {P.edit}
          </Link>
        ) : null}
      </div>
    </Shell>
  )
}

function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-baseline py-1.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <span aria-hidden className="leader" />
      <dd className="min-w-0 truncate font-semibold text-foreground">{value}</dd>
    </div>
  )
}

/**
 * The single next useful action on the home dashboard (spec §12). The state
 * comes from the server (`server/dashboard/state.ts`).
 */
export function NextStepCard({ state, wallet, newCampaignForm }: { state: DashboardState; wallet: { available: number; ai: number }; newCampaignForm: ReactNode }) {
  switch (state.kind) {
    case "resume":
      return (
        <Shell
          title={PAYMENT.approvedBanner(state.label)}
          visual={
            <StageCard className="flex items-center gap-4">
              <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-success text-success-foreground">
                <Check className="size-7" strokeWidth={3} />
              </span>
              <span>
                <span className="num block text-h1 font-bold leading-tight text-foreground">{formatNumber(wallet.available)}</span>
                <span className="block text-meta text-muted-foreground">{DASHBOARD.balance.title}</span>
              </span>
            </StageCard>
          }
        >
          <p>{PAYMENT.approvedBannerBody}</p>
          <Go href={state.path}>{PAYMENT.resumeCta}</Go>
        </Shell>
      )
    case "planReady":
      return <PlanReadyCard state={state} />
    case "pendingPayment":
      return (
        <Shell
          eyebrow={
            <>
              طلب <bdi dir="ltr" className="num">{state.order.reference}</bdi>
            </>
          }
          title={S.pendingPayment.title[state.order.status] ?? S.pendingPayment.title.PENDING_REVIEW}
          visual={<PaySteps status={state.order.status} />}
        >
          <p>{S.pendingPayment.body[state.order.status] ?? S.pendingPayment.body.PENDING_REVIEW}</p>
          {state.order.status === "PENDING_REVIEW" ? <p className="text-meta">{PAYMENT.noApprovalTime}</p> : null}
          <Go href={`/dashboard/billing/${state.order.id}`}>{S.pendingPayment.cta[state.order.status] ?? S.pendingPayment.cta.PENDING_REVIEW}</Go>
        </Shell>
      )
    case "running":
      return <RunningCard state={state} />
    case "completed": {
      const c = state.campaign
      return (
        <Shell title={S.completed.title(c.label)} visual={<FirstClients jobId={c.id} />}>
          <dl className="flex flex-wrap gap-x-9 gap-y-4 pt-3">
            <StageStat value={formatNumber(state.stats.delivered)} label={S.completed.stats.delivered} />
            <StageStat value={formatNumber(state.stats.withPhone)} label={S.completed.stats.withPhone} />
            {c.ai && state.stats.aiReady > 0 ? <StageStat value={formatNumber(state.stats.aiReady)} label={S.completed.stats.ai} /> : null}
          </dl>
          <p>{state.stats.saved > 0 ? S.completed.nextSaved : S.completed.next}</p>
          <Go href={`/dashboard/results/${c.id}`}>{S.completed.cta}</Go>
        </Shell>
      )
    }
    case "insufficient": {
      const c = state.campaign
      const href = `/dashboard/credits?${new URLSearchParams({
        leads: String(state.gap.leads),
        ai: String(state.gap.ai),
        research: String(state.gap.research),
        returnTo: c.repeatHref,
        campaign: c.label,
      })}#buy`
      const have = [`${formatNumber(wallet.available)} عميل`, state.need.ai ? `${formatNumber(wallet.ai)} رسالة أولى` : null].filter(Boolean).join(" و")
      return (
        <Shell
          title={S.insufficient.title}
          visual={
            <StageCard>
              <dl>
                <Row label={S.insufficient.rows.need} value={<span className="num">{formatNumber(c.requestedCount)}</span>} />
                <Row label={S.insufficient.rows.have} value={<span className="num">{formatNumber(wallet.available)}</span>} />
              </dl>
              <p className="mt-3 border-t border-dashed border-border-strong pt-3 text-sm font-semibold text-foreground">
                {state.recommended ? S.insufficient.recommended(state.recommended.name, formatEgp(state.recommended.priceMinor)) : S.insufficient.none}
              </p>
            </StageCard>
          }
        >
          <p>{S.insufficient.body(`${c.label} (${formatNumber(c.requestedCount)} عميل)`, needText(state.need), have)}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Go href={href}>{S.insufficient.cta}</Go>
            {wallet.available > 0 ? (
              <Link href="/dashboard/campaigns/new" className={stageLink}>
                {S.insufficient.secondary}
              </Link>
            ) : null}
          </div>
        </Shell>
      )
    }
    case "creditsReady":
      return (
        <Shell title={S.creditsReady.title}>
          <p>
            {S.creditsReady.body} {S.creditsReady.enables(formatNumber(state.companies), state.withAi ? formatNumber(state.withAi) : null)}
          </p>
          <StageCard className="max-w-[44rem]">{newCampaignForm}</StageCard>
        </Shell>
      )
    case "newUser": {
      // No plan, no balance, no free preview → build the free plan first (/start: who + where, 2 screens).
      const planFirst = state.href.startsWith("/start")
      const N = DASHBOARD.home.noPlan
      return (
        <Shell title={planFirst ? N.title : S.newUser.title} visual={<ListPreview />}>
          <p>{planFirst ? N.body : state.trialRemaining > 0 ? S.newUser.bodyTrial(formatNumber(state.trialRemaining)) : S.newUser.body}</p>
          <Go href={state.href}>{planFirst ? N.cta : S.newUser.cta}</Go>
        </Shell>
      )
    }
  }
}

/** A campaign in progress: the live count and its real stages. */
export function RunningCard({ state, action, title }: { state: Extract<DashboardState, { kind: "running" }>; /** The campaign page already shows the name: say what is happening instead. */ title?: string; /** Replaces the «افتح الحملة» button (campaign page). */ action?: ReactNode }) {
  const c = state.campaign
  return (
    <Shell
      eyebrow={<span className="inline-flex items-center gap-2"><LiveDot /> {DASHBOARD.home.live}</span>}
      title={title ?? S.running.title(c.label)}
      visual={
        <StageCard>
          <p className="flex items-baseline gap-2">
            <span className="num text-price font-bold text-foreground">{formatNumber(c.fulfilledCount)}</span>
            <span className="text-sm text-muted-foreground">
              من <span className="num">{formatNumber(c.requestedCount)}</span> عميل
            </span>
          </p>
          <div className="mb-4 mt-3">
            <ProgressBar value={c.fulfilledCount} max={Math.max(1, c.requestedCount)} label="العملاء اللي وصلوك من المطلوب" />
          </div>
          <CampaignStages stage={state.stage} ai={c.ai} />
        </StageCard>
      }
    >
      {title ? null : (
        <p className="font-semibold text-white" aria-live="polite">
          {state.stage === "queued" ? DASHBOARD.stages.QUEUED : state.stage === "ai" ? DASHBOARD.stages.AI : DASHBOARD.stages.RUNNING}
        </p>
      )}
      <p>
        <span>{S.running.progress(formatNumber(c.fulfilledCount), formatNumber(c.requestedCount))}</span>
        {c.duplicateCount > 0 ? ` · ${S.running.duplicates(formatNumber(c.duplicateCount))}` : ""}. {S.running.leaveHint}
      </p>
      {action ?? <Go href={`/dashboard/results/${c.id}`}>{S.running.cta}</Go>}
    </Shell>
  )
}

/** What the first list will look like: grey placeholders, labelled, never invented names. */
function ListPreview() {
  return (
    <StageCard>
      <p className="text-meta text-muted-foreground">{S.newUser.preview}</p>
      <ul aria-hidden className="mt-1 divide-y">
        {[62, 48, 70].map((w) => (
          <li key={w} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-3 rounded-full bg-muted" style={{ width: `${w}%` }} />
              <span className="block h-2.5 w-2/5 rounded-full bg-muted" />
            </span>
            <span className="grid size-11 place-items-center rounded-xl bg-success-soft text-success-ink"><MessageCircle className="size-5" /></span>
            <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary"><Phone className="size-5" /></span>
          </li>
        ))}
      </ul>
    </StageCard>
  )
}
