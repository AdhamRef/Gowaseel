"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Building2, Check, Crown, Sprout, Target, TrendingDown, TrendingUp } from "lucide-react"
import { PRICING } from "@/content/copy"
import { recommendPackage } from "@/server/campaigns/recommend"
import { isDraftComplete, loadDraft } from "@/lib/client/campaign-draft"
import { draftLabels } from "@/lib/public/illustration"
import { formatNumber } from "@/lib/client/format"
import { BTN_PRIMARY, BTN_SECONDARY, IconTile } from "@/components/public/landing/ui"

/** Visual rank only (keys differ between environments): small → large. */
const TIER_ICONS = [<Sprout key="1" />, <TrendingUp key="2" />, <Crown key="3" />, <Building2 key="4" />]
import { cn } from "@/lib/utils"
import { track } from "@/lib/client/track"

export interface PublicPackage {
  key: string
  name: string
  priceMinor: number
  credits: number
  aiInsights: number
  deepResearch: number
  exportAllowed: boolean
}

const egp = (minor: number) => new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(minor / 100)

export function packageFeatures(p: PublicPackage, creditsPerRecord: number) {
  const out = [PRICING.units.leads(formatNumber(Math.floor(p.credits / Math.max(1, creditsPerRecord))))]
  if (p.aiInsights) out.push(PRICING.units.ai(formatNumber(p.aiInsights)))
  if (p.deepResearch) out.push(PRICING.units.research(formatNumber(p.deepResearch)))
  if (p.exportAllowed) out.push(PRICING.units.export)
  out.push(PRICING.units.returns)
  return out
}

/**
 * With no campaign to fit, the middle package (of 3+) is highlighted only by a
 * fact computed from live prices: its price per company vs the first package.
 */
export function valueHighlight(packages: PublicPackage[], creditsPerRecord: number): { key: string; pct: number; base: string } | null {
  if (packages.length < 3) return null
  const perCompany = (p: PublicPackage) => p.priceMinor / Math.max(1, Math.floor(p.credits / Math.max(1, creditsPerRecord)))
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

/**
 * Live package cards (values always from CreditPackage). A package is marked
 * «مناسبة لحملتك» only when it covers the visitor's own campaign size —
 * never a made-up "most popular" badge.
 */
export function PackageCards({
  packages,
  creditsPerRecord,
  signedIn,
  visitorHref,
}: {
  packages: PublicPackage[]
  creditsPerRecord: number
  signedIn: boolean
  visitorHref: string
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

  const value = fit ? null : valueHighlight(packages, creditsPerRecord)

  return (
    <div>
      {campaign ? (
        <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-mk-pink/20 bg-white px-5 py-3 text-center text-sm" aria-live="polite">
          <Target className="h-4 w-4 text-mk-pink-ink" aria-hidden />
          <span className="font-semibold text-mk-ink">
            {campaign.target && campaign.area ? PRICING.recommended.forCampaign(campaign.target, campaign.area, campaign.count) : `${formatNumber(campaign.count)} شركة`}
          </span>
          <span className="text-mk-body">{fit ? PRICING.recommended.reason(campaign.count, sellsAi) : PRICING.recommended.none}</span>
        </div>
      ) : null}
      <ul className={cn("grid grid-cols-1 items-stretch gap-5 md:grid-cols-2", packages.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3", "lg:gap-6")}>
        {packages.map((p, idx) => {
          const recommended = fit?.key === p.key
          const highlighted = recommended || value?.key === p.key
          const companies = Math.floor(p.credits / Math.max(1, creditsPerRecord))
          return (
            <li key={p.key} className="min-w-0">
              <article
                aria-label={p.name}
                className={cn(
                  "relative flex h-full flex-col overflow-hidden rounded-mk-card bg-white",
                  highlighted ? "border-2 border-mk-plum shadow-mk-frame" : "border border-mk-line shadow-mk-card",
                )}
              >
                {recommended ? (
                  <p className="flex items-center justify-center gap-1.5 bg-mk-plum py-2 text-sm font-bold text-white">
                    <Target className="h-4 w-4" aria-hidden /> {PRICING.recommended.badge}
                  </p>
                ) : value?.key === p.key ? (
                  <p className="flex items-center justify-center gap-1.5 bg-mk-plum py-2 text-sm font-bold text-white">
                    <TrendingDown className="h-4 w-4" aria-hidden /> {PRICING.value.badge(formatNumber(value.pct), value.base)}
                  </p>
                ) : null}
                <div className="px-6 pb-6 pt-7 text-center">
                  <IconTile size="lg" tone={highlighted ? "brand" : "ink"} className="mx-auto mb-4">
                    {TIER_ICONS[Math.min(idx, TIER_ICONS.length - 1)]}
                  </IconTile>
                  <h3 className="text-xl font-bold text-mk-ink">{p.name}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-mk-body">{PRICING.goals[p.key] ?? PRICING.fallbackGoal(companies)}</p>
                  <p className="mt-6 flex items-baseline justify-center gap-2">
                    <span className="text-5xl font-extrabold text-mk-ink tabular-nums">{egp(p.priceMinor)}</span>
                    <span className="text-base text-mk-body">جنيه</span>
                  </p>
                  <p className="mt-1 text-xs text-mk-muted">{PRICING.oneTime}</p>
                </div>
                <ul className="flex-1 space-y-3 border-t border-mk-line px-6 py-6">
                  {packageFeatures(p, creditsPerRecord).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-mk-ink">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-mk-plum" strokeWidth={3} aria-hidden /> {f}
                    </li>
                  ))}
                </ul>
                <div className="px-6 pb-7">
                  <Link
                    href={signedIn ? `/dashboard/credits?package=${encodeURIComponent(p.key)}#buy` : visitorHref}
                    onClick={() => track("package_selected", { packageKey: p.key, placement: "pricing", recommended: fit?.key ?? "none" })}
                    className={`${highlighted ? BTN_PRIMARY : BTN_SECONDARY} h-12 w-full text-base`}
                  >
                    {signedIn ? PRICING.cta : PRICING.ctaVisitor} <ArrowLeft className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
      {!signedIn ? <p className="mt-6 text-center text-sm text-mk-muted">{PRICING.ctaVisitorHint}</p> : null}
    </div>
  )
}
