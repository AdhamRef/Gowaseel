import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Check, Minus, RefreshCcw, ShieldCheck } from "lucide-react"
import { CtaBand, CtaLink, Forward, PageHero, PublicShell, Section, SectionHeading } from "@/components/public/sections"
import { BRAND, FAQ, PRICING } from "@/content/copy"
import { PLAN_FAQ, PLANS, planCompanies } from "@/content/plans"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { FaqSection } from "@/components/public/home/faq-section"
import { ClientRecord } from "@/components/public/landing/lead-anatomy"
import { ExampleNote } from "@/components/public/landing/ui"
import { Tracker } from "@/components/kit/tracker"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { getConfig } from "@/server/config/adminConfig"
import { DEFAULT_SEARCH_CONFIG } from "@/server/config/defaults"
import { cn } from "@/components/public/cn"

// Live numbers (trust bar, checkout status) are read per request; plans come from content/plans.ts.
export const dynamic = "force-dynamic"

/** White browser bar, like the rest of the product (light only). */
export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

const P = PRICING.page
const C = PRICING.compare
const num = (n: number) => new Intl.NumberFormat("en-US").format(n)

export const metadata: Metadata = {
  title: { absolute: `${P.title} | ${BRAND.ar}` },
  description: P.description,
  alternates: { canonical: "/pricing" },
}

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

function Yes({ on }: { on: boolean }) {
  return on ? (
    <span className="inline-flex items-center justify-center text-success">
      <Check className="size-5" strokeWidth={2.5} aria-hidden />
      <span className="sr-only">{C.yes}</span>
    </span>
  ) : (
    <span className="inline-flex items-center justify-center text-subtle-foreground">
      <Minus className="size-5" aria-hidden />
      <span className="sr-only">{C.no}</span>
    </span>
  )
}

/**
 * Pricing page — Direction B: canvas hero, the plan receipts + payment strip, a
 * comparison table, one annotated client line («what you get»), how the balance
 * is consumed, the payment tracker, the pricing FAQ and the page's one navy band.
 * Prices, receipts and FAQ never animate.
 */
export default async function PricingPage() {
  const [{ search, checkoutEnabled }, caps] = await Promise.all([settings(), getPublicCapabilities()])
  const sellsReplacement = PLANS.some((p) => p.replacementGuarantee)

  const rules: { label: string; cost: string; tone: "charge" | "free" | "back" }[] = [
    { label: P.rules.delivered, cost: P.rules.perCompany(search.creditsPerRecord), tone: "charge" },
    { label: P.rules.duplicate, cost: P.rules.notCharged, tone: "free" },
    { label: P.rules.incomplete, cost: P.rules.notCharged, tone: "free" },
    { label: P.rules.released, cost: P.rules.returns, tone: "back" },
    ...(sellsReplacement ? [{ label: P.rules.replacement(PLANS.filter((p) => p.replacementGuarantee).map((p) => p.name).join(" و")), cost: P.rules.returns, tone: "back" as const }] : []),
    ...(caps.trial ? [{ label: P.trialRule(caps.trialSize), cost: P.rules.free, tone: "free" as const }] : []),
  ]
  // Only answers that hold right now (same rules as the homepage FAQ).
  const faq = [
    ...PLAN_FAQ.filter((f) => (f.id === "replacement" ? sellsReplacement : true)),
    ...FAQ.filter((f) => (f.also?.includes("pricing") || f.also?.includes("payment")) && (f.id !== "try" || caps.trial) && ((f.id !== "topup" && f.id !== "wallet") || caps.checkout)).map((f) =>
      !caps.ai && f.aData ? { ...f, a: f.aData } : f,
    ),
  ]
  const rows: { key: string; label: string; cell: (p: (typeof PLANS)[number]) => ReactNode }[] = [
    { key: "clients", label: C.rows.clients, cell: (p) => <span className="num font-semibold">{num(planCompanies(p))}</span> },
    { key: "price", label: C.rows.price, cell: (p) => <span className="num font-semibold">{num(p.priceEgp)} جنيه</span> },
    { key: "unit", label: C.rows.unit, cell: (p) => <span className="num">{(p.priceEgp / planCompanies(p)).toFixed(2)} جنيه</span> },
    { key: "contacts", label: C.rows.contacts, cell: () => <Yes on /> },
    { key: "dashboard", label: C.rows.dashboard, cell: () => <Yes on /> },
    ...(caps.export ? [{ key: "export", label: C.rows.export, cell: (p: (typeof PLANS)[number]) => <Yes on={p.exportAllowed} /> }] : []),
    ...(caps.ai ? [{ key: "ai", label: C.rows.ai, cell: (p: (typeof PLANS)[number]) => <Yes on={p.aiPerCompany} /> }] : []),
    ...(caps.ai ? [{ key: "research", label: C.rows.research, cell: (p: (typeof PLANS)[number]) => <Yes on={p.deepResearchShare > 0} /> }] : []),
    { key: "replacement", label: C.rows.replacement, cell: (p) => <Yes on={p.replacementGuarantee} /> },
    { key: "priority", label: C.rows.priority, cell: (p) => <Yes on={p.prioritySupport} /> },
    { key: "expiry", label: C.rows.expiry, cell: () => <Yes on /> },
  ]

  return (
    <PublicShell>
      <PageHero eyebrow={P.eyebrow} title={PRICING.headline} lead={PRICING.lead} center />

      {/* Plans: receipts + payment strip. #pricing never reveal-animates. */}
      <section id="pricing" aria-label="الباقات" className="scroll-mt-20 bg-background pb-16 pt-6 md:pb-24">
        <div className="container-page">
          <PricingSection />
          <p className="mt-6 text-center text-meta text-muted-foreground">{P.priceNote}</p>
          {checkoutEnabled === false ? <p className="mx-auto mt-4 max-w-[40rem] rounded-lg border-s-4 border-warning bg-warning-soft px-4 py-3 text-center text-body text-warning-ink">{P.checkoutOff}</p> : null}
        </div>
      </section>

      {/* Compare */}
      <Section labelledBy="compare-title" tone="cream">
        <SectionHeading id="compare-title" title={C.title} center />
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full text-sm">
            <caption className="sr-only">{C.caption}</caption>
            <thead>
              <tr className="border-b bg-canvas">
                <th scope="col" className="px-3 py-3 text-start font-semibold text-muted-foreground sm:px-5">
                  {C.feature}
                </th>
                {PLANS.map((p) => (
                  <th key={p.key} scope="col" className={cn("px-2 py-3 text-center font-semibold sm:px-4", p.highlighted ? "text-primary" : "text-foreground")}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row" className="px-3 py-3.5 text-start font-normal text-foreground sm:px-5">
                    {r.label}
                  </th>
                  {PLANS.map((p) => (
                    <td key={p.key} className={cn("px-2 py-3.5 text-center text-foreground sm:px-4", p.highlighted && "bg-accent/50")}>
                      {r.cell(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* What arrives + how the balance is consumed */}
      <Section labelledBy="rules-title">
        <SectionHeading id="rules-title" title={P.unitsTitle} lead={P.rulesLead} />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <ClientRecord />
            <ExampleNote className="mt-4" />
          </div>
          <div className="min-w-0">
            <h3 className="mb-3 font-display text-h3 font-bold text-foreground">{P.rulesTitle}</h3>
            <dl className="perforated rounded-xl border bg-card px-5 pb-4 shadow-card">
              {rules.map((r, i) => (
                <div key={r.label} className={cn("flex items-baseline gap-2 py-3", i > 0 && "border-t border-dashed")}>
                  <dt className={cn("min-w-0 text-sm", r.tone === "free" ? "text-subtle-foreground" : "text-foreground")}>{r.label}</dt>
                  <span aria-hidden className="leader" />
                  <dd className={cn("inline-flex shrink-0 items-center gap-1 text-sm font-semibold", r.tone === "charge" ? "text-foreground" : r.tone === "back" ? "text-success-ink" : "text-muted-foreground")}>
                    {r.tone === "back" ? <RefreshCcw className="size-3.5" aria-hidden /> : null}
                    {r.cost}
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-5 space-y-2.5">
              {PRICING.explainCredits.body.map((t) => (
                <li key={t} className="flex gap-2.5 text-body text-muted-foreground">
                  <Check className="mt-1.5 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Payment */}
      <Section labelledBy="pay-title" tone="cream">
        <SectionHeading id="pay-title" title={P.payTitle} lead={P.payLead} />
        <div className="rounded-xl border bg-card p-6 shadow-card md:p-8">
          <Tracker label={P.payTitle} steps={P.paySteps.map((s, i) => ({ label: s.title, meta: s.body, state: i === 0 ? "current" : "todo" }))} />
        </div>
        <div role="note" className="mt-6 flex items-start gap-3 rounded-lg border-s-4 border-primary bg-accent px-5 py-4">
          <ShieldCheck className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <h3 className="font-semibold text-foreground">{P.verificationTitle}</h3>
            <p className="mt-1 text-body text-muted-foreground">{P.verificationBody}</p>
          </div>
        </div>
      </Section>

      <FaqSection items={faq} title={P.faqTitle} />

      <CtaBand id="pricing-final" title={P.finalTitle} lead={P.finalBody}>
        <CtaLink href="/start" dataCta="pricing-final" className="w-full sm:w-auto">
          {P.finalCta} <Forward className="size-5" />
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
