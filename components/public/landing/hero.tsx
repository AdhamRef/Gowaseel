import type { ReactNode } from "react"
import { HOME } from "@/content/copy"
import { BUSINESS, digitsOnly } from "@/content/business"
import { FOUNDER } from "@/content/social-proof"
import { CATEGORIES, CATEGORY_GROUPS } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { cn } from "@/components/public/cn"
import type { PickerOptions } from "./brief"
import { HeroInteractive } from "./hero-interactive"

/**
 * Brief-bar options from the taxonomy: business types grouped like the app
 * groups them, and every governorate with a few of its places (for the
 * statement lines). Built once per server process.
 */
let cached: PickerOptions | null = null
export function pickerOptions(): PickerOptions {
  if (cached) return cached
  const groups = CATEGORY_GROUPS.map((g) => ({
    key: g.key,
    label: g.ar,
    options: CATEGORIES.filter((c) => c.group === g.key && !c.parent).map((c) => ({ key: c.key, ar: c.ar, one: c.providerTerms.ar, kw: [c.en, ...c.synonyms] })),
  })).filter((g) => g.options.length)
  const govs = GOVERNORATES.map((g) => {
    const places = g.cities.flatMap((c) => (c.districts?.length ? c.districts.map((d) => d.ar) : [c.ar])).filter((p) => p !== g.ar)
    return { key: g.key, ar: g.ar, places: places.length ? places.slice(0, 6) : [g.ar], kw: [g.en, ...(g.aliases ?? [])] }
  })
  cached = { groups, govs }
  return cached
}

/** Quick-pick chips (industry pages): taxonomy keys → labels. Unknown or nested keys are dropped. */
function quickPickOptions(keys: readonly string[] | undefined) {
  if (!keys?.length) return []
  return keys.map((k) => CATEGORIES.find((c) => c.key === k && !c.parent)).filter((c): c is (typeof CATEGORIES)[number] => !!c).map((c) => ({ key: c.key, ar: c.ar }))
}

/**
 * Hero. Start column: the two-line headline (second line in the action blue),
 * one sentence, the brief bar with the ONE primary action and one reassurance
 * line. End column: the showpiece (hero-figure.tsx), the visitor's list built in
 * three scenes on a deep-blue stage. H1, sub and CTA have no entrance animation (LCP).
 */
export function Hero({
  lead,
  accent,
  subheadline,
  ctaLabel,
  ctaHref = "/start",
  trial,
  quickPicks,
  eyebrow,
  canExport = false,
}: {
  lead: string
  /** Second line of the headline (action blue). */
  accent?: string
  subheadline: string
  ctaLabel: string
  ctaHref?: string
  /** Free-preview line (only while the preview is really available). */
  trial?: string | null
  /** Industry pages: client types this seller usually targets. */
  quickPicks?: readonly string[]
  eyebrow?: ReactNode
  /** Show the Excel button in the figure (only while export is really available). */
  canExport?: boolean
}) {
  // Long headlines (arm C, industry pages) step down one size so they stay at 3 lines.
  const long = lead.length + (accent?.length ?? 0) > 52
  const wa = BUSINESS.whatsapp || BUSINESS.phone
  const founder =
    FOUNDER.enabled && BUSINESS.ownerName
      ? { name: BUSINESS.ownerName, photo: FOUNDER.photo, href: wa ? `https://wa.me/${digitsOnly(wa)}?text=${encodeURIComponent(HOME.hero.founder.waText)}` : null }
      : null
  const intro = (
    <>
      {eyebrow ? <p className="mb-4 text-meta font-semibold text-primary">{eyebrow}</p> : null}
      <h1 id="hero-title" className={cn("font-display font-bold text-foreground", long ? "text-h1 lg:text-[2.75rem]" : "text-display lg:text-[3.125rem]")}>
        <span className="block">{lead}</span>
        {accent ? <span className="block text-primary">{accent}</span> : null}
      </h1>
      <p className="mt-4 max-w-[34rem] text-lead text-muted-foreground lg:mt-5">{subheadline}</p>
    </>
  )
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-[linear-gradient(to_bottom,var(--canvas),var(--background))]">
      <HeroInteractive intro={intro} options={pickerOptions()} quickPicks={quickPickOptions(quickPicks)} ctaLabel={ctaLabel} ctaHref={ctaHref} trial={trial} founder={founder} canExport={canExport} />
    </section>
  )
}

/**
 * Key facts (bank "key facts" box) under the hero: capability numbers from the
 * taxonomy and two policy facts. No «0», no ∞ icon, no counts we haven't measured.
 */
export function KeyFacts({ types, governorates, className }: { types: number; governorates: number; className?: string }) {
  const f = HOME.facts
  const items: { key: string; figure: ReactNode; label: string; num?: boolean }[] = [
    { key: "types", figure: <bdi dir="ltr">+{types.toLocaleString("en-US")}</bdi>, label: f.types, num: true },
    { key: "govs", figure: governorates.toLocaleString("en-US"), label: f.governorates, num: true },
    { key: "once", figure: f.once.figure, label: f.once.label },
    { key: "expiry", figure: f.expiry.figure, label: f.expiry.label },
  ]
  return (
    <dl aria-label={f.label} className={cn("grid grid-cols-2 overflow-hidden rounded-xl border bg-card shadow-card lg:grid-cols-4", className)}>
      {items.map((it, i) => (
        <div
          key={it.key}
          className={cn(
            "flex flex-col gap-1 px-4 py-4 sm:px-5 sm:py-5",
            // Vertical hairlines between cells (start border), horizontal between the two rows on phones.
            i % 2 === 1 && "border-s",
            i >= 2 && "max-lg:border-t",
            i === 2 && "lg:border-s",
          )}
        >
          <dt className="order-2 text-meta text-muted-foreground">{it.label}</dt>
          <dd className={cn("order-1 font-display text-h2 font-bold text-foreground", it.num && "num")}>{it.figure}</dd>
        </div>
      ))}
    </dl>
  )
}
