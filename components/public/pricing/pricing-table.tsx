"use client"

import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Contact, Info, Layers, Search, ShieldCheck, Smartphone, Sparkles, TrendingUp, Users } from "lucide-react"
import { BILLING_NOTE, CTA_NOTE, GUARANTEE, LIBRARY_STRIP, OFFER, TRUST, type Plan } from "@/content/plans"
import { track } from "@/lib/client/track"
import { cn } from "@/lib/utils"

const num = (n: number) => new Intl.NumberFormat("en-US").format(n)

export interface PricingStats {
  /** Real, active companies in the database (null = unknown). */
  databaseCompanies: number | null
  /** Distinct customers with an approved payment. */
  customers: number | null
}

function Feature({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100" aria-hidden>
        <Check className="h-3 w-3" strokeWidth={3.5} />
      </span>
      <span className="text-[0.9375rem] font-semibold leading-6 text-[#101827]">{children}</span>
    </li>
  )
}

function PlanCard({ plan, doubled, offerOn, aiAvailable, exportOn, signedIn, planId, note = true }: { plan: Plan; doubled: boolean; offerOn: boolean; aiAvailable: boolean; exportOn: boolean; signedIn: boolean; planId?: string | null; note?: boolean }) {
  const hasOffer = offerOn && plan.offerCompanies != null
  const companies = hasOffer && doubled ? plan.offerCompanies! : plan.regularCompanies
  // With a saved audience plan, checkout carries it so the paid campaign runs exactly that plan.
  const href = planId
    ? signedIn
      ? `/dashboard/credits?package=${encodeURIComponent(plan.key)}&plan=${planId}#buy`
      : `/auth/signup?callbackUrl=${encodeURIComponent(`/start/continue?plan=${planId}&package=${plan.key}`)}`
    : signedIn
      ? `/dashboard/credits?package=${encodeURIComponent(plan.key)}#buy`
      : "/start"
  const firstLine =
    hasOffer && doubled ? (
      <>
        رصيد {num(plan.offerCompanies!)} عميل بدل {num(plan.regularCompanies)} {OFFER.samePrice()}
      </>
    ) : (
      <>رصيد {num(companies)} عميل ببيانات التواصل المتاحة</>
    )

  const card = (
    <article
      aria-label={plan.name}
      className={cn(
        "relative flex h-full flex-col rounded-[24px] p-7 sm:p-8",
        plan.highlighted
          ? "bg-white shadow-[0_24px_48px_-20px_rgba(16,24,39,0.22)] ring-2 ring-cta"
          : "bg-white/75 shadow-2xl shadow-black/5 ring-1 ring-black/[0.06] backdrop-blur-xl",
      )}
    >
      {plan.highlighted && plan.badge ? (
        <p className="absolute inset-x-0 -top-4 z-10 mx-auto flex w-fit items-center gap-1.5 rounded-full bg-cta px-4 py-1.5 text-[0.8125rem] font-black text-white shadow-sm ring-4 ring-white">
          <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden />
          {plan.badge}
        </p>
      ) : null}

      <h3 className="text-lg font-bold text-[#101827]">{plan.name}</h3>
      <p className="mt-1.5 min-h-12 text-sm leading-6 text-[#64748B]">{plan.tagline}</p>

      {/* Headline number: the company balance the plan gives (see BILLING_NOTE). */}
      <div className="mt-2">
        <p className="flex items-baseline gap-2.5">
          <span className={cn("text-5xl font-black leading-none tracking-tight tabular-nums sm:text-6xl", hasOffer && doubled ? "text-emerald-600" : "text-[#101827]")}>{num(companies)}</span>
          <span className="text-lg font-bold text-[#101827]">عميل</span>
        </p>
        {hasOffer && doubled ? (
          <p className="mt-2 text-sm text-[#94A3B8]">
            بدل <s className="font-semibold tabular-nums decoration-[#94A3B8]">{num(plan.regularCompanies)} عميل</s>
          </p>
        ) : null}
      </div>

      {/* Price: secondary. */}
      <p className="mt-3 flex items-baseline gap-1.5 text-[#64748B]">
        <span className="text-2xl font-black tabular-nums text-[#101827]">{num(plan.priceEgp)}</span>
        <span className="text-sm font-semibold">جنيه</span>
        <span className="text-sm text-[#94A3B8]">/ مرة واحدة</span>
      </p>

      <Link
        href={href}
        onClick={() => track("package_selected", { packageKey: plan.key, placement: "pricing", recommended: "none" })}
        className={cn(
          "group mt-7 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-black transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-cta/50 active:translate-y-0",
          plan.cta.style === "primary"
            ? "bg-cta text-white shadow-[0_8px_18px_-8px_rgba(16,24,39,0.35)] hover:bg-cta-hover"
            : "bg-[#EEF2FA] text-[#2B4FB5] ring-1 ring-[#D6E0F5] hover:bg-[#E2E9F8]",
        )}
      >
        {(hasOffer ? plan.cta.label : (plan.cta.afterOffer ?? plan.cta.label)).replace("{n}", num(companies))}
        <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" aria-hidden />
      </Link>
      {note ? (
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-xs text-[#64748B]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> {CTA_NOTE}
        </p>
      ) : null}

      <div className="mt-7 border-t border-[#EEF2F6] pt-6">
        {plan.includes ? (
          <p className="mb-5 flex items-center gap-2.5 rounded-xl bg-[#F4F7FB] px-3.5 py-2.5 text-sm font-bold text-[#101827] ring-1 ring-[#E6ECF5]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#101827] text-[#16D3CA]" aria-hidden>
              <Layers className="h-3.5 w-3.5" />
            </span>
            {plan.includes}
          </p>
        ) : null}
      </div>
      <ul className="flex-1 space-y-3.5">
        <Feature>{firstLine}</Feature>
        {aiAvailable && plan.aiPerCompany ? <Feature>{num(companies)} تحليل ذكاء اصطناعي + رسالة بداية لكل عميل</Feature> : null}
        {aiAvailable && plan.deepResearchShare > 0 ? <Feature>{num(Math.floor(companies * plan.deepResearchShare))} بحث متعمق في مواقع العملاء</Feature> : null}
        {plan.features
          .filter((f) => typeof f === "string" || exportOn)
          .map((f) => {
            const text = typeof f === "string" ? f : f.text
            return <Feature key={text}>{text}</Feature>
          })}
      </ul>
    </article>
  )

  if (!plan.highlighted) return <div className="h-full transition-all duration-300 hover:-translate-y-2">{card}</div>
  return (
    <div className="relative h-full transition-all duration-300 hover:-translate-y-2 lg:scale-105">
      {card}
    </div>
  )
}

const STRIP_ICON = { search: Search, growth: TrendingUp, contacts: Contact } as const

/**
 * The Gomexo pricing table. Plans, prices and copy come from content/plans.ts;
 * the countdown targets the real OFFER.endsAt, and the trust numbers are live.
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
  /** Landing page: cards, billing note and refund only (no library strip / trust bar). */
  compact?: boolean
  /** The landing trust band already shows the refund promise. */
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

  const db = stats.databaseCompanies != null && stats.databaseCompanies >= TRUST.minDatabaseShown ? num(stats.databaseCompanies) : null
  const customers = stats.customers != null && stats.customers >= TRUST.minCustomersShown ? num(stats.customers) : null

  return (
    <div ref={ref} dir="rtl" className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 -z-10 mx-auto h-[36rem] max-w-5xl bg-[radial-gradient(50%_50%_at_50%_40%,rgba(79,125,243,0.10),transparent_70%)]" />

      <ul className="mx-auto mt-6 grid max-w-6xl grid-cols-1 items-stretch gap-8 lg:grid-cols-3 lg:gap-6">
        {plans.map((p) => (
          <li key={p.key} className={cn("min-w-0", p.highlighted && "order-first lg:order-none")}>
            <PlanCard plan={p} doubled={doubled} offerOn={offerOn} aiAvailable={aiAvailable} exportOn={exportOn} signedIn={signedIn} planId={planId} note={!hideGuarantee} />
          </li>
        ))}
      </ul>

      {/* What the number means — visible, never only in an FAQ. */}
      <div className="mx-auto mt-10 max-w-3xl rounded-2xl bg-[#F4F7FB] px-5 py-4 ring-1 ring-[#E6ECF5]">
        <p className="flex items-start gap-2.5 text-[0.9375rem] leading-7 text-[#101827]">
          <Info className="mt-1 h-4 w-4 shrink-0 text-[#3B67D6]" aria-hidden />
          <span>
            <strong className="font-bold">{BILLING_NOTE.title}</strong> {BILLING_NOTE.body}
          </span>
        </p>
        {paymentNote ? (
          <p className="mt-2 flex items-start gap-2.5 text-sm leading-6 text-[#475569]">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#3B67D6]" aria-hidden />
            {paymentNote}
          </p>
        ) : null}
      </div>

      {/* Guarantee */}
      {hideGuarantee ? null : (
      <div className="mx-auto mt-6 flex max-w-3xl flex-col items-center gap-4 rounded-[24px] bg-white/75 p-6 text-center shadow-2xl shadow-black/5 ring-1 ring-black/[0.06] backdrop-blur-xl sm:flex-row sm:text-start">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
          <ShieldCheck className="h-7 w-7" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-black text-[#101827]">{GUARANTEE.title(num(refundDays))}</p>
          <p className="mt-1 text-sm leading-6 text-[#64748B]">
            {GUARANTEE.body}{" "}
            <Link href="/refund-policy" className="font-semibold text-[#2B4FB5] underline-offset-4 hover:underline">
              سياسة الاسترجاع
            </Link>
          </p>
        </div>
      </div>
      )}

      {compact ? null : (
        <>
          {/* Library strip */}
          <section aria-labelledby="library-strip" className="mx-auto mt-20 max-w-6xl">
            <h2 id="library-strip" className="text-center text-2xl font-black text-[#101827] sm:text-3xl">
              {LIBRARY_STRIP.title}
            </h2>
            <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {LIBRARY_STRIP.items.map((it) => {
                const Icon = STRIP_ICON[it.icon as keyof typeof STRIP_ICON]
                return (
                  <li key={it.title} className="rounded-[24px] bg-white/75 p-6 shadow-2xl shadow-black/5 ring-1 ring-black/[0.06] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#101827] text-[#16D3CA]">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="mt-4 text-base font-bold text-[#101827]">{it.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-[#64748B]">{it.body}</p>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Trust bar — live numbers only */}
          <section aria-label="ليه تثق في جوميكسو" className="mx-auto mt-16 max-w-6xl border-y border-[#E2E8F0] py-8">
            {customers || db ? (
              <p className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-center text-base font-bold text-[#101827]">
                {customers ? (
                  <span className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-[#3B67D6]" aria-hidden /> {TRUST.customersLine(customers)}
                  </span>
                ) : null}
                {db ? (
                  <span className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-[#3B67D6]" aria-hidden /> {TRUST.databaseLine(db)}
                  </span>
                ) : null}
              </p>
            ) : null}
            {TRUST.logos.length ? (
              <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 opacity-70 grayscale">
                {TRUST.logos.map((l) => (
                  <li key={l.src}><img src={l.src} alt={l.alt} className="h-8 w-auto" loading="lazy" /></li>
                ))}
              </ul>
            ) : null}
            <ul className={cn("flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-[#475569]", (customers || db || TRUST.logos.length) && "mt-6")}>
              {TRUST.points.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
