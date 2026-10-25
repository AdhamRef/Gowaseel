"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Bookmark, ChevronDown, Eye, FileSpreadsheet, Lightbulb, MessageCircle, X } from "lucide-react"
import { DASHBOARD } from "@/content/copy"
import { type BuilderState } from "@/server/campaigns/resume"
import { api, ApiError, fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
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

interface UpgradeResponse {
  plan: { previewCompanies: number; targetCount: number; remaining: number; creditsNeeded: number; aiNeeded: number }
  wallet: { availableCredits: number; aiAvailable: number }
  nextJobId: string | null
}

/**
 * Decision point: a finished free preview. One action unlocks the previewed
 * companies and runs the rest of the campaign size the visitor chose — or,
 * without enough balance, opens the package that covers it and comes back
 * here after approval (the preview is the return target).
 */
export function PreviewUpgrade({ job }: { job: JobDetail }) {
  const router = useRouter()
  const { data, mutate } = useSWR<UpgradeResponse>(`/api/search/jobs/${job.id}/upgrade`, fetcher)
  const [busy, setBusy] = useState(false)
  const P = DASHBOARD.preview
  if (!data) return null
  const { plan, wallet, nextJobId } = data
  const shown = formatNumber(plan.previewCompanies)
  const target = formatNumber(plan.targetCount)
  const bar = "flex flex-wrap items-center gap-3 border-b border-[#e2e1fb] bg-[#f7f7fe] px-4 py-2.5 text-xs leading-5 text-[#2f2a7a] lg:px-5"

  if (plan.previewCompanies === 0) {
    return nextJobId ? (
      <div className={bar}>
        <Eye className="h-4 w-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">{P.done}</p>
        <Button asChild size="sm" className="h-7">
          <Link href={`/dashboard/results/${nextJobId}`}>
            {P.doneCta} <ArrowLeft aria-hidden />
          </Link>
        </Button>
      </div>
    ) : null
  }

  const canRun = wallet.availableCredits >= plan.creditsNeeded && wallet.aiAvailable >= plan.aiNeeded
  const buyHref = `/dashboard/credits?${new URLSearchParams({
    leads: String(Math.max(0, plan.creditsNeeded - wallet.availableCredits)),
    ai: String(Math.max(0, plan.aiNeeded - wallet.aiAvailable)),
    research: "0",
    returnTo: `/dashboard/results/${job.id}`,
    campaign: jobLabel(job),
  })}#buy`

  async function run() {
    setBusy(true)
    try {
      const res = await api<{ nextJobId: string | null }>(`/api/search/jobs/${job.id}/upgrade`, { body: { targetCount: plan.targetCount } })
      toast.success(P.done)
      if (res.nextJobId) router.push(`/dashboard/results/${res.nextJobId}`)
      else await mutate()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "حصل خطأ. جرّب تاني.")
      await mutate()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={bar} aria-busy={busy}>
      <Eye className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong className="font-semibold">{P.title}.</strong>{" "}
        {canRun
          ? plan.remaining > 0
            ? P.bodyRun(shown, target, formatNumber(plan.creditsNeeded))
            : P.bodyUnlockOnly(shown, formatNumber(plan.creditsNeeded))
          : P.bodyBuy(shown, target)}
      </p>
      {canRun ? (
        <Button size="sm" className="h-7" disabled={busy} onClick={() => void run()}>
          {busy ? P.working : plan.remaining > 0 ? P.ctaRun(target) : P.ctaUnlock} {busy ? null : <ArrowLeft aria-hidden />}
        </Button>
      ) : (
        <Button asChild size="sm" className="h-7">
          <Link href={buyHref}>
            {P.ctaBuy} <ArrowLeft aria-hidden />
          </Link>
        </Button>
      )}
    </div>
  )
}
