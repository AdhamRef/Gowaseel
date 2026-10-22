"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Target } from "lucide-react"
import { PRICING } from "@/content/copy"
import { recommendPackage } from "@/server/campaigns/recommend"
import { isDraftComplete, loadDraft } from "@/lib/client/campaign-draft"
import { draftLabels } from "@/lib/public/illustration"
import { formatNumber } from "@/lib/client/format"
import { PRIMARY_CTA, SECONDARY_CTA } from "@/components/public/home/ui"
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

  return (
    <div>
      {campaign ? (
        <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-[#EA2264]/20 bg-white px-5 py-3 text-center text-sm" aria-live="polite">
          <Target className="h-4 w-4 text-[#C2185B]" aria-hidden />
          <span className="font-semibold text-zinc-800">
            {campaign.target && campaign.area ? PRICING.recommended.forCampaign(campaign.target, campaign.area, campaign.count) : `${formatNumber(campaign.count)} شركة`}
          </span>
          <span className="text-gray-600">{fit ? PRICING.recommended.reason(campaign.count, sellsAi) : PRICING.recommended.none}</span>
        </div>
      ) : null}
      <ul className={cn("grid grid-cols-1 items-stretch gap-6 md:grid-cols-2", packages.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3", "lg:gap-8")}>
        {packages.map((p) => {
          const recommended = fit?.key === p.key
          const companies = Math.floor(p.credits / Math.max(1, creditsPerRecord))
          return (
            <li key={p.key} className="min-w-0">
              <article
                aria-label={p.name}
                className={cn(
                  "relative flex h-full flex-col overflow-hidden rounded-3xl bg-white transition-shadow hover:shadow-xl",
                  recommended ? "border-2 border-[#EA2264] shadow-[0_30px_60px_-30px_rgba(234,34,100,0.55)]" : "border border-gray-200",
                )}
              >
                {recommended ? (
                  <p className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#EA2264] to-[#F78D60] py-2 text-sm font-bold text-white">
                    <Target className="h-4 w-4" aria-hidden /> {PRICING.recommended.badge}
                  </p>
                ) : null}
                <div className="px-6 pb-6 pt-8 text-center">
                  <h3 className="text-2xl font-bold text-gray-800">{p.name}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-gray-600">{PRICING.goals[p.key] ?? PRICING.fallbackGoal(companies)}</p>
                  <p className="mt-6 flex items-baseline justify-center gap-2">
                    <span className="gw-text-gradient-navy text-5xl font-extrabold tabular-nums">{egp(p.priceMinor)}</span>
                    <span className="text-base text-gray-600">جنيه</span>
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{PRICING.oneTime}</p>
                </div>
                <ul className="flex-1 space-y-3 border-t border-gray-100 px-6 py-6">
                  {packageFeatures(p, creditsPerRecord).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden /> {f}
                    </li>
                  ))}
                </ul>
                <div className="px-6 pb-7">
                  <Link
                    href={signedIn ? `/dashboard/credits?package=${encodeURIComponent(p.key)}#buy` : visitorHref}
                    onClick={() => track("package_selected", { packageKey: p.key, placement: "pricing", recommended: fit?.key ?? "none" })}
                    className={`${recommended || (!fit && signedIn) ? PRIMARY_CTA : SECONDARY_CTA} w-full py-3.5 text-base`}
                  >
                    {signedIn ? PRICING.cta : PRICING.ctaVisitor} <ArrowLeft className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
      {!signedIn ? <p className="mt-6 text-center text-sm text-gray-500">{PRICING.ctaVisitorHint}</p> : null}
    </div>
  )
}
