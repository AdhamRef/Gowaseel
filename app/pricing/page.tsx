import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Brain, Building2, Check, Coins, FileSpreadsheet, Library, Minus, Receipt, RefreshCcw, Search, ShieldCheck, Smartphone, Upload, UserCheck } from "lucide-react"
import { PublicShell } from "@/components/public/sections"
import { BRAND, FAQ, PRICING } from "@/content/copy"
import { PLAN_FAQ, PLANS } from "@/content/plans"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { FaqSection } from "@/components/public/home/faq-section"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { PRIMARY_CTA, Section, SectionHead } from "@/components/public/home/ui"
import { getConfig } from "@/server/config/adminConfig"
import { DEFAULT_SEARCH_CONFIG } from "@/server/config/defaults"
import { formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"

// Live numbers (trust bar, checkout status) are read per request; plans come from content/plans.ts.
export const dynamic = "force-dynamic"

const P = PRICING.page

export const metadata: Metadata = {
  title: { absolute: `${P.title} | ${BRAND.ar}` },
  description: P.description,
  alternates: { canonical: "/pricing" },
}

const UNIT_ICON: Record<string, ReactNode> = {
  leads: <Building2 className="h-5 w-5" aria-hidden />,
  ai: <Brain className="h-5 w-5" aria-hidden />,
  research: <Search className="h-5 w-5" aria-hidden />,
  export: <FileSpreadsheet className="h-5 w-5" aria-hidden />,
  library: <Library className="h-5 w-5" aria-hidden />,
}
const PAY_ICON = [Receipt, Smartphone, Upload, UserCheck]

async function settings() {
  let search = DEFAULT_SEARCH_CONFIG
  let checkoutEnabled: boolean | null = null
  try {
    search = await getConfig("search")
  } catch {
    /* documented defaults */
  }
  try {
    const vc = await getConfig("payments.vodafoneCash")
    checkoutEnabled = vc.enabled && !!vc.destinationNumber && !!vc.recipientName
  } catch {
    checkoutEnabled = null
  }
  return { search, checkoutEnabled }
}

/**
 * Pricing page: the plan table (content/plans.ts), what each unit means, how
 * the balance is consumed, Vodafone Cash verification and the pricing FAQ.
 */
export default async function PricingPage() {
  const [{ search, checkoutEnabled }, caps] = await Promise.all([settings(), getPublicCapabilities()])
  const sellsLibrary = PLANS.some((p) => p.library !== "NONE")
  const sellsReplacement = PLANS.some((p) => p.replacementGuarantee)
  const units = [
    ...PRICING.unitsExplained.filter((u) => (u.key === "ai" || u.key === "research" ? caps.ai : u.key === "export" ? caps.export : true)),
    ...(sellsLibrary ? [{ key: "library", title: "مكتبة جوميكسو الحية", body: PLAN_FAQ[0].a }] : []),
  ]

  const rules: { label: string; cost: string; tone: "charge" | "free" | "back" }[] = [
    { label: P.rules.delivered, cost: P.rules.perCompany(search.creditsPerRecord), tone: "charge" },
    { label: P.rules.duplicate, cost: P.rules.notCharged, tone: "free" },
    { label: P.rules.incomplete, cost: P.rules.notCharged, tone: "free" },
    { label: P.rules.released, cost: P.rules.returns, tone: "back" },
    ...(sellsReplacement ? [{ label: "رقم طلع مش شغال (باقة النمو وباقة التوسع)", cost: P.rules.returns, tone: "back" as const }] : []),
    ...(caps.trial ? [{ label: P.trialRule(caps.trialSize), cost: P.rules.free, tone: "free" as const }] : []),
  ]
  // Only answers that hold right now (same rules as the homepage FAQ).
  const faq = [
    ...PLAN_FAQ.filter((f) => (f.id === "library" ? sellsLibrary : f.id === "replacement" ? sellsReplacement : true)),
    ...FAQ.filter((f) => (f.also?.includes("pricing") || f.also?.includes("payment")) && (f.id !== "try" || caps.trial) && (f.id !== "topup" || caps.checkout)).map((f) =>
      !caps.ai && f.aData ? { ...f, a: f.aData } : f,
    ),
  ]

  return (
    <PublicShell>
      {/* Hero */}
      <section aria-labelledby="pricing-hero" className="relative isolate overflow-hidden px-4 pb-4 pt-16 text-center sm:px-6 sm:pt-20">
        <div aria-hidden className="gw-dot-pattern absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(60vw_circle_at_top,black,transparent)]" />
        <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-mk-plum/20 bg-mk-plum/5 px-3 py-1 text-xs font-bold text-mk-pink-ink sm:text-sm">{P.title}</p>
        <h1 id="pricing-hero" className="mx-auto mt-4 max-w-3xl text-[2rem] font-black leading-tight text-mk-ink sm:text-5xl">
          {PRICING.headline}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-gray-600 sm:text-lg">{PRICING.lead}</p>
      </section>

      {/* Plans */}
      <section id="packages" aria-label="الباقات" className="scroll-mt-20 px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <PricingSection />
        <p className="mt-8 text-center text-sm text-gray-500">{P.priceNote}</p>
        {checkoutEnabled === false ? (
          <p className="mx-auto mt-4 max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">
            الدفع متوقف مؤقتًا. تقدر تعمل حساب وتجرب المعاينة المجانية لحد ما يرجع.
          </p>
        ) : null}
      </section>

      {/* What you buy */}
      <Section labelledBy="units-title" className="bg-mk-plum/5">
        <SectionHead id="units-title" title={P.unitsTitle} />
        <ul className={cn("grid grid-cols-1 gap-5 sm:grid-cols-2", units.length >= 4 ? "lg:grid-cols-4" : units.length === 3 ? "lg:grid-cols-3" : "mx-auto max-w-4xl")}>
          {units.map((u) => (
            <li key={u.key} className="min-w-0 rounded-2xl border border-gray-200 bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mk-tint text-mk-pink-ink">{UNIT_ICON[u.key]}</span>
              <h3 className="mt-4 text-lg font-bold text-zinc-800">{u.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-7 text-gray-600">{u.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* How the balance is consumed */}
      <Section labelledBy="rules-title">
        <SectionHead id="rules-title" title={P.rulesTitle} lead={P.rulesLead} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <table className="w-full text-[0.9375rem]">
              <caption className="sr-only">إيه اللي بيتحسب من الرصيد</caption>
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-sm text-gray-500">
                  <th scope="col" className="px-5 py-3 text-start font-semibold">الحالة</th>
                  <th scope="col" className="px-5 py-3 text-start font-semibold">من الرصيد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rules.map((r) => (
                  <tr key={r.label}>
                    <th scope="row" className="px-5 py-3.5 text-start font-normal leading-7 text-zinc-800">{r.label}</th>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className={cn("inline-flex items-center gap-1.5 font-bold", r.tone === "charge" ? "text-zinc-800" : r.tone === "back" ? "text-emerald-700" : "text-gray-500")}>
                        {r.tone === "charge" ? <Coins className="h-4 w-4" aria-hidden /> : r.tone === "back" ? <RefreshCcw className="h-4 w-4" aria-hidden /> : <Minus className="h-4 w-4" aria-hidden />}
                        {r.cost}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3">
            {PRICING.explainCredits.body.map((t) => (
              <li key={t} className="flex gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-[0.9375rem] leading-7 text-gray-700">
                <Check className="mt-1.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* Payment */}
      <Section labelledBy="pay-title" className="bg-mk-plum/5">
        <SectionHead id="pay-title" title={P.payTitle} lead={P.payLead} />
        <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {P.paySteps.map((s, i) => {
            const Icon = PAY_ICON[i]
            return (
              <li key={s.title} className="min-w-0 rounded-2xl border border-gray-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mk-plum text-white">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-sm font-bold tabular-nums text-gray-300">{formatNumber(i + 1)}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-zinc-800">{s.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-7 text-gray-600">{s.body}</p>
              </li>
            )
          })}
        </ol>
        <div role="note" className="mt-6 flex items-start gap-3 rounded-2xl border border-mk-plum/15 bg-white p-5">
          <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-mk-plum" aria-hidden />
          <div>
            <h3 className="text-base font-bold text-zinc-800">{P.verificationTitle}</h3>
            <p className="mt-1 text-[0.9375rem] leading-7 text-gray-600">{P.verificationBody}</p>
          </div>
        </div>
      </Section>

      <FaqSection items={faq} title="أسئلة عن الأسعار والدفع" />

      {/* Final CTA */}
      <section aria-labelledby="pricing-final" className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-4xl rounded-3xl bg-gradient-to-br from-mk-plum to-mk-ink px-6 py-12 text-center text-white sm:px-12">
          <h2 id="pricing-final" className="text-2xl font-extrabold sm:text-3xl">
            {P.finalTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-8 text-white/80">{P.finalBody}</p>
          <Link href="/start" className={`${PRIMARY_CTA} mt-7 px-8 py-4 text-base`}>
            {P.finalCta} <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </PublicShell>
  )
}
