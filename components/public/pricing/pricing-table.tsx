"use client"

import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Check, FileText, Info, Layers, ShieldCheck, Smartphone, Users } from "lucide-react"
import { BILLING_NOTE, CTA_NOTE, GUARANTEE, OFFER, TRUST, type Plan } from "@/content/plans"
import { PRICING } from "@/content/copy"
import { PayMarks } from "@/components/brand/pay-marks"
import { Receipt, ReceiptRow, ReceiptTotal } from "@/components/kit/receipt"
import { buttonVariants } from "@/components/ui/button"
import { track } from "@/lib/client/track"
import { cn } from "@/components/public/cn"

const num = (n: number) => new Intl.NumberFormat("en-US").format(n)
const R = PRICING.receipt

export interface PricingStats {
  /** Real, active companies in the database (null = unknown). */
  databaseCompanies: number | null
  /** Distinct customers with an approved payment. */
  customers: number | null
}

function Feature({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
      <span className="text-sm text-foreground">{children}</span>
    </li>
  )
}

/** Clients a plan gives on this table right now (offer quantity while it is live). */
function shownCompanies(plan: Plan, offerOn: boolean, doubled: boolean) {
  return offerOn && plan.offerCompanies != null && doubled ? plan.offerCompanies : plan.regularCompanies
}

/**
 * One plan as a receipt (Direction B motif 4): the client balance as the headline
 * number, then label ····· value lines (clients, price per client, validity, no
 * subscription), the total, the action and what's included. Never animated.
 */
function PlanCard({ plan, doubled, offerOn, aiAvailable, exportOn, signedIn, planId, note = true, baseUnit = null }: { plan: Plan; doubled: boolean; offerOn: boolean; aiAvailable: boolean; exportOn: boolean; signedIn: boolean; planId?: string | null; note?: boolean; baseUnit?: number | null }) {
  const hasOffer = offerOn && plan.offerCompanies != null
  const companies = shownCompanies(plan, offerOn, doubled)
  const unit = plan.priceEgp / companies
  // The recommended card states its real saving per client against the entry plan (computed, never typed in).
  const saving = plan.highlighted && baseUnit ? Math.round((1 - unit / baseUnit) * 100) : 0
  const goal = PRICING.goals[plan.key] ?? plan.tagline
  // With a saved audience plan, checkout carries it so the paid campaign runs exactly that plan.
  const href = planId
    ? signedIn
      ? `/dashboard/credits?package=${encodeURIComponent(plan.key)}&plan=${planId}#buy`
      : `/auth/signup?callbackUrl=${encodeURIComponent(`/start/continue?plan=${planId}&package=${plan.key}`)}`
    : signedIn
      ? `/dashboard/credits?package=${encodeURIComponent(plan.key)}#buy`
      : "/start"
  const label = (hasOffer ? plan.cta.label : (plan.cta.afterOffer ?? plan.cta.label)).replace("{n}", num(companies))

  return (
    <Receipt
      title={R.title(plan.name)}
      tag={plan.highlighted ? plan.badge : undefined}
      featured={plan.highlighted}
      className="h-full [&>section]:flex [&>section]:h-full [&>section]:flex-col"
      footer={
        <>
          <Link
            href={href}
            onClick={() => track("package_selected", { packageKey: plan.key, placement: "pricing", recommended: "none" })}
            className={cn(buttonVariants({ size: "lg", block: true, variant: plan.highlighted ? "default" : "outline" }), "group")}
          >
            {label}
            <ArrowLeft className="size-4 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
          </Link>
          {note ? <p className="mt-2.5 text-center text-meta text-muted-foreground">{CTA_NOTE}</p> : null}
          <div className="mt-6 border-t pt-5">
            {plan.includes ? <p className="mb-3 text-meta font-semibold text-muted-foreground">{plan.includes}</p> : null}
            <ul className="space-y-2.5">
              {plan.includes ? null : <Feature>{`رصيد ${num(companies)} عميل ببيانات التواصل المتاحة`}</Feature>}
              {aiAvailable && plan.aiPerCompany && !plan.includes ? <Feature>{`فكرة بيع ورسالة أولى جاهزة لكل عميل من الـ${num(companies)}`}</Feature> : null}
              {aiAvailable && plan.deepResearchShare > 0 ? <Feature>{`قراية الموقع الرسمي لـ${num(Math.floor(companies * plan.deepResearchShare))} عميل، عشان الرسالة تبقى عن شغله`}</Feature> : null}
              {plan.features
                .filter((f) => typeof f === "string" || exportOn)
                .map((f) => {
                  const text = typeof f === "string" ? f : f.text
                  return <Feature key={text}>{text}</Feature>
                })}
            </ul>
          </div>
        </>
      }
    >
      <div className="-mt-1 mb-3">
        <dt className="sr-only">{R.clients}</dt>
        <dd>
          <p className="flex items-baseline gap-2">
            <span className={cn("num text-kpi font-bold", plan.highlighted ? "text-primary" : "text-foreground")}>{num(companies)}</span>
            <span className="text-lg font-semibold text-foreground">عميل</span>
          </p>
          <p className="mt-1.5 min-h-10 text-meta text-muted-foreground">{goal}</p>
          {hasOffer && doubled ? (
            <p className="mt-2 inline-flex flex-wrap items-center gap-x-1.5 rounded-md bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-ink">
              {OFFER.bonusLine(num(plan.offerCompanies! - plan.regularCompanies))}
            </p>
          ) : null}
        </dd>
      </div>
      <ReceiptRow label={R.unit} value={R.unitValue(unit.toFixed(2))} />
      <ReceiptRow label={R.validity} value={R.validityValue} />
      <ReceiptRow label={R.subscription} value={R.subscriptionValue} />
      {saving >= 10 ? <ReceiptRow label="التوفير في سعر العميل" value={<span className="text-success-ink">{`${saving}%`}</span>} /> : null}
      <ReceiptTotal label={R.total} value={<>{num(plan.priceEgp)} <span className="text-base font-semibold">{R.currency}</span></>} note={hasOffer && doubled ? `${R.once} · ${OFFER.afterLine(num(plan.regularCompanies))}` : R.once} />
    </Receipt>
  )
}

/** The payment strip: the method (text marks, no official logos), the order number, manual review and the refund seal. */
function PaymentStrip({ refundDays, seal }: { refundDays: number; seal: boolean }) {
  const s = PRICING.strip
  return (
    <div className="mx-auto mt-10 flex max-w-[60rem] flex-col gap-5 rounded-xl border bg-card p-5 shadow-card sm:p-6 md:flex-row md:items-center md:gap-8">
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-meta font-semibold text-muted-foreground">{s.label}</span>
          <PayMarks />
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-meta text-foreground">
          <li className="inline-flex items-center gap-1.5">
            <FileText className="size-4 text-primary" aria-hidden /> {s.reference}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-primary" aria-hidden /> {s.review}
          </li>
        </ul>
      </div>
      {seal ? (
        <div className="flex items-center gap-4 border-t pt-5 md:max-w-[24rem] md:border-s md:border-t-0 md:ps-8 md:pt-0">
          <span aria-hidden className="relative isolate flex size-[4.5rem] shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-accent text-primary">
           
            <span className="text-xs font-semibold">{s.sealTop}</span>
            <span className="num text-sm font-bold">{s.sealDays(num(refundDays))}</span>
          </span>
          <p className="text-meta text-foreground">
            {GUARANTEE.title(num(refundDays))}.{" "}
            <Link href="/refund-policy" className="font-semibold text-primary underline-offset-4 hover:underline">
              {s.refundLink}
            </Link>
          </p>
        </div>
      ) : null}
    </div>
  )
}

/**
 * The Gomexo pricing table: three receipts (the recommended one raised with the
 * security stripe), what the number means, and the payment strip. Plans, prices
 * and copy come from content/plans.ts; trust numbers are live (thresholds in TRUST).
 */
export function PricingTable({
  plans,
  offerOn,
  aiAvailable,
  exportOn = true,
  signedIn,
  stats,
  refundDays,
  planId = null,
  compact = false,
  hideGuarantee = false,
  paymentNote = null,
}: {
  plans: Plan[]
  offerOn: boolean
  aiAvailable: boolean
  /** Excel export is live (gates the Excel feature lines). */
  exportOn?: boolean
  signedIn: boolean
  stats: PricingStats
  refundDays: number
  /** The audience plan this pricing is shown for (reveal page). */
  planId?: string | null
  /** Landing page: cards, billing note and payment strip only (no trust bar). */
  compact?: boolean
  /** The page already shows the refund seal elsewhere. */
  hideGuarantee?: boolean
  /** One line about how payment works (only when checkout is live). */
  paymentNote?: string | null
}) {
  // Offer quantities always show while the offer is live (OFFER.endsAt).
  const doubled = true
  // package_viewed = the cards were actually seen (not just mounted further down the page).
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fire = () => track("package_viewed", { placement: compact ? "home" : "pricing", packageKeys: plans.map((p) => p.key), recommended: "none" }, { once: "package_viewed:pricing-table" })
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") {
      fire()
      return
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        fire()
        io.disconnect()
      }
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [plans, compact])

  const base = plans[0]
  const baseUnit = base ? base.priceEgp / shownCompanies(base, offerOn, doubled) : null
  const db = stats.databaseCompanies != null && stats.databaseCompanies >= TRUST.minDatabaseShown ? num(stats.databaseCompanies) : null
  const customers = stats.customers != null && stats.customers >= TRUST.minCustomersShown ? num(stats.customers) : null

  return (
    <div ref={ref} dir="rtl" className="relative">
      <ul className="mx-auto mt-10 grid max-w-[68rem] grid-cols-1 items-stretch gap-6 lg:grid-cols-3 lg:items-end">
        {plans.map((p) => (
          <li key={p.key} className={cn("min-w-0", p.highlighted && "order-first lg:order-none lg:-translate-y-3")}>
            <PlanCard plan={p} doubled={doubled} offerOn={offerOn} aiAvailable={aiAvailable} exportOn={exportOn} signedIn={signedIn} planId={planId} note={!hideGuarantee} baseUnit={baseUnit} />
          </li>
        ))}
      </ul>

      {/* What the number means — visible, never only in an FAQ. */}
      <p className="mx-auto mt-8 flex max-w-[60rem] items-start gap-2.5 text-body text-muted-foreground">
        <Info className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          <strong className="font-semibold text-foreground">{BILLING_NOTE.title}</strong> {BILLING_NOTE.body}
        </span>
      </p>
      {paymentNote ? (
        <p className="mx-auto mt-2 flex max-w-[60rem] items-start gap-2.5 text-meta text-muted-foreground">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {paymentNote}
        </p>
      ) : null}

      <PaymentStrip refundDays={refundDays} seal={!hideGuarantee} />

      {compact ? null : (
        <section aria-label="ليه تثق في جوميكسو" className="mx-auto mt-12 max-w-[60rem] border-y py-6">
          {customers || db ? (
            <p className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-center font-semibold text-foreground">
              {customers ? (
                <span className="flex items-center gap-2">
                  <Users className="size-5 text-primary" aria-hidden /> {TRUST.customersLine(customers)}
                </span>
              ) : null}
              {db ? (
                <span className="flex items-center gap-2">
                  <Layers className="size-5 text-primary" aria-hidden /> {TRUST.databaseLine(db)}
                </span>
              ) : null}
            </p>
          ) : null}
          {TRUST.logos.length ? (
            <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 opacity-60 grayscale">
              {TRUST.logos.map((l) => (
                <li key={l.src}>
                  <img src={l.src} alt={l.alt} className="h-8 w-auto" loading="lazy" />
                </li>
              ))}
            </ul>
          ) : null}
          <ul className={cn("flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-meta text-foreground", (customers || db || TRUST.logos.length) && "mt-5")}>
            {TRUST.points.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-success" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
