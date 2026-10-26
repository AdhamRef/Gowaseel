"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Building2, Check, Crown, Headset, Layers, Library, RefreshCcw, Sparkles, Sprout, Target, TrendingDown, TrendingUp } from "lucide-react"
import { PRICING } from "@/content/copy"
import { recommendPackage } from "@/server/campaigns/recommend"
import { isDraftComplete, loadDraft } from "@/lib/client/campaign-draft"
import { draftLabels } from "@/lib/public/illustration"
import { formatNumber } from "@/lib/client/format"
import { BTN_PRIMARY, BTN_SECONDARY } from "@/components/public/landing/ui"
import { cn } from "@/lib/utils"
import { track } from "@/lib/client/track"
import { companiesOf, perLeadPrice, planLines, type PlanLine, type PublicPackage } from "./plan-features"

export type { PublicPackage } from "./plan-features"

/** Visual rank only (keys differ between environments): small → large. */
const TIER_ICONS = [Sprout, TrendingUp, Crown, Building2]

const egp = (minor: number) => new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(minor / 100)
const day = (iso: string) => new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" }).format(new Date(iso))

/** Plain feature strings (kept for callers that list a package's contents as text). */
export function packageFeatures(p: PublicPackage, creditsPerRecord: number) {
  const out = [PRICING.units.leads(formatNumber(companiesOf(p, creditsPerRecord)))]
  if (p.aiInsights) out.push(PRICING.units.ai(formatNumber(p.aiInsights)))
  if (p.deepResearch) out.push(PRICING.units.research(formatNumber(p.deepResearch)))
  if (p.exportAllowed) out.push(PRICING.units.export)
  out.push(PRICING.units.returns)
  return out
}

/**
 * Catalogs without a featured plan: the middle package (of 3+) is highlighted
 * only by a fact computed from live prices — its price per company vs the first.
 */
export function valueHighlight(packages: PublicPackage[], creditsPerRecord: number): { key: string; pct: number; base: string } | null {
  if (packages.length < 3) return null
  const perCompany = (p: PublicPackage) => p.priceMinor / Math.max(1, companiesOf(p, creditsPerRecord))
  const [base, mid] = packages
  const pct = Math.round((1 - perCompany(mid) / perCompany(base)) * 100)
  return pct >= 5 ? { key: mid.key, pct, base: base.name } : null
}

interface Campaign {
  count: number
  target: string | null
  area: string | null
}

/** The visitor's campaign size: ?count= wins, else the saved /start draft. */
function useCampaign(): Campaign | null {
  const [c, setC] = useState<Campaign | null>(null)
  useEffect(() => {
    const q = Number(new URLSearchParams(window.location.search).get("count"))
    const d = loadDraft()
    const labels = d && isDraftComplete(d) ? draftLabels(d) : null
    const count = Number.isInteger(q) && q >= 1 && q <= 1000 ? q : d?.count && labels ? d.count : null
    if (count) setC({ count, target: labels?.target ?? null, area: labels?.area ?? null })
  }, [])
  return c
}

const LINE_ICON: Partial<Record<PlanLine["kind"], typeof Check>> = {
  inherit: Layers,
  library: Library,
  replacement: RefreshCcw,
  priority: Headset,
}

function Line({ line, dark }: { line: PlanLine; dark: boolean }) {
  const Icon = LINE_ICON[line.kind] ?? Check
  const perk = line.kind === "library" || line.kind === "replacement" || line.kind === "priority" || line.kind === "extra"
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          line.kind === "inherit" ? (dark ? "bg-white/10 text-white/70" : "bg-[#EEF2F6] text-[#64748B]") : dark ? "bg-mint/15 text-mint" : perk ? "bg-[#E8FBFA] text-[#0A6B66]" : "bg-[#EEF2FA] text-[#2B4FB5]",
        )}
        aria-hidden
      >
        <Icon className="h-3 w-3" strokeWidth={3} />
      </span>
      <span className="min-w-0 text-[0.9375rem] leading-6">
        {line.kind === "leads" && line.was ? (
          <>
            <span className="sr-only">{line.text}</span>
            <span aria-hidden className="font-bold">
              {line.text.split(" بدل ")[0]} <span className={cn("font-normal", dark ? "text-white/60" : "text-mk-muted")}>بدل</span>{" "}
              <s className={cn("font-normal decoration-2", dark ? "text-white/60 decoration-mint/70" : "text-mk-muted decoration-[#E11D48]/60")}>{line.was}</s>
            </span>
          </>
        ) : (
          <span className={cn(line.kind === "leads" || perk ? "font-semibold" : "", line.kind === "inherit" && (dark ? "text-white/70" : "text-mk-body"))}>{line.text}</span>
        )}
        {line.sub ? <span className={cn("mt-1 block text-[0.8125rem] leading-6", dark ? "text-white/65" : "text-mk-body")}>{line.sub}</span> : null}
      </span>
    </li>
  )
}

/**
 * Live plan cards (values and perks always from CreditPackage). The featured
 * plan is the one WE recommend (admin flag) — never a made-up popularity
 * claim. When the visitor has a saved campaign, the cheapest plan that covers
 * it is marked «مناسبة لحملتك».
 */
export function PackageCards({
  packages,
  creditsPerRecord,
  signedIn,
  visitorHref,
  libraryCount = null,
}: {
  packages: PublicPackage[]
  creditsPerRecord: number
  signedIn: boolean
  visitorHref: string
  libraryCount?: number | null
}) {
  const campaign = useCampaign()
  const sellsAi = packages.some((p) => p.aiInsights > 0)
  const fit = useMemo(
    () => (campaign ? recommendPackage(packages, { leads: campaign.count * creditsPerRecord, ai: sellsAi ? campaign.count : 0, research: 0 }) : null),
    [campaign, packages, creditsPerRecord, sellsAi],
  )

  useEffect(() => {
    if (packages.length) track("package_viewed", { placement: visitorHref === "/start" ? "pricing" : "home", packageKeys: packages.map((p) => p.key), recommended: fit?.key ?? "none" }, { once: `package_viewed:${visitorHref}:${fit?.key ?? "none"}` })
  }, [packages, fit, visitorHref])

  const hasFeatured = packages.some((p) => p.featured)
  const value = fit || hasFeatured ? null : valueHighlight(packages, creditsPerRecord)

  return (
    <div>
      {campaign ? (
        <div className="mx-auto mb-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-mk-pink/20 bg-white px-5 py-3 text-center text-sm" aria-live="polite">
          <Target className="h-4 w-4 text-mk-pink-ink" aria-hidden />
          <span className="font-semibold text-mk-ink">
            {campaign.target && campaign.area ? PRICING.recommended.forCampaign(campaign.target, campaign.area, campaign.count) : `${formatNumber(campaign.count)} شركة`}
          </span>
          <span className="text-mk-body">{fit ? PRICING.recommended.reason(campaign.count, sellsAi) : PRICING.recommended.none}</span>
        </div>
      ) : null}

      <ul className={cn("grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:gap-7", packages.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3", "pt-4")}>
        {packages.map((p, idx) => {
          const dark = !!p.featured
          const recommended = fit?.key === p.key
          const valued = value?.key === p.key
          const Icon = TIER_ICONS[Math.min(idx, TIER_ICONS.length - 1)]
          const lines = planLines(packages, idx, creditsPerRecord, libraryCount)
          const badge = recommended
            ? { icon: Target, text: PRICING.recommended.badge }
            : dark
              ? { icon: Sparkles, text: PRICING.plan.featuredBadge }
              : valued
                ? { icon: TrendingDown, text: PRICING.value.badge(formatNumber(value!.pct), value!.base) }
                : null
          return (
            <li key={p.key} className={cn("min-w-0", dark && "lg:-my-4")}>
              <article
                aria-label={p.name}
                className={cn(
                  "relative flex h-full flex-col rounded-[1.25rem] transition-shadow",
                  dark
                    ? "bg-[#101827] text-white shadow-[0_32px_64px_-28px_rgba(16,24,39,0.65)] ring-1 ring-white/10"
                    : "border border-mk-line bg-white text-mk-ink shadow-mk-card hover:shadow-mk-frame",
                  recommended && "ring-2 ring-mint ring-offset-2 ring-offset-white",
                  valued && !dark && "border-2 border-mk-plum",
                )}
              >
                {badge ? (
                  <p
                    className={cn(
                      "absolute inset-x-0 -top-3.5 mx-auto flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold shadow-sm",
                      dark || recommended ? "bg-mint text-[#101827]" : "bg-mk-plum text-white",
                    )}
                  >
                    <badge.icon className="h-3.5 w-3.5" aria-hidden /> {badge.text}
                  </p>
                ) : null}

                {dark ? <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 rounded-t-[1.25rem] bg-[radial-gradient(80%_100%_at_50%_0%,rgba(22,211,202,0.16),transparent)]" /> : null}

                <div className={cn("relative px-6 pb-6 sm:px-7", dark ? "pt-10" : "pt-8")}>
                  <div className="flex items-center gap-3">
                    <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", dark ? "bg-white/10 text-mint" : "bg-[#EEF2FA] text-[#2B4FB5]")} aria-hidden>
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="text-xl font-bold">{p.name}</h3>
                  </div>
                  <p className={cn("mt-3 min-h-12 text-sm leading-6", dark ? "text-white/70" : "text-mk-body")}>{p.tagline ?? PRICING.goals[p.key] ?? PRICING.fallbackGoal(companiesOf(p, creditsPerRecord))}</p>

                  <p className="mt-5 flex items-baseline gap-2">
                    <span className="text-5xl font-extrabold tracking-tight tabular-nums">{egp(p.priceMinor)}</span>
                    <span className={cn("text-base", dark ? "text-white/70" : "text-mk-body")}>جنيه</span>
                  </p>
                  <p className={cn("mt-1 text-xs", dark ? "text-white/55" : "text-mk-muted")}>{PRICING.oneTime}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", dark ? "bg-white/10 text-white" : "bg-[#F1F5F9] text-mk-ink")}>
                      {PRICING.plan.perLead(perLeadPrice(p, creditsPerRecord))}
                    </span>
                    {p.offer ? (
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", dark ? "bg-mint text-[#101827]" : "bg-[#E8FBFA] text-[#0A6B66]")}>
                        {PRICING.plan.offerBadge}
                        {p.offer.endsAt ? ` · ${PRICING.plan.offerUntil(day(p.offer.endsAt))}` : ""}
                      </span>
                    ) : null}
                  </div>

                  <Link
                    href={signedIn ? `/dashboard/credits?package=${encodeURIComponent(p.key)}#buy` : visitorHref}
                    onClick={() => track("package_selected", { packageKey: p.key, placement: "pricing", recommended: fit?.key ?? "none" })}
                    className={cn(dark || recommended ? BTN_PRIMARY : BTN_SECONDARY, "mt-6 h-12 w-full text-base", dark && "shadow-[0_10px_24px_-10px_rgba(59,103,214,0.8)]")}
                  >
                    {signedIn ? PRICING.cta : PRICING.ctaVisitor} <ArrowLeft className="h-4 w-4" aria-hidden />
                  </Link>
                </div>

                <ul className={cn("relative flex-1 space-y-3.5 border-t px-6 py-6 sm:px-7", dark ? "border-white/10" : "border-mk-line")}>
                  {lines.map((l) => (
                    <Line key={`${l.kind}:${l.text}`} line={l} dark={dark} />
                  ))}
                </ul>
              </article>
            </li>
          )
        })}
      </ul>
      {!signedIn ? <p className="mt-8 text-center text-sm text-mk-muted">{PRICING.ctaVisitorHint}</p> : null}
    </div>
  )
}
