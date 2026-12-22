"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Clock, RotateCcw, UserCheck } from "lucide-react"
import { OFFER, type Plan } from "@/content/plans"
import { HOME, PRICING } from "@/content/copy"
import { PayMarks } from "@/components/brand/pay-marks"
import { buttonVariants } from "@/components/ui/button"
import { track } from "@/lib/client/track"
import { cn } from "@/components/public/cn"

const num = (n: number) => new Intl.NumberFormat("en-US").format(n)
const R = PRICING.receipt

/** Clients a plan gives on this table right now (offer quantity while it is live). */
function shownCompanies(plan: Plan, offerOn: boolean) {
  return offerOn && plan.offerCompanies != null ? plan.offerCompanies : plan.regularCompanies
}

function planHref(plan: Plan, signedIn: boolean) {
  return signedIn ? `/dashboard/credits?package=${encodeURIComponent(plan.key)}#buy` : `/start?package=${encodeURIComponent(plan.key)}`
}

const planLabel = (plan: Plan, offerOn: boolean, companies: number) =>
  (offerOn && plan.offerCompanies != null ? plan.cta.label : (plan.cta.afterOffer ?? plan.cta.label)).replace("{n}", num(companies))

/** One plan: how many clients, how much, one button, what's extra. */
function SimplePlan({ plan, offerOn, aiAvailable, exportOn, signedIn, baseUnit, placement }: { plan: Plan; offerOn: boolean; aiAvailable: boolean; exportOn: boolean; signedIn: boolean; baseUnit: number | null; placement: string }) {
  const P = HOME.pricing
  const hot = plan.highlighted
  const companies = shownCompanies(plan, offerOn)
  const unit = plan.priceEgp / companies
  const saving = hot && baseUnit ? Math.round((1 - unit / baseUnit) * 100) : 0
  const bonus = offerOn && plan.offerCompanies != null ? plan.offerCompanies - plan.regularCompanies : 0
  const soft = hot ? "text-white/85" : "text-muted-foreground"
  const features = [
    ...(plan.includes ? [plan.includes.replace(/، وكمان:$/, "")] : []),
    ...(aiAvailable && plan.aiPerCompany && !plan.includes ? [`رسالة أولى جاهزة لكل عميل`] : []),
    ...(aiAvailable && plan.deepResearchShare > 0 ? [`قراية الموقع الرسمي لـ${num(Math.floor(companies * plan.deepResearchShare))} عميل`] : []),
    ...plan.features.filter((f) => typeof f === "string" || exportOn).map((f) => (typeof f === "string" ? f : f.text)),
  ]
  return (
    <article className={cn("relative flex h-full flex-col rounded-3xl p-6 sm:p-8", hot ? "plan-stage shadow-xl lg:py-12" : "border bg-card shadow-card")}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h3 className="font-display text-h3 font-bold">{plan.name}</h3>
        {hot && plan.badge ? <span className="rounded-full bg-white px-3 text-xs font-bold leading-7 text-primary">{plan.badge}</span> : null}
      </div>
      <p className={cn("mt-1 text-meta", soft)}>{PRICING.goals[plan.key] ?? plan.tagline}</p>
      <p className="mt-6 flex items-baseline gap-2">
        <span className="num text-[2.75rem] font-bold leading-none sm:text-5xl">{num(companies)}</span>
        <span className="text-lg font-semibold">{P.clients}</span>
      </p>
      {bonus > 0 ? <p className={cn("mt-3 rounded-lg px-3 py-1.5 text-xs font-semibold leading-5", hot ? "bg-white/15 text-white" : "bg-success-soft text-success-ink")}>{OFFER.bonusLine(num(bonus))}. {P.after(num(plan.regularCompanies))}</p> : null}
      <p className={cn("mt-5 flex items-baseline gap-2 border-t pt-5", hot && "border-white/20")}>
        <span className="num text-3xl font-bold leading-none">{num(plan.priceEgp)}</span>
        <span className="font-semibold">{R.currency}</span>
        <span className={cn("text-meta", soft)}>{R.once}</span>
      </p>
      <p className={cn("mt-2 text-meta", soft)}>
        {P.unit(unit.toFixed(2))}
        {saving >= 10 ? <strong className="block font-semibold text-white">{P.save(String(saving))}</strong> : null}
      </p>
      <Link
        href={planHref(plan, signedIn)}
        onClick={() => track("package_selected", { packageKey: plan.key, placement, recommended: "none" })}
        className={cn(buttonVariants({ size: "xl", block: true, variant: "outline" }), "group mt-6", hot && "border-transparent bg-white text-primary shadow-xl hover:bg-accent focus-visible:outline-white")}
      >
        {planLabel(plan, offerOn, companies)}
        <ArrowLeft className="size-5 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
      </Link>
      {signedIn ? null : <p className={cn("mt-2.5 text-center text-meta", soft)}>{P.planFirst}</p>}
      <ul className="mt-6 space-y-2.5">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm">
            <Check className={cn("mt-1 size-4 shrink-0", hot ? "text-white" : "text-success")} strokeWidth={2.75} aria-hidden />
            {f}
          </li>
        ))}
      </ul>
    </article>
  )
}

/**
 * The Gomexo pricing table (homepage and /pricing): three simple cards, the three
 * doubts about a wallet transfer, and the payment method. Plans, prices and copy
 * come from content/plans.ts.
 */
export function PricingTable({
  plans,
  offerOn,
  aiAvailable,
  exportOn = true,
  signedIn,
  refundDays,
  placement = "pricing",
}: {
  plans: Plan[]
  offerOn: boolean
  aiAvailable: boolean
  /** Excel export is live (gates the Excel feature lines). */
  exportOn?: boolean
  signedIn: boolean
  refundDays: number
  /** Where the cards are shown (analytics only). */
  placement?: "home" | "pricing"
}) {
  // package_viewed = the cards were actually seen (not just mounted further down the page).
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fire = () => track("package_viewed", { placement, packageKeys: plans.map((p) => p.key), recommended: "none" }, { once: "package_viewed:pricing-table" })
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
  }, [plans, placement])

  const base = plans[0]
  const baseUnit = base ? base.priceEgp / shownCompanies(base, offerOn) : null
  const P = HOME.pricing
  return (
    <div ref={ref} dir="rtl" className="relative">
      <ul className="mx-auto mt-10 grid max-w-[70rem] grid-cols-1 gap-5 md:mt-14 lg:grid-cols-3 lg:gap-6">
        {plans.map((p) => (
          <li key={p.key} className={cn("min-w-0", p.highlighted && "order-first lg:order-none lg:-my-5")}>
            <SimplePlan plan={p} offerOn={offerOn} aiAvailable={aiAvailable} exportOn={exportOn} signedIn={signedIn} baseUnit={baseUnit} placement={placement} />
          </li>
        ))}
      </ul>
      {/* What the number means and how payment works: visible, never only in an FAQ. */}
      <div className="mx-auto mt-8 flex max-w-[50rem] flex-col items-center gap-6 text-center lg:mt-14 text-meta text-muted-foreground">
        <ul className="grid w-full gap-3 text-start sm:grid-cols-3 sm:gap-5">
          {[{ I: UserCheck, t: P.safe.owner }, { I: Clock, t: P.safe.review }, { I: RotateCcw, t: P.safe.refund(num(refundDays)) }].map(({ I, t }) => (
            <li key={t} className="flex items-center gap-3 text-foreground sm:flex-col sm:text-center">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-primary">
                <I className="size-5" strokeWidth={1.75} />
              </span>
              {t}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {P.pay} <PayMarks size="sm" />
        </div>
      </div>
    </div>
  )
}
