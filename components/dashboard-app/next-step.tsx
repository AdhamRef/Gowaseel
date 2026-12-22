"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Check, CircleDashed, Loader2, Phone, Receipt, Rocket, Sparkles, Star, Target, Users, Wallet } from "lucide-react"
import { DASHBOARD, PAYMENT } from "@/content/copy"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { PLANS, planCompanies } from "@/content/plans"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LiveDot } from "@/components/kit/status-badge"
import { TONE_SOFT } from "@/components/kit/status"
import { cn } from "@/lib/utils"
import type { CampaignStage, DashboardState, PlanReadyState } from "@/server/dashboard/state"
import { ExportMenu } from "./export-buttons"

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
            {i < steps.length - 1 ? <span aria-hidden className={cn("h-0.5 w-3 rounded-full", done ? "bg-success" : "bg-border-strong")} /> : null}
          </li>
        )
      })}
    </ol>
  )
}

type ShellTone = "info" | "success" | "warning"
const ICON_TILE: Record<ShellTone, string> = {
  info: "bg-accent text-primary",
  success: "bg-success-soft text-success-ink",
  warning: "bg-warning-soft text-warning-ink",
}

/** The next-step card: white paper, one icon tile, a title, body and ONE primary action. */
function Shell({ icon, tone, eyebrow, title, children, aside }: { icon: ReactNode; tone: ShellTone; eyebrow?: ReactNode; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby="next-step-title" className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
      <div className={cn("grid gap-5", aside && "lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8")}>
        <div className="flex min-w-0 items-start gap-4">
          <span className={cn("hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex [&_svg]:size-6", ICON_TILE[tone])}>{icon}</span>
          <div className="min-w-0 flex-1">
            {eyebrow ? <p className="text-meta font-medium text-muted-foreground">{eyebrow}</p> : null}
            <h2 id="next-step-title" className="mt-0.5 font-display text-h3 font-semibold text-foreground">
              {title}
            </h2>
            <div className="mt-2 space-y-4 text-sm text-muted-foreground">{children}</div>
          </div>
        </div>
        {aside}
      </div>
    </section>
  )
}

function Stat({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-lg bg-canvas p-3 ring-1 ring-inset ring-border">
      <p className="flex items-center gap-1.5 text-meta text-muted-foreground [&_svg]:size-4">
        {icon} {label}
      </p>
      <p className="num mt-1 text-h3 font-semibold text-foreground">{formatNumber(value)}</p>
    </div>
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
  const href = planReadyHref(state)
  const amount = order?.amountMinor ?? plan.priceMinor
  const status = order?.status
  const pkg = plan.packageKey ? PLANS.find((p) => p.key === plan.packageKey) : null
  const pkgClients = pkg ? planCompanies(pkg) : null
  return (
    <Shell
      icon={<Target aria-hidden />}
      tone={status === "NEEDS_INFO" ? "warning" : "info"}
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
      aside={
        <dl className="perforated self-start rounded-xl bg-canvas p-5 ring-1 ring-inset ring-border" aria-label="ملخص خطتك">
          {plan.types.length ? <Row label={P.rows.types} value={plan.types.join("، ")} /> : null}
          {plan.area ? <Row label={P.rows.area} value={plan.area} /> : null}
          {pkgClients ? <Row label={P.rows.count} value={<span className="num">{formatNumber(pkgClients)}</span>} /> : null}
          {order ? <Row label={P.rows.order} value={<bdi dir="ltr" className="num">{order.reference}</bdi>} /> : null}
          {amount ? (
            <div className="mt-3 flex items-end justify-between gap-3 border-t border-dashed border-border-strong pt-3">
              <dt className="pb-1 text-sm font-semibold text-foreground">{P.rows.total}</dt>
              <dd className="num text-kpi font-semibold text-foreground">{formatEgp(amount)}</dd>
            </div>
          ) : null}
        </dl>
      }
    >
      <p>{status ? P.orderBody[status] ?? P.body : plan.packageKey ? P.body : P.bodyNoPackage}</p>
      {status === "PENDING_REVIEW" ? <p className="text-meta">{PAYMENT.noApprovalTime}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button asChild size="lg">
          <Link href={href}>
            {status ? P.ctaOrder[status] ?? P.cta : P.cta} <ArrowLeft aria-hidden />
          </Link>
        </Button>
        {!order ? (
          <Link href={`/dashboard/plans/${plan.id}`} className="inline-flex h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
            {P.edit}
          </Link>
        ) : null}
      </div>
      <p className="text-meta text-subtle-foreground">{P.terms}</p>
    </Shell>
  )
}

function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-baseline py-1 text-sm">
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
        <Shell icon={<Check strokeWidth={2.5} aria-hidden />} tone="success" title={PAYMENT.approvedBanner(state.label)}>
          <p>{PAYMENT.approvedBannerBody}</p>
          <Button asChild size="lg">
            <Link href={state.path}>
              {PAYMENT.resumeCta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
    case "planReady":
      return <PlanReadyCard state={state} />
    case "pendingPayment":
      return (
        <Shell
          icon={<Receipt aria-hidden />}
          tone="warning"
          eyebrow={
            <>
              طلب <bdi dir="ltr" className="num">{state.order.reference}</bdi>
            </>
          }
          title={S.pendingPayment.title[state.order.status] ?? S.pendingPayment.title.PENDING_REVIEW}
        >
          <p>{S.pendingPayment.body[state.order.status] ?? S.pendingPayment.body.PENDING_REVIEW}</p>
          {state.order.status === "PENDING_REVIEW" ? <p className="text-meta">{PAYMENT.noApprovalTime}</p> : null}
          <Button asChild size="lg">
            <Link href={`/dashboard/billing/${state.order.id}`}>
              {S.pendingPayment.cta[state.order.status] ?? S.pendingPayment.cta.PENDING_REVIEW} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
    case "running": {
      const c = state.campaign
      return (
        <Shell icon={<Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />} tone="info" eyebrow={<span className="inline-flex items-center gap-2"><LiveDot /> {DASHBOARD.home.live}</span>} title={S.running.title(c.label)}>
          <p className="font-medium text-foreground" aria-live="polite">
            {state.stage === "queued" ? DASHBOARD.stages.QUEUED : state.stage === "ai" ? DASHBOARD.stages.AI : DASHBOARD.stages.RUNNING}
          </p>
          <CampaignStages stage={state.stage} ai={c.ai} />
          <p>
            <span className="num">{S.running.progress(formatNumber(c.fulfilledCount), formatNumber(c.requestedCount))}</span>
            {c.duplicateCount > 0 ? ` · ${S.running.duplicates(formatNumber(c.duplicateCount))}` : ""}. {S.running.leaveHint}
          </p>
          <Button asChild size="lg">
            <Link href={`/dashboard/results/${c.id}`}>
              {S.running.cta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
    }
    case "completed": {
      const c = state.campaign
      return (
        <Shell icon={<Check strokeWidth={2.5} aria-hidden />} tone="success" title={S.completed.title(c.label)}>
          <p>{S.completed.body}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={<Users aria-hidden />} value={state.stats.delivered} label={S.completed.stats.delivered} />
            <Stat icon={<Phone aria-hidden />} value={state.stats.withPhone} label={S.completed.stats.withPhone} />
            {c.ai ? <Stat icon={<Sparkles aria-hidden />} value={state.stats.aiReady} label={S.completed.stats.ai} /> : null}
            <Stat icon={<Star aria-hidden />} value={state.stats.saved} label={S.completed.stats.saved} />
          </div>
          <p className="text-foreground">{state.stats.saved > 0 ? S.completed.nextSaved : S.completed.next}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="lg">
              <Link href={`/dashboard/results/${c.id}`}>
                {S.completed.cta} <ArrowLeft aria-hidden />
              </Link>
            </Button>
            {c.mode === "PAID" ? <ExportMenu endpoint={`/api/search/jobs/${c.id}/export`} /> : null}
          </div>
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
        <Shell icon={<Wallet aria-hidden />} tone="warning" title={S.insufficient.title}>
          <p>{S.insufficient.body(`${c.label} (${formatNumber(c.requestedCount)} عميل)`, needText(state.need), have)}</p>
          <p className="font-medium text-foreground">{state.recommended ? S.insufficient.recommended(state.recommended.name, formatEgp(state.recommended.priceMinor)) : S.insufficient.none}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Button asChild size="lg">
              <Link href={href}>
                {S.insufficient.cta} <ArrowLeft aria-hidden />
              </Link>
            </Button>
            {wallet.available > 0 ? (
              <Link href="/dashboard/campaigns/new" className="inline-flex h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
                {S.insufficient.secondary}
              </Link>
            ) : null}
          </div>
        </Shell>
      )
    }
    case "creditsReady":
      return (
        <Shell icon={<Rocket aria-hidden />} tone="info" title={S.creditsReady.title}>
          <p>
            {S.creditsReady.body} {S.creditsReady.enables(formatNumber(state.companies), state.withAi ? formatNumber(state.withAi) : null)}
          </p>
          {newCampaignForm}
        </Shell>
      )
    case "newUser": {
      // No plan, no balance, no free preview → build the free plan first (/start: who + where, 2 screens).
      const planFirst = state.href.startsWith("/start")
      const N = DASHBOARD.home.noPlan
      return (
        <Shell icon={<Rocket aria-hidden />} tone="info" title={planFirst ? N.title : S.newUser.title}>
          <p>{planFirst ? N.body : state.trialRemaining > 0 ? S.newUser.bodyTrial(formatNumber(state.trialRemaining)) : S.newUser.body}</p>
          <Button asChild size="lg">
            <Link href={state.href}>
              {planFirst ? N.cta : S.newUser.cta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
    }
  }
}
