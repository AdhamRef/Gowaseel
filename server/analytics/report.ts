import { prisma } from "../db"
import { FUNNEL_EVENTS, type FunnelEvent } from "./events"
import { EXPERIMENTS, type ExperimentKey } from "@/lib/experiments"

/**
 * Admin funnel report (spec §15) from the first-party event store. Steps are
 * counted in ACTORS (a user, or an anonymous visitor before signup — the
 * anonymous history is stitched to the user at signup). Revenue counts
 * approved payments only (payment_approved), never proof uploads.
 */
export const FUNNEL_STEPS: FunnelEvent[] = [
  "landing_page_view",
  "onboarding_started",
  "campaign_configured",
  // Phase 1: the plan reveal and the package pick replace the dead trial-preview step.
  "strategy_viewed",
  "package_selected",
  "registration_completed",
  "payment_started",
  "payment_proof_submitted",
  "payment_approved",
  "first_campaign_completed",
  "lead_status_changed",
  "first_export_completed",
  "repeat_purchase_completed",
]

/** The spec's KPI ratios (from → to), in actors. */
export const KPI_PAIRS: { key: string; from: FunnelEvent; to: FunnelEvent }[] = [
  { key: "landingToOnboarding", from: "landing_page_view", to: "onboarding_started" },
  { key: "onboardingToConfigured", from: "onboarding_started", to: "campaign_configured" },
  { key: "strategyToRegistration", from: "strategy_viewed", to: "registration_completed" },
  { key: "strategyToApproved", from: "strategy_viewed", to: "payment_approved" },
  { key: "proofToApproved", from: "payment_proof_submitted", to: "payment_approved" },
  { key: "registrationToPayment", from: "registration_completed", to: "payment_started" },
  { key: "paymentToApproved", from: "payment_started", to: "payment_approved" },
  { key: "approvedToFirstCampaign", from: "payment_approved", to: "first_campaign_completed" },
  { key: "approvedToActivated", from: "payment_approved", to: "lead_status_changed" },
]

/** Below this many approved customers per arm, results are flagged as a tiny sample. */
export const MIN_SAMPLE = 30

export interface FunnelQuery {
  from: Date
  to: Date
  source?: string | null
  experiment?: { key: ExperimentKey; variant: string } | null
}

interface Row {
  id: string
  name: string
  userId: string | null
  anonymousId: string | null
  props: unknown
  utm: unknown
  variants: unknown
}

const actorOf = (r: Row) => r.userId ?? (r.anonymousId ? `a:${r.anonymousId}` : `e:${r.id}`)
const sourceOf = (r: Row) => ((r.utm ?? {}) as { source?: string | null }).source ?? "direct"
const variantOf = (r: Row, k: ExperimentKey) => ((r.variants ?? {}) as Record<string, string | undefined>)[k] ?? null
const amountOf = (r: Row) => Number(((r.props ?? {}) as { amountMinor?: number }).amountMinor ?? 0) || 0
const ratio = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 1000 : null)

function summarize(rows: Row[]) {
  const actors = new Map<string, Set<string>>()
  const counts = new Map<string, number>()
  for (const r of rows) {
    counts.set(r.name, (counts.get(r.name) ?? 0) + 1)
    if (!actors.has(r.name)) actors.set(r.name, new Set())
    actors.get(r.name)!.add(actorOf(r))
  }
  const a = (n: FunnelEvent) => actors.get(n)?.size ?? 0
  const approved = rows.filter((r) => r.name === "payment_approved")
  const approvedCustomers = new Set(approved.map(actorOf)).size
  const revenueMinor = approved.reduce((s, r) => s + amountOf(r), 0)
  const repeatCustomers = new Set(rows.filter((r) => r.name === "repeat_purchase_completed").map(actorOf)).size
  return { actors: a, counts, approvedCustomers, revenueMinor, repeatCustomers }
}

export async function funnelReport(q: FunnelQuery) {
  const rows: Row[] = await prisma.analyticsEvent.findMany({
    where: { createdAt: { gte: q.from, lt: q.to } },
    select: { id: true, name: true, userId: true, anonymousId: true, props: true, utm: true, variants: true },
    take: 250_000,
  })
  const filtered = rows.filter(
    (r) => (!q.source || sourceOf(r) === q.source) && (!q.experiment || variantOf(r, q.experiment.key) === q.experiment.variant),
  )
  const s = summarize(filtered)

  const first = s.actors(FUNNEL_STEPS[0])
  const steps = FUNNEL_STEPS.map((name, i) => {
    const actors = s.actors(name)
    const prev = i > 0 ? s.actors(FUNNEL_STEPS[i - 1]) : null
    return {
      name,
      actors,
      events: s.counts.get(name) ?? 0,
      fromPrevious: prev === null ? null : ratio(actors, prev),
      dropOff: prev === null || prev === 0 ? null : Math.max(0, prev - actors),
      fromFirst: ratio(actors, first),
    }
  })
  const events = Object.fromEntries(FUNNEL_EVENTS.map((n) => [n, { events: s.counts.get(n) ?? 0, actors: s.actors(n) }])) as Record<FunnelEvent, { events: number; actors: number }>
  const kpis = Object.fromEntries(KPI_PAIRS.map((p) => [p.key, { from: s.actors(p.from), to: s.actors(p.to), rate: ratio(s.actors(p.to), s.actors(p.from)) }]))

  const spend = await prisma.adSpend.findMany({
    where: { day: { gte: q.from, lt: q.to }, ...(q.source ? { source: { in: [q.source] } } : {}) },
    select: { amountMinor: true },
  })
  const adSpendMinor = spend.reduce((t, x) => t + x.amountMinor, 0)

  // Breakdowns (always over the date range, ignoring the active filter of the same kind).
  const sources = [...new Set(rows.map(sourceOf))].sort()
  const bySource = sources.map((src) => {
    const sub = summarize(rows.filter((r) => sourceOf(r) === src && (!q.experiment || variantOf(r, q.experiment.key) === q.experiment.variant)))
    return {
      source: src,
      landing: sub.actors("landing_page_view"),
      registrations: sub.actors("registration_completed"),
      paymentsStarted: sub.actors("payment_started"),
      approvedCustomers: sub.approvedCustomers,
      revenueMinor: sub.revenueMinor,
    }
  })
  const byVariant = (Object.keys(EXPERIMENTS) as ExperimentKey[]).flatMap((k) =>
    (EXPERIMENTS[k] as readonly string[]).map((v) => {
      const sub = summarize(rows.filter((r) => variantOf(r, k) === v && (!q.source || sourceOf(r) === q.source)))
      return {
        experiment: k,
        variant: v,
        landing: sub.actors("landing_page_view"),
        ctaClicks: sub.actors("primary_cta_click"),
        registrations: sub.actors("registration_completed"),
        approvedCustomers: sub.approvedCustomers,
        revenueMinor: sub.revenueMinor,
        conversion: ratio(sub.approvedCustomers, sub.actors("landing_page_view")),
        smallSample: sub.approvedCustomers < MIN_SAMPLE,
      }
    }),
  )

  return {
    range: { from: q.from.toISOString(), to: q.to.toISOString() },
    filter: { source: q.source ?? null, experiment: q.experiment ?? null },
    steps,
    events,
    kpis,
    money: {
      revenueMinor: s.revenueMinor,
      approvedCustomers: s.approvedCustomers,
      revenuePerCustomerMinor: s.approvedCustomers ? Math.round(s.revenueMinor / s.approvedCustomers) : null,
      repeatCustomers: s.repeatCustomers,
      repeatRate: ratio(s.repeatCustomers, s.approvedCustomers),
      adSpendMinor,
      costPerApprovedCustomerMinor: s.approvedCustomers ? Math.round(adSpendMinor / s.approvedCustomers) : null,
    },
    bySource,
    byVariant,
    sources,
    truncated: rows.length >= 250_000,
  }
}

export type FunnelReport = Awaited<ReturnType<typeof funnelReport>>
