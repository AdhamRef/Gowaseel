"use client"

import Link from "next/link"
import { ArrowLeft, Check, CircleDashed, Loader2, PartyPopper, Phone, Receipt, Rocket, Sparkles, Star, Target, Wallet } from "lucide-react"
import { DASHBOARD, PAYMENT } from "@/content/copy"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { CampaignStage, DashboardState } from "@/server/dashboard/state"
import { ExportMenu } from "./export-buttons"

const S = DASHBOARD.states

/** Real campaign stages (queued → collecting → AI → done); no percentages invented. */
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
    <ol aria-label="مراحل الحملة" className={cn("flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[0.8125rem]", className)}>
      {steps.map((s, i) => {
        const done = isDone(s.key)
        const now = isNow(s.key)
        return (
          <li key={s.key} className="flex items-center gap-2" aria-current={now ? "step" : undefined}>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium",
                done ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : now ? "border-cta/40 bg-cta/10 text-link-ink" : "border-border bg-card text-muted-foreground",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : now ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5" aria-hidden />}
              {s.label}
            </span>
            {i < steps.length - 1 ? <span aria-hidden className="h-px w-3 bg-border" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

function Shell({ icon, tone, eyebrow, title, children }: { icon: React.ReactNode; tone: "violet" | "emerald" | "amber" | "blue"; eyebrow?: string; title: string; children: React.ReactNode }) {
  const toneCls = {
    violet: "from-cta/15 border-cta/30 [&_.ns-icon]:bg-cta",
    emerald: "from-emerald-500/10 border-emerald-500/30 [&_.ns-icon]:bg-emerald-500",
    amber: "from-amber-500/10 border-amber-500/25 [&_.ns-icon]:bg-amber-600",
    blue: "from-cta/10 border-cta/25 [&_.ns-icon]:bg-cta",
  }[tone]
  return (
    <section aria-labelledby="next-step-title" className={cn("rounded-2xl border bg-card bg-gradient-to-l to-transparent p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6", toneCls)}>
      <div className="flex items-start gap-4">
        <span className="ns-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">{icon}</span>
        <div className="min-w-0 flex-1">
          {eyebrow ? <p className="text-xs font-bold text-muted-foreground">{eyebrow}</p> : null}
          <h2 id="next-step-title" className="text-lg font-bold leading-snug text-foreground sm:text-xl">
            {title}
          </h2>
          <div className="mt-2 space-y-3 text-sm leading-6 text-muted-foreground">{children}</div>
        </div>
      </div>
    </section>
  )
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/80 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon} {label}
      </p>
      <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{formatNumber(value)}</p>
    </div>
  )
}

const needText = (n: { leads: number; ai: number; research: number }) =>
  [n.leads ? `${formatNumber(n.leads)} كريدت` : null, n.ai ? `${formatNumber(n.ai)} تحليل` : null, n.research ? `${formatNumber(n.research)} بحث متعمق` : null].filter(Boolean).join(" و")

/**
 * The single next useful action on the home dashboard (spec §12). The state
 * comes from the server (`server/dashboard/state.ts`).
 */
export function NextStepCard({ state, wallet, newCampaignForm }: { state: DashboardState; wallet: { available: number; ai: number }; newCampaignForm: React.ReactNode }) {
  switch (state.kind) {
    case "resume":
      return (
        <Shell icon={<PartyPopper className="h-5 w-5" aria-hidden />} tone="emerald" title={PAYMENT.approvedBanner(state.label)}>
          <p>{PAYMENT.approvedBannerBody}</p>
          <Button asChild size="lg">
            <Link href={state.path}>
              {PAYMENT.resumeCta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
    case "pendingPayment":
      return (
        <Shell icon={<Receipt className="h-5 w-5" aria-hidden />} tone="amber" eyebrow={`طلب ${state.order.reference}`} title={S.pendingPayment.title[state.order.status] ?? S.pendingPayment.title.PENDING_REVIEW}>
          <p>{S.pendingPayment.body[state.order.status] ?? S.pendingPayment.body.PENDING_REVIEW}</p>
          {state.order.status === "PENDING_REVIEW" ? <p className="text-xs">{PAYMENT.noApprovalTime}</p> : null}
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
        <Shell icon={<Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />} tone="violet" title={S.running.title(c.label)}>
          <p className="font-medium text-foreground" aria-live="polite">
            {state.stage === "queued" ? DASHBOARD.stages.QUEUED : state.stage === "ai" ? DASHBOARD.stages.AI : DASHBOARD.stages.RUNNING}
          </p>
          <CampaignStages stage={state.stage} ai={c.ai} />
          <p>
            {S.running.progress(formatNumber(c.fulfilledCount), formatNumber(c.requestedCount))}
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
        <Shell icon={<Check className="h-5 w-5" strokeWidth={3} aria-hidden />} tone="emerald" title={S.completed.title(c.label)}>
          <p>{S.completed.body}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={<Target className="h-3.5 w-3.5" aria-hidden />} value={state.stats.delivered} label={S.completed.stats.delivered} />
            <Stat icon={<Phone className="h-3.5 w-3.5" aria-hidden />} value={state.stats.withPhone} label={S.completed.stats.withPhone} />
            {c.ai ? <Stat icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />} value={state.stats.aiReady} label={S.completed.stats.ai} /> : null}
            <Stat icon={<Star className="h-3.5 w-3.5" aria-hidden />} value={state.stats.saved} label={S.completed.stats.saved} />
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
      const returnTo = { path: c.repeatHref, label: c.label }
      const href = `/dashboard/credits?${new URLSearchParams({
        leads: String(state.gap.leads),
        ai: String(state.gap.ai),
        research: String(state.gap.research),
        returnTo: returnTo.path,
        campaign: returnTo.label,
      })}#buy`
      const have = [`${formatNumber(wallet.available)} كريدت`, state.need.ai ? `${formatNumber(wallet.ai)} تحليل` : null].filter(Boolean).join(" و")
      return (
        <Shell icon={<Wallet className="h-5 w-5" aria-hidden />} tone="amber" title={S.insufficient.title}>
          <p>{S.insufficient.body(`${c.label} (${formatNumber(c.requestedCount)} شركة)`, needText(state.need), have)}</p>
          <p className="font-medium text-foreground">{state.recommended ? S.insufficient.recommended(state.recommended.name, formatEgp(state.recommended.priceMinor)) : S.insufficient.none}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={href}>
                {S.insufficient.cta} <ArrowLeft aria-hidden />
              </Link>
            </Button>
            {wallet.available > 0 ? (
              <Link href="/dashboard/campaigns/new" className="text-sm font-semibold text-foreground underline-offset-2 hover:underline">
                {S.insufficient.secondary}
              </Link>
            ) : null}
          </div>
        </Shell>
      )
    }
    case "creditsReady":
      return (
        <Shell icon={<Rocket className="h-5 w-5" aria-hidden />} tone="blue" title={S.creditsReady.title}>
          <p>
            {S.creditsReady.body} {S.creditsReady.enables(formatNumber(state.companies), state.withAi ? formatNumber(state.withAi) : null)}
          </p>
          {newCampaignForm}
        </Shell>
      )
    case "newUser":
      return (
        <Shell icon={<Rocket className="h-5 w-5" aria-hidden />} tone="violet" title={S.newUser.title}>
          <p>{state.trialRemaining > 0 ? S.newUser.bodyTrial(formatNumber(state.trialRemaining)) : S.newUser.body}</p>
          <Button asChild size="lg">
            <Link href={state.href}>
              {S.newUser.cta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </Shell>
      )
  }
}
