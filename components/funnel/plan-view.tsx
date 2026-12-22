"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Copy, FileText, MapPin, Pencil, RefreshCcw, ShieldCheck } from "lucide-react"
import { PLAN } from "@/content/copy"
import { api, ApiError } from "@/lib/client/api"
import { track } from "@/lib/client/track"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ActionBar } from "@/components/kit/action-bar"
import { Receipt, ReceiptRow, ReceiptTotal } from "@/components/kit/receipt"
import { PayMarks } from "@/components/brand/pay-marks"
import { CoverageStatement, type Coverage } from "./coverage-statement"
import { FounderLink } from "./founder-link"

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
  packageKey?: string | null
}

/** A package as the reveal shows it (built on the server from content/plans.ts). */
export interface RevealPackage {
  key: string
  name: string
  priceEgp: number
  clients: number
  highlighted: boolean
  tagline: string
  replacement: boolean
}

const R = PLAN.reveal
const K = R.pick
const SHOWN = new Set<PublicPlan["status"]>(["READY", "PAYMENT_PENDING", "PAID", "GENERATING", "COMPLETED"])
const num = (n: number) => new Intl.NumberFormat("en-US").format(n)

/**
 * Loading: a skeleton of the reveal at its real size, one honest line. No staged
 * «بنحلل خدمتك…» theatre — the plan may be a template, and the line says what
 * actually happens (who fits; the clients themselves come with the campaign).
 */
function PlanLoading() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10" aria-busy="true">
      <div className="min-w-0 space-y-6">
        <section aria-live="polite">
          <Badge tone="info">{PLAN.loading.busy}</Badge>
          <h1 className="mt-3 font-display text-h1 font-bold text-foreground">{PLAN.loading.title}</h1>
          <p className="mt-2 max-w-[34rem] text-body text-muted-foreground">{PLAN.loading.note}</p>
        </section>
        <div className="overflow-hidden rounded-xl border bg-card shadow-card">
          <div className="border-b bg-canvas px-5 py-4">
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="space-y-3 px-5 py-5">
            <Skeleton className="h-12 w-44" />
            <Skeleton className="h-3.5 w-3/5" />
            <Skeleton className="mt-4 h-2.5 w-full rounded-full" />
          </div>
          <ul className="divide-y border-t">
            {[0, 1, 2].map((i) => (
              <li key={i} className="space-y-2 px-5 py-3.5">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-1/4" />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="hidden space-y-3 lg:block">
        <Skeleton className="h-6 w-32" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  )
}

/** One block of the plan details card. */
function Block({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("px-5 py-5 sm:px-6", className)}>
      <h3 className="text-meta font-semibold text-muted-foreground">{title}</h3>
      <div className="mt-2.5">{children}</div>
    </div>
  )
}

/** Package choice (radio cards) → the chosen package as a raised receipt, the action, payment marks and the refund seal. */
function PackageReceipt({
  packages,
  selected,
  suggestedKey,
  onSelect,
  onGo,
  going,
  signedIn,
  refundDays,
  trialHref,
}: {
  packages: RevealPackage[]
  selected: RevealPackage
  suggestedKey: string | null
  onSelect: (key: string) => void
  onGo: () => void
  going: boolean
  signedIn: boolean
  refundDays: number
  trialHref: string | null
}) {
  const unit = selected.priceEgp / selected.clients
  return (
    <section aria-labelledby="pick-title" className="space-y-5">
      <div>
        <h2 id="pick-title" className="font-display text-h3 font-bold text-foreground">
          {R.pricingTitle}
        </h2>
        <div role="radiogroup" aria-labelledby="pick-title" className="mt-3 space-y-2">
          {packages.map((p) => {
            const on = p.key === selected.key
            const tag = suggestedKey && p.key === suggestedKey ? K.suggested : !suggestedKey && p.highlighted ? K.recommended : null
            return (
              <button
                key={p.key}
                type="button"
                role="radio"
                aria-checked={on}
                data-cta="plan-package"
                data-package={p.key}
                onClick={() => onSelect(p.key)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-lg border px-4 py-3 text-start transition-[border-color,background-color,box-shadow] duration-[var(--dur-1)]",
                  on ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong bg-card hover:border-input hover:bg-canvas",
                )}
              >
                <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", on ? "border-primary bg-primary" : "border-input bg-card")}>
                  {on ? <span className="size-2 rounded-full bg-primary-foreground" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-semibold text-foreground">{p.name}</span>
                    {tag ? <Badge tone={suggestedKey ? "success" : "info"} className="h-6 px-2">{tag}</Badge> : null}
                  </span>
                  <span className="num mt-0.5 block text-meta text-muted-foreground">{K.clients(num(p.clients))}</span>
                </span>
                <span className="num shrink-0 text-base font-bold text-foreground">{K.price(num(p.priceEgp))}</span>
              </button>
            )
          })}
        </div>
      </div>

      <Receipt
        title={K.receipt(selected.name)}
        tag={selected.highlighted && !suggestedKey ? K.recommended : suggestedKey === selected.key ? K.suggested : undefined}
        featured
        footer={
          <div className="hidden md:block">
            <Button type="button" size="xl" block loading={going} onClick={onGo} data-cta="plan-cta" className="group">
              {signedIn ? K.ctaSignedIn : K.cta}
              {going ? null : <ArrowLeft className="size-[1.125rem] transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />}
            </Button>
            <p className="mt-2.5 text-center text-meta text-muted-foreground">{signedIn ? K.ctaNoteSignedIn : K.ctaNote}</p>
          </div>
        }
      >
        <ReceiptRow label={K.rows.clients} value={num(selected.clients)} />
        <ReceiptRow label={K.rows.unit} value={`${unit.toFixed(2)} ${K.currency}`} />
        <ReceiptRow label={K.rows.validity} value={<span className="font-sans">{K.rows.validityValue}</span>} />
        <ReceiptRow label={K.rows.subscription} value={<span className="font-sans">{K.rows.subscriptionValue}</span>} />
        <ReceiptTotal
          label={K.total}
          value={
            <>
              {num(selected.priceEgp)} <span className="font-sans text-base font-semibold">{K.currency}</span>
            </>
          }
          note={K.once}
        />
      </Receipt>

      {trialHref ? (
        <Link href={trialHref} data-cta="plan-free-preview" className={cn(buttonVariants({ variant: "outline", size: "lg", block: true }))}>
          {R.freePreview}
        </Link>
      ) : null}

      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-meta font-semibold text-muted-foreground">{K.payLabel}</span>
          <PayMarks size="sm" />
        </div>
        <div className="mt-4 flex items-center gap-3.5 border-t pt-4">
          <span aria-hidden className="flex size-20 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-accent text-primary">
            <span className="text-xs font-semibold">{K.seal}</span>
            <span className="num text-sm font-bold">{K.sealDays(num(refundDays))}</span>
          </span>
          <p className="text-meta text-foreground">
            {K.refund(num(refundDays))}.{" "}
            <Link href="/refund-policy" target="_blank" className="font-semibold text-primary underline-offset-4 hover:underline">
              {K.refundLink}
            </Link>
          </p>
        </div>
      </div>
      <FounderLink lead={K.ask} />
    </section>
  )
}

/**
 * The plan reveal «كشف تقديري» (WP3, Direction B). Order of the argument:
 * ① what the plan is (headline, types, area) → ② the honest coverage estimate
 * + 3 masked samples (supply before the ask) → ③ the package receipt (the
 * visitor's pick or the plan's own package, never the priciest by default)
 * with payment marks and the refund seal → ④ one action «احفظ خطتي». The plan
 * details (criteria, why, the opener) follow for whoever wants to read them.
 * Phones: the action sits in a sticky ActionBar with the chosen total.
 */
export function PlanView({
  id,
  trialAvailable,
  signedIn,
  editHref,
  pricing,
  packages,
  initialPackageKey = null,
  refundDays = 30,
}: {
  id: string
  trialAvailable: boolean
  signedIn: boolean
  editHref: string
  /** Legacy slot (the dashboard plan page): rendered under the plan when `packages` isn't given. */
  pricing?: ReactNode
  packages?: RevealPackage[]
  initialPackageKey?: string | null
  refundDays?: number
}) {
  const router = useRouter()
  const [plan, setPlan] = useState<PublicPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [coverage, setCoverage] = useState<Coverage | null>(null)
  const [coverageState, setCoverageState] = useState<"loading" | "ready" | "failed">("loading")
  const [picked, setPicked] = useState<string | null>(null)
  const [going, setGoing] = useState(false)
  const saved = useRef<string | null>(null)
  const started = useRef(false)
  const coverageStarted = useRef(false)

  const generate = useCallback(
    async (regenerate = false) => {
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
    },
    [id],
  )

  // Load once; generate only if the plan was never configured (reopening is free).
  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      try {
        const r = await api<{ plan: PublicPlan }>(`/api/plans/${id}`)
        setPlan(r.plan)
        saved.current = r.plan.packageKey ?? null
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

  const shown = !!plan && !!plan.presentation && SHOWN.has(plan.status)
  const purchased = !!plan && plan.status !== "READY"

  useEffect(() => {
    if (plan && SHOWN.has(plan.status)) track("strategy_viewed", { objective: plan.objective }, { once: `strategy_viewed:${id}` })
  }, [plan, id])

  // The coverage estimate, once the plan is shown and still unpaid (rate-limited + cached on the server).
  useEffect(() => {
    if (!shown || purchased || !packages || coverageStarted.current) return
    coverageStarted.current = true
    api<{ coverage: Coverage }>(`/api/plans/${id}?include=coverage`)
      .then((r) => {
        setCoverage(r.coverage)
        setCoverageState("ready")
      })
      .catch(() => setCoverageState("failed"))
  }, [shown, purchased, packages, id])

  const lowSupply = !!coverage && (coverage.demo || coverage.level === "none" || coverage.level === "low")
  const suggestedKey = lowSupply ? coverage?.suggestedPackageKey ?? null : null
  const list = packages ?? []
  // Default: the visitor's own pick → the plan's package → ?package= → the coverage suggestion → the recommended one. Never the priciest.
  const selectedKey = picked ?? plan?.packageKey ?? initialPackageKey ?? suggestedKey ?? list.find((p) => p.highlighted)?.key ?? list[0]?.key ?? null
  const selected = list.find((p) => p.key === selectedKey) ?? null

  useEffect(() => {
    if (!shown || purchased || !selected) return
    track("package_viewed", { placement: "plan", packageKeys: list.map((p) => p.key), recommended: selected.key }, { once: `package_viewed:plan:${id}` })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires once per plan (track once:), the package list is static
  }, [shown, purchased, selected?.key, id])

  /** Records the package on the plan (server-side `package_selected`). Never blocks the visitor for long. */
  const savePackage = useCallback(
    async (key: string) => {
      if (saved.current === key) return
      try {
        await Promise.race([api(`/api/plans/${id}`, { method: "PUT", body: { packageKey: key } }), new Promise((r) => setTimeout(r, 2500))])
        saved.current = key
      } catch {
        /* the package still travels in the URL */
      }
    },
    [id],
  )

  function choose(key: string) {
    setPicked(key)
    void savePackage(key)
  }

  async function go() {
    if (!selected || going) return
    setGoing(true)
    await savePackage(selected.key)
    const next = signedIn
      ? `/dashboard/credits?package=${encodeURIComponent(selected.key)}&plan=${id}#buy`
      : `/auth/signup?callbackUrl=${encodeURIComponent(`/start/continue?plan=${id}&package=${selected.key}`)}`
    router.push(next)
  }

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
      <div className="mx-auto max-w-[32rem] rounded-xl border bg-card p-6 text-center shadow-card sm:p-8">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-destructive-soft text-destructive-ink">
          <AlertCircle className="size-6" aria-hidden />
        </span>
        <p role="alert" className="mt-4 text-h3 font-semibold text-foreground">
          {error}
        </p>
        {error !== R.notFound ? (
          <Button size="lg" className="mt-5" onClick={() => void generate()}>
            <RefreshCcw aria-hidden /> {PLAN.loading.retry}
          </Button>
        ) : (
          <Link href="/start" className={cn(buttonVariants({ size: "lg" }), "mt-5")}>
            {PLAN.list.create}
          </Link>
        )}
      </div>
    )
  }

  if (!plan || !plan.presentation || !SHOWN.has(plan.status)) return <PlanLoading />

  const p = plan.presentation
  const withPicker = !purchased && !!packages && !!selected
  const trialHref = trialAvailable && !purchased ? (signedIn ? "/start/continue" : `/auth/signup?callbackUrl=${encodeURIComponent(`/start/continue?plan=${plan.id}`)}`) : null

  const header = (
    <section aria-labelledby="plan-title">
      <Badge tone="success">
        <CheckCircle2 aria-hidden /> {R.eyebrow}
      </Badge>
      <h1 id="plan-title" className="mt-3 font-display text-h1 font-bold text-foreground">
        {p.headline}
      </h1>
      <p className="mt-2 max-w-[40rem] text-body text-muted-foreground">{p.summary}</p>
      <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label={R.typesTitle}>
        {p.categories.length ? (
          p.categories.map((c) => (
            <li key={c.key}>
              <Badge tone="info">{c.label}</Badge>
            </li>
          ))
        ) : (
          <li>
            <Badge tone="info">{R.customTypes}</Badge>
          </li>
        )}
        <li>
          <Badge tone="outline">
            <MapPin aria-hidden /> {p.area}
          </Badge>
        </li>
      </ul>
      {!purchased ? (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <Link href={editHref} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ms-2")}>
            <Pencil aria-hidden /> {R.edit}
          </Link>
          {plan.canRegenerate ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void regenerate()} title={R.regenerateHint}>
              <RefreshCcw aria-hidden /> {R.regenerate}
            </Button>
          ) : null}
        </div>
      ) : null}

      {p.clarification && !purchased ? (
        <div className="mt-5 rounded-xl bg-info-soft p-4 ring-1 ring-inset ring-primary/15 sm:p-5">
          <p className="font-semibold text-foreground">{p.clarification.question}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.clarification.options.map((o) => (
              <Button key={o.objective} variant="outline" disabled={busy} onClick={() => void clarify(o.objective)}>
                {o.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )

  const details = (
    <section aria-labelledby="plan-details" className="overflow-hidden rounded-xl border bg-card shadow-card">
      <h2 id="plan-details" className="border-b bg-canvas px-5 py-4 font-display text-base font-bold text-foreground sm:px-6">
        {R.planTitle}
      </h2>
      <div className="divide-y">
        <Block title={R.criteriaTitle}>
          <ul className="space-y-2">
            {p.criteria.map((c) => (
              <li key={c} className="flex items-start gap-2.5 text-sm text-foreground">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-ink" aria-hidden>
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {c}
              </li>
            ))}
          </ul>
        </Block>
        <Block title={R.whyTitle}>
          <ul className="list-disc space-y-1.5 ps-5 text-sm text-muted-foreground marker:text-primary">
            {p.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Block>
        <Block title={R.openerTitle}>
          <p className="whitespace-pre-line rounded-lg bg-canvas p-4 text-sm leading-7 text-foreground ring-1 ring-inset ring-border">{p.openingMessage}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(p.openingMessage)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                } catch {
                  /* clipboard blocked */
                }
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? R.copied : R.copy}
            </Button>
            <span className="text-meta text-muted-foreground" aria-live="polite">
              {R.openerHint}
            </span>
          </div>
        </Block>
      </div>
      <p className="flex items-start gap-2 border-t border-dashed border-border-strong bg-canvas px-5 py-4 text-meta text-muted-foreground sm:px-6">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {R.honesty}
      </p>
    </section>
  )

  const purchasedCard = purchased ? (
    <div className="rounded-xl bg-success-soft p-5 ring-1 ring-inset ring-success/20">
      <p className="flex items-start gap-2 font-semibold text-success-ink">
        <FileText className="mt-0.5 size-5 shrink-0" aria-hidden />
        {plan.status === "PAYMENT_PENDING" ? R.pendingNote : plan.needsLaunch ? R.needsLaunch : R.paidNote}
      </p>
      {plan.campaignId ? (
        <Link href={`/dashboard/results/${plan.campaignId}`} className={cn(buttonVariants({ size: "lg", block: true }), "mt-4")}>
          {R.openCampaign}
        </Link>
      ) : plan.needsLaunch ? (
        <Button size="lg" block className="mt-4" loading={busy} onClick={() => void launch()}>
          {R.startCampaign}
        </Button>
      ) : null}
    </div>
  ) : null

  return (
    <div className="w-full">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10">
        <div className="min-w-0 space-y-6 motion-safe:animate-fade-up lg:col-start-1 lg:row-start-1">
          {header}
          {withPicker ? <CoverageStatement coverage={coverage} state={coverageState} /> : null}
        </div>

        <aside className="min-w-0 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label={K.title}>
          {withPicker ? (
            <PackageReceipt packages={list} selected={selected} suggestedKey={suggestedKey} onSelect={choose} onGo={() => void go()} going={going} signedIn={signedIn} refundDays={refundDays} trialHref={trialHref} />
          ) : (
            purchasedCard
          )}
          {signedIn && !purchased ? <p className="mt-3 text-meta text-muted-foreground">{R.savedNote}</p> : null}
          {error ? (
            <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-destructive-ink">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
            </p>
          ) : null}
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">{details}</div>
      </div>

      {!purchased && !packages && pricing ? (
        <section id="pricing-plans" aria-labelledby="plan-pricing" className="mt-16 scroll-mt-20">
          <h2 id="plan-pricing" className="text-center font-display text-h2 font-bold text-foreground">
            {R.pricingTitle}
          </h2>
          <div className="mt-6">{pricing}</div>
        </section>
      ) : null}

      {withPicker && selected ? (
        <ActionBar label={selected.name} value={`${num(selected.priceEgp)} ${K.currency} · ${K.clients(num(selected.clients))}`}>
          <Button type="button" size="xl" loading={going} onClick={() => void go()} data-cta="plan-cta-mobile">
            {signedIn ? K.ctaSignedIn : K.cta}
            {going ? null : <ArrowLeft className="size-[1.125rem]" aria-hidden />}
          </Button>
        </ActionBar>
      ) : null}
    </div>
  )
}
