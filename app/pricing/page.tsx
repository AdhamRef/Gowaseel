import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Check, ImageUp, Minus, Plus, RefreshCcw, ShieldCheck, X, type LucideIcon } from "lucide-react"
import { CtaBand, CtaLink, Forward, PageHero, PublicShell, Section, SectionHeading, Stage, StepFlow, focusRing } from "@/components/public/sections"
import { BRAND, FAQ, PRICING, HOME, POLICY } from "@/content/copy"
import { PLAN_FAQ, PLANS, planCompanies } from "@/content/plans"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { FaqSection } from "@/components/public/home/faq-section"
import { OpenClient } from "@/components/public/landing/value"
import { ExampleNote } from "@/components/public/landing/ui"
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

/** The four payment steps as small pictures of the real screens. */
function PayMock({ step }: { step: number }) {
  const m = P.payMock
  const pick = PLANS.find((p) => p.highlighted) ?? PLANS[0]
  const card = "rounded-2xl bg-card text-sm text-foreground shadow-xl"
  if (step === 0)
    return (
      <div className={cn(card, "space-y-1.5 p-3")}>
        {PLANS.map((p) => (
          <span key={p.key} className={cn("flex h-9 items-center gap-2 rounded-lg border px-3 font-semibold", p === pick && "border-primary bg-accent text-primary")}>
            <span className={cn("size-3.5 rounded-full border-2", p === pick ? "border-[4px] border-primary" : "border-border-strong")} />
            <span className="num">{num(planCompanies(p))}</span> عميل
          </span>
        ))}
      </div>
    )
  if (step === 1)
    return (
      <div className={cn(card, "p-4")}>
        <span className="text-xs text-muted-foreground">{m.amount}</span>
        <span className="block font-display text-2xl font-bold">
          <span className="num">{num(pick.priceEgp)}</span> <span className="text-sm">جنيه</span>
        </span>
        <span className="mt-2 flex items-center gap-2 border-t pt-2.5 text-xs font-semibold text-success-ink">
          <Check className="size-4 shrink-0" strokeWidth={3} /> {m.owner} {m.shown}
        </span>
      </div>
    )
  if (step === 2)
    return (
      <div className={cn(card, "p-3")}>
        <span className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/40 bg-accent font-semibold text-primary">
          <ImageUp className="size-7" strokeWidth={1.75} /> {m.image}
        </span>
        <span className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-success-ink">
          <Check className="size-4" strokeWidth={3} /> {m.uploaded}
        </span>
      </div>
    )
  return (
    <div className={cn(card, "flex flex-col items-center p-5")}>
      <span className="grid size-12 place-items-center rounded-full bg-success text-success-foreground">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <span className="mt-2.5 font-display text-base font-bold">{m.active}</span>
      <span className="text-xs text-muted-foreground">{m.start}</span>
    </div>
  )
}

/**
 * Pricing page: a short hero, the same plan cards as the homepage, a comparison
 * table, what arrives and what counts, the four payment steps, the pricing FAQ and
 * the closing band. Prices and FAQ never animate.
 */
export default async function PricingPage() {
  const [{ search, checkoutEnabled }, caps] = await Promise.all([settings(), getPublicCapabilities()])
  const sellsReplacement = PLANS.some((p) => p.replacementGuarantee)

  const g = P.ruleGroups
  const rules: { key: string; title: string; Icon: LucideIcon; tone: string; lines: string[] }[] = [
    { key: "charge", title: g.charge, Icon: Check, tone: "bg-primary text-primary-foreground", lines: [`${P.rules.delivered}: ${P.rules.perCompany(search.creditsPerRecord)}`] },
    { key: "free", title: g.free, Icon: X, tone: "bg-muted text-muted-foreground", lines: [P.rules.duplicate, P.rules.incomplete, ...(caps.trial ? [P.trialRule(caps.trialSize)] : [])] },
    {
      key: "back",
      title: g.back,
      Icon: RefreshCcw,
      tone: "bg-success-soft text-success-ink",
      lines: [P.rules.released, ...(sellsReplacement ? [P.rules.replacement(PLANS.filter((p) => p.replacementGuarantee).map((p) => p.name).join(" و"))] : [])],
    },
  ]
  // The transfer doubt first, then the rest in their own order.
  const rank = (id: string) => (id === "wallet" ? 0 : 1)
  // Only answers that hold right now (same rules as the homepage FAQ).
  const faq = [
    ...PLAN_FAQ.filter((f) => (f.id === "replacement" ? sellsReplacement : true)),
    ...FAQ.filter((f) => (f.also?.includes("pricing") || f.also?.includes("payment")) && (f.id !== "try" || caps.trial) && ((f.id !== "topup" && f.id !== "wallet") || caps.checkout)).map((f) =>
      !caps.ai && f.aData ? { ...f, a: f.aData } : f,
    ),
  ].sort((a, b) => rank(a.id) - rank(b.id))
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

  const compareTable = (
    <>
        <div className="overflow-x-auto rounded-3xl border bg-card shadow-card">
          <table className="w-full text-sm">
            <caption className="sr-only">{C.caption}</caption>
            <thead>
              <tr className="border-b bg-canvas">
                <th scope="col" className="px-3 py-3 text-start font-semibold text-muted-foreground sm:px-5">
                  {C.feature}
                </th>
                {PLANS.map((p) => (
                  <th key={p.key} scope="col" className={cn("px-2 py-3 text-center font-semibold sm:px-4", p.highlighted ? "bg-primary text-primary-foreground" : "text-foreground")}>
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
    </>
  )

  return (
    <PublicShell>
      <PageHero eyebrow={P.eyebrow} title={PRICING.headline} lead={PRICING.lead} center />

      {/* Plans: receipts + payment strip. #pricing never reveal-animates. */}
      <section id="pricing" aria-label="الباقات" className="scroll-mt-20 bg-background pb-16 md:pb-24">
        <div className="container-page">
          <PricingSection />
          <p className="mt-6 text-center text-body font-medium text-foreground">{HOME.pricing.balance}</p>
          <p className="mt-1 text-center text-meta text-muted-foreground">{P.priceNote}</p>
          {checkoutEnabled === false ? <p className="mx-auto mt-4 max-w-[40rem] rounded-lg border-s-4 border-warning bg-warning-soft px-4 py-3 text-center text-body text-warning-ink">{P.checkoutOff}</p> : null}
        </div>
      </section>

      {/* Compare */}
      <Section labelledBy="compare-title" tone="cream">
        <SectionHeading id="compare-title" title={C.title} center />
        <div className="max-md:hidden">{compareTable}</div>
        {/* Phones: the cards already carry the essentials, so the full table opens on tap. */}
        <details className="group md:hidden">
          <summary className={cn("flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl border bg-card px-5 font-semibold text-foreground [&::-webkit-details-marker]:hidden", focusRing)}>
            {P.compareOpen}
            <Plus aria-hidden className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none" />
          </summary>
          <div className="mt-3">{compareTable}</div>
        </details>
      </Section>

      {/* What arrives + how the balance is consumed */}
      <Section labelledBy="rules-title">
        <SectionHeading id="rules-title" title={P.unitsTitle} lead={P.rulesLead} center />
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
          <div>
            <Stage className="flex h-full min-h-[22rem] items-center px-4 py-10 sm:px-8">
              <OpenClient />
            </Stage>
          </div>
          <div className="flex flex-col gap-4">
            <h3 className="sr-only">{P.rulesTitle}</h3>
            {rules.map(({ key, title, Icon, tone, lines }) => (
              <div key={key} className="flex flex-1 items-center gap-5 rounded-3xl border bg-card p-5 shadow-card sm:p-6">
                <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", tone)}>
                  <Icon className="size-7" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-display text-h3 font-bold text-foreground">{title}</h4>
                  <ul className="mt-1 space-y-1 text-meta text-muted-foreground">
                    {lines.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
        <ExampleNote className="mt-4 text-center" />
        <details className="group mx-auto mt-6 max-w-[44rem] rounded-2xl border bg-card">
          <summary className={cn("flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-semibold text-foreground [&::-webkit-details-marker]:hidden", focusRing)}>
            {P.rulesMore}
            <Plus aria-hidden className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none" />
          </summary>
          <ul className="space-y-2.5 px-5 pb-5">
            {PRICING.explainCredits.body.filter((t) => caps.ai || t !== POLICY.aiFailure).map((t) => (
              <li key={t} className="flex gap-2.5 text-body text-muted-foreground">
                <Check className="mt-1.5 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </details>
      </Section>

      {/* Payment */}
      <Section labelledBy="pay-title" tone="cream">
        <SectionHeading id="pay-title" title={P.payTitle} lead={P.payLead} center />
        <StepFlow steps={P.paySteps.map((s, i) => ({ ...s, visual: <PayMock step={i} /> }))} />
        <ExampleNote className="mt-5 text-center max-sm:hidden" />
        <div role="note" className="mx-auto mt-8 flex max-w-[50rem] items-start gap-4 rounded-3xl border bg-card p-6 shadow-card">
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">{P.verificationTitle}</h3>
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
