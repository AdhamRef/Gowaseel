"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowDown, Check, CheckCircle2, Copy, Loader2, MapPin, MessageSquareText, Pencil, RefreshCcw, ShieldCheck, Sparkles, Target } from "lucide-react"
import { PLAN } from "@/content/copy"
import { api, ApiError } from "@/lib/client/api"
import { track } from "@/lib/client/track"
import { cn } from "@/lib/utils"

/** Mirrors server/plans/presentation.ts PublicPlan (presentation only — never the private config). */
interface PublicPlan {
  id: string
  status: "DRAFT" | "CONFIGURING" | "READY" | "PAYMENT_PENDING" | "PAID" | "GENERATING" | "COMPLETED" | "FAILED" | "CANCELED"
  objective: "best_fit" | "digital_growth" | "established" | "broad_reach"
  presentation: {
    headline: string
    summary: string
    reasons: string[]
    criteria: string[]
    openingMessage: string
    categories: { key: string; label: string }[]
    area: string
    clarification?: { kind: string; question: string; options: { objective: PublicPlan["objective"]; label: string }[] } | null
  } | null
  canRegenerate: boolean
  campaignId: string | null
  needsLaunch: boolean
}

const R = PLAN.reveal
const SHOWN = new Set<PublicPlan["status"]>(["READY", "PAYMENT_PENDING", "PAID", "GENERATING", "COMPLETED"])

/**
 * Real loading state for the one configuration request. The stages describe
 * what the request does; they advance while it runs and never claim results
 * (no counts, no percentages). With reduced motion nothing animates.
 */
function PlanLoading() {
  const [stage, setStage] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setStage((s) => Math.min(s + 1, PLAN.loading.stages.length - 1)), 1400)
    return () => clearInterval(t)
  }, [])
  return (
    <section aria-live="polite" aria-busy="true" className="mx-auto w-full max-w-xl py-10 text-center">
      <span className="relative mx-auto flex h-16 w-16 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-2xl bg-cta/15 motion-safe:animate-ping" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-mint-tint text-mint-ink ring-1 ring-mint/25 shadow-[0_0_40px_-10px_rgba(22,211,202,0.5)]">
          <Sparkles className="h-7 w-7" aria-hidden />
        </span>
      </span>
      <h1 className="mt-6 text-2xl font-black text-mk-ink">{PLAN.loading.title}</h1>
      <ol className="mx-auto mt-6 max-w-sm space-y-3 text-start">
        {PLAN.loading.stages.map((s, i) => (
          <li key={s} className={cn("flex items-center gap-3 rounded-xl px-4 py-3 text-[0.9375rem] transition-all duration-500", i < stage ? "bg-emerald-500/10 text-emerald-200" : i === stage ? "bg-cta/15 font-semibold text-[#C7D6FF] ring-1 ring-cta/30" : "text-muted-foreground")}>
            {i < stage ? <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> : i === stage ? <Loader2 className="h-5 w-5 shrink-0 motion-safe:animate-spin" aria-hidden /> : <span className="h-5 w-5 shrink-0 rounded-full border-2 border-border" aria-hidden />}
            {s}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted-foreground">{PLAN.loading.note}</p>
    </section>
  )
}

function Card({ icon, title, children, className }: { icon: ReactNode; title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[20px] bg-card p-5 shadow-mk-card ring-1 ring-white/[0.07] sm:p-6", className)}>
      <h2 className="flex items-center gap-2 text-sm font-bold text-mk-body">
        <span className="text-link [&>svg]:h-4 [&>svg]:w-4" aria-hidden>
          {icon}
        </span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function PlanView({ id, trialAvailable, signedIn, editHref, pricing }: { id: string; trialAvailable: boolean; signedIn: boolean; editHref: string; pricing: ReactNode }) {
  const [plan, setPlan] = useState<PublicPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const started = useRef(false)

  const generate = useCallback(async (regenerate = false) => {
    setError(null)
    track("ai_configuration_started", { placement: regenerate ? "regenerate" : "start" })
    try {
      const r = await api<{ plan: PublicPlan }>(`/api/plans/${id}/generate`, { body: { regenerate } })
      setPlan(r.plan)
      if (r.plan.status === "READY") track("ai_configuration_completed", { objective: r.plan.objective })
    } catch (e) {
      track("ai_configuration_failed", {})
      setError(e instanceof ApiError ? e.message : PLAN.loading.failed)
    }
  }, [id])

  // Load once; generate only if the plan was never configured (reopening is free).
  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      try {
        const r = await api<{ plan: PublicPlan }>(`/api/plans/${id}`)
        setPlan(r.plan)
        if (r.plan.status === "DRAFT" || r.plan.status === "FAILED") await generate()
      } catch (e) {
        setError(e instanceof ApiError && e.status === 404 ? R.notFound : PLAN.loading.failed)
      }
    })()
  }, [id, generate])

  // Another tab/click is generating: poll (cheap GET, never another AI call).
  useEffect(() => {
    if (plan?.status !== "CONFIGURING") return
    const t = setTimeout(async () => {
      try {
        setPlan((await api<{ plan: PublicPlan }>(`/api/plans/${id}`)).plan)
      } catch {
        /* keep polling */
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [plan, id])

  useEffect(() => {
    if (plan && SHOWN.has(plan.status)) track("strategy_viewed", { objective: plan.objective }, { once: `strategy_viewed:${id}` })
  }, [plan, id])

  async function clarify(objective: PublicPlan["objective"]) {
    setBusy(true)
    try {
      setPlan((await api<{ plan: PublicPlan }>(`/api/plans/${id}/clarify`, { body: { objective } })).plan)
      track("targeting_objective_selected", { objective, placement: "clarification" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : PLAN.loading.failed)
    } finally {
      setBusy(false)
    }
  }

  async function launch() {
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ jobId: string }>(`/api/plans/${id}/launch`, { body: {} })
      setPlan((p) => (p ? { ...p, status: "GENERATING", campaignId: r.jobId, needsLaunch: false } : p))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : PLAN.loading.failed)
    } finally {
      setBusy(false)
    }
  }

  async function regenerate() {
    setBusy(true)
    setPlan((p) => (p ? { ...p, status: "CONFIGURING", presentation: null } : p))
    await generate(true)
    setBusy(false)
  }

  if (error && !plan?.presentation) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <p role="alert" className="text-lg font-semibold text-mk-ink">
          {error}
        </p>
        {error !== R.notFound ? (
          <button type="button" onClick={() => void generate()} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-cta px-5 font-bold text-white hover:bg-cta-hover">
            <RefreshCcw className="h-4 w-4" aria-hidden /> {PLAN.loading.retry}
          </button>
        ) : (
          <Link href="/start" className="mt-5 inline-flex h-11 items-center rounded-xl bg-cta px-5 font-bold text-white hover:bg-cta-hover">
            {PLAN.list.create}
          </Link>
        )}
      </div>
    )
  }

  if (!plan || !plan.presentation || !SHOWN.has(plan.status)) return <PlanLoading />

  const p = plan.presentation
  const purchased = plan.status !== "READY"

  return (
    <div className="w-full">
      <section aria-labelledby="plan-title" className="mx-auto max-w-4xl motion-safe:animate-fade-up">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-mint-tint px-3 py-1 text-xs font-bold text-mint-ink ring-1 ring-mint/25">
          <Sparkles className="h-3.5 w-3.5 text-mint" aria-hidden /> {R.eyebrow}
        </p>
        <h1 id="plan-title" className="mt-4 text-[1.75rem] font-black leading-tight text-mk-ink sm:text-4xl">
          {p.headline}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-mk-ink/80 sm:text-lg">{p.summary}</p>

        {p.clarification && !purchased ? (
          <div className="mt-6 rounded-2xl border border-cta/30 bg-cta/10 p-4 sm:p-5">
            <p className="font-bold text-mk-ink">{p.clarification.question}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.clarification.options.map((o) => (
                <button key={o.objective} type="button" disabled={busy} onClick={() => void clarify(o.objective)} className="inline-flex h-10 items-center rounded-xl bg-card px-4 text-sm font-bold text-[#C7D6FF] ring-1 ring-cta/40 hover:bg-cta/15 disabled:opacity-60">
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card icon={<Target />} title={R.typesTitle}>
            <ul className="flex flex-wrap gap-2">
              {p.categories.length ? (
                p.categories.map((c) => (
                  <li key={c.key} className="rounded-full bg-cta/15 px-3.5 py-1.5 text-sm font-bold text-[#C7D6FF] ring-1 ring-cta/30">
                    {c.label}
                  </li>
                ))
              ) : (
                <li className="text-sm font-semibold text-mk-body">{R.customTypes}</li>
              )}
            </ul>
          </Card>
          <Card icon={<MapPin />} title={R.areaTitle}>
            <p className="text-lg font-bold text-mk-ink">{p.area}</p>
          </Card>
          <Card icon={<ShieldCheck />} title={R.criteriaTitle}>
            <ul className="space-y-2.5">
              {p.criteria.map((c) => (
                <li key={c} className="flex items-start gap-2.5 text-[0.9375rem] font-semibold text-mk-ink">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint/15 text-mint-ink ring-1 ring-mint/30" aria-hidden>
                    <Check className="h-3 w-3" strokeWidth={3.5} />
                  </span>
                  {c}
                </li>
              ))}
            </ul>
          </Card>
          <Card icon={<Sparkles />} title={R.whyTitle}>
            <ul className="list-disc space-y-1.5 ps-5 text-[0.9375rem] leading-7 text-mk-body marker:text-link">
              {p.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Card>
          <Card icon={<MessageSquareText />} title={R.openerTitle} className="md:col-span-2">
            <p className="whitespace-pre-line rounded-xl bg-[#0A1229] p-4 text-[0.9375rem] leading-8 text-mk-ink ring-1 ring-white/[0.07]">{p.openingMessage}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(p.openingMessage)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 2000)
                  } catch {
                    /* clipboard blocked */
                  }
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold bg-white/[0.05] text-[#C7D6FF] ring-1 ring-white/[0.12] hover:bg-white/[0.09]"
              >
                {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {copied ? R.copied : R.copy}
              </button>
              <span className="text-xs text-mk-muted">{R.openerHint}</span>
            </div>
          </Card>
        </div>

        <p className="mt-5 text-sm leading-7 text-mk-muted">{R.honesty}</p>

        {purchased ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl bg-emerald-500/10 px-4 py-3 ring-1 ring-emerald-500/20">
            <p className="flex-1 font-semibold text-emerald-200">{plan.status === "PAYMENT_PENDING" ? R.pendingNote : plan.needsLaunch ? R.needsLaunch : R.paidNote}</p>
            {plan.campaignId ? (
              <Link href={`/dashboard/results/${plan.campaignId}`} className="inline-flex h-10 items-center rounded-lg bg-cta px-4 text-sm font-bold text-white hover:bg-cta-hover">
                {R.openCampaign}
              </Link>
            ) : plan.needsLaunch ? (
              <button type="button" disabled={busy} onClick={() => void launch()} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-cta px-4 text-sm font-bold text-white hover:bg-cta-hover disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null} {R.startCampaign}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a href="#pricing-plans" className="inline-flex h-12 items-center gap-2 rounded-xl bg-cta px-6 text-base font-black text-white shadow-[0_12px_32px_-12px_rgba(59,103,214,0.85)] hover:bg-cta-hover">
              {R.toPricing} <ArrowDown className="h-4 w-4" aria-hidden />
            </a>
            {trialAvailable ? (
              <Link href={signedIn ? "/start/continue" : `/auth/signup?callbackUrl=${encodeURIComponent(`/start/continue?plan=${plan.id}`)}`} className="inline-flex h-12 items-center rounded-xl px-5 font-bold bg-white/[0.05] text-[#C7D6FF] ring-1 ring-white/[0.12] hover:bg-white/[0.09]">
                {R.freePreview}
              </Link>
            ) : null}
            <Link href={editHref} className="inline-flex h-12 items-center gap-1.5 rounded-xl px-4 font-semibold text-mk-body hover:bg-white/[0.06] hover:text-mk-ink">
              <Pencil className="h-4 w-4" aria-hidden /> {R.edit}
            </Link>
            {plan.canRegenerate ? (
              <button type="button" disabled={busy} onClick={() => void regenerate()} title={R.regenerateHint} className="inline-flex h-12 items-center gap-1.5 rounded-xl px-4 font-semibold text-mk-body hover:bg-white/[0.06] hover:text-mk-ink disabled:opacity-60">
                <RefreshCcw className="h-4 w-4" aria-hidden /> {R.regenerate}
              </button>
            ) : null}
          </div>
        )}
        {signedIn && !purchased ? <p className="mt-3 text-xs text-mk-muted">{R.savedNote}</p> : null}
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-300">
            {error}
          </p>
        ) : null}
      </section>

      {purchased ? null : (
        <section id="pricing-plans" aria-labelledby="plan-pricing" className="mt-16 scroll-mt-20">
          <h2 id="plan-pricing" className="mx-auto max-w-4xl text-center text-2xl font-black text-mk-ink sm:text-3xl">
            {R.pricingTitle}
          </h2>
          <div className="mx-auto mt-4 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-sm">
            {p.categories.slice(0, 4).map((c) => (
              <span key={c.key} className="rounded-full bg-cta/15 px-3 py-1 font-semibold text-[#C7D6FF] ring-1 ring-cta/30">
                {c.label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-3 py-1 font-semibold text-mk-body ring-1 ring-white/[0.1]">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {p.area}
            </span>
          </div>
          <div className="mt-6">{pricing}</div>
        </section>
      )}
    </div>
  )
}
