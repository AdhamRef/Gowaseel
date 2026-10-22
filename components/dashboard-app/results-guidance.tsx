"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Bookmark, ChevronDown, Eye, FileSpreadsheet, Lightbulb, MessageCircle, X } from "lucide-react"
import { DASHBOARD } from "@/content/copy"
import { builderLink, type BuilderState } from "@/server/campaigns/resume"
import { shortfall } from "@/server/campaigns/resume"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { JobDetail } from "./job-detail"
import { describeFilters } from "./shared"

const TIPS_KEY = "gw:results-tips-dismissed"
const TIP_ICON: Record<string, React.ReactNode> = {
  opener: <MessageCircle className="h-4 w-4" aria-hidden />,
  status: <Bookmark className="h-4 w-4" aria-hidden />,
  export: <FileSpreadsheet className="h-4 w-4" aria-hidden />,
}

/** Builder state that repeats this campaign (same targeting/offer). */
export function jobBuilderState(j: JobDetail, mode: BuilderState["mode"]): BuilderState {
  return {
    intent: j.intent,
    mode,
    profileId: j.businessProfileId ?? null,
    offer: j.offerOverride,
    categoryKey: j.filters.categoryKey ?? null,
    keywords: j.filters.keywords ?? null,
    governorateKey: j.filters.governorateKey ?? null,
    cityKey: j.filters.cityKey ?? null,
    districtKey: j.filters.districtKey ?? null,
    count: j.requestedCount,
    requirePhone: !!j.filters.requirePhone,
    requireWebsite: !!j.filters.requireWebsite,
    research: 0,
    campaignName: j.campaignName,
  }
}

export function jobLabel(j: JobDetail) {
  const d = describeFilters(j.filters)
  return j.campaignName || `${d.what} في ${d.where}`
}

/** First-visit guidance on a finished campaign: how to use what was delivered. Dismissible. */
export function ResultsTips() {
  const [show, setShow] = useState(false)
  // Phones: collapsed to one line so the companies stay visible in the fixed-height workspace.
  const [open, setOpen] = useState(true)
  useEffect(() => {
    try {
      setShow(window.localStorage.getItem(TIPS_KEY) !== "1")
    } catch {
      setShow(true)
    }
    setOpen(window.matchMedia("(min-width: 768px)").matches)
  }, [])
  if (!show) return null
  const dismiss = () => {
    setShow(false)
    try {
      window.localStorage.setItem(TIPS_KEY, "1")
    } catch {
      /* storage unavailable */
    }
  }
  return (
    <section aria-labelledby="tips-title" className="relative border-b border-border bg-[#fbfaff] px-4 py-3 lg:px-5">
      <div className="flex items-start gap-3">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#7c3aed]" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="tips-title" className="text-[0.8125rem] font-bold text-foreground">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="tips-list" className="inline-flex items-center gap-1 rounded-sm text-start">
              {DASHBOARD.tips.title}
              <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
            </button>
          </h2>
          <ul id="tips-list" hidden={!open} className="mt-2 grid gap-2 md:grid-cols-3">
            {DASHBOARD.tips.items.map((t) => (
              <li key={t.key} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                <span className="mt-0.5 text-foreground">{TIP_ICON[t.key]}</span>
                <span>
                  <strong className="block text-foreground">{t.title}</strong>
                  {t.body}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={dismiss} aria-label={DASHBOARD.tips.dismiss} title={DASHBOARD.tips.dismiss} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </section>
  )
}

/**
 * Decision point: a finished free preview. Offer the same campaign in full —
 * straight to the builder if the balance covers it, else to the package that
 * does (the campaign is remembered through payment approval).
 */
export function PreviewUpgrade({ job, wallet, creditsPerRecord }: { job: JobDetail; wallet: { available: number; ai: number }; creditsPerRecord: number }) {
  const ai = job.productMode === "AI_PROSPECTING"
  const state = jobBuilderState(job, ai ? "AI_PROSPECTING" : "BASIC")
  const need = { leads: job.requestedCount * Math.max(1, creditsPerRecord), ai: ai ? job.requestedCount : 0, research: 0 }
  const gap = shortfall(need, { leads: wallet.available, ai: wallet.ai, research: 0 })
  const canRun = gap.leads === 0 && gap.ai === 0
  const runHref = builderLink(state, { step: "review", from: "repeat" })
  const buyHref = `/dashboard/credits?${new URLSearchParams({
    leads: String(gap.leads),
    ai: String(gap.ai),
    research: "0",
    returnTo: builderLink(state, { step: "review", from: "order" }),
    campaign: jobLabel(job),
  })}#buy`
  const P = DASHBOARD.preview
  return (
    <div className={cn("flex flex-wrap items-center gap-3 border-b border-[#e2e1fb] bg-[#f7f7fe] px-4 py-2.5 text-xs leading-5 text-[#2f2a7a] lg:px-5")}>
      <Eye className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong className="font-semibold">{P.title}.</strong> {canRun ? P.bodyHasCredits : P.bodyBuy}
      </p>
      <Button asChild size="sm" className="h-7">
        <Link href={canRun ? runHref : buyHref}>
          {canRun ? P.ctaRun : P.ctaBuy} <ArrowLeft aria-hidden />
        </Link>
      </Button>
    </div>
  )
}
