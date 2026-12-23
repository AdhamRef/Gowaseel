"use client"

import Link from "next/link"
import { ArrowLeft, Building2, MapPin } from "lucide-react"
import { ProgressBar, cardBase, focusRing } from "@/components/kit"
import { JobStatusBadge } from "@/components/kit/status-badge"
import { JOB_STATUS, type JobStatus } from "@/components/kit/status"
import { formatDate, formatNumber } from "@/lib/client/format"
import { DASHBOARD } from "@/content/copy"
import { cn } from "@/lib/utils"
import type { RepeatSuggestion } from "@/server/dashboard/repeat"
import { describeFilters, jobHref, type JobListItem } from "./shared"

type CardJob = Pick<JobListItem, "id" | "filters" | "status" | "mode" | "requestedCount" | "fulfilledCount" | "isDemo" | "createdAt"> & { campaignName?: string | null; productMode?: string | null; actualCharged?: number }

const lift = "transition-[border-color,box-shadow,transform] duration-[var(--dur-2)] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg motion-reduce:transform-none"

/** One campaign = one client list: how many arrived, how far along, open it. */
export function CampaignCard({ job: j }: { job: CardJob }) {
  const f = describeFilters(j.filters)
  const status = (j.status in JOB_STATUS ? j.status : "QUEUED") as JobStatus
  const active = status === "QUEUED" || status === "RUNNING"
  const sub = [
    j.campaignName ? `${f.what} · ${f.where}` : null,
    j.productMode === "AI_PROSPECTING" ? "برسايل" : null,
    j.mode === "PREVIEW" ? "معاينة ببلاش" : null,
    j.isDemo ? DASHBOARD.home.demo : null,
  ].filter(Boolean).join(" · ")
  return (
    <Link href={jobHref(j)} className={cn(cardBase, "group flex h-full flex-col p-5", lift, focusRing)}>
      <span className="flex items-center justify-between gap-3">
        <JobStatusBadge status={status} />
        <span className="text-meta text-subtle-foreground">{formatDate(j.createdAt, false)}</span>
      </span>
      <span className="mt-4 line-clamp-2 font-display text-h3 font-bold text-foreground">{j.campaignName || `${f.what} · ${f.where}`}</span>
      {sub ? <span className="mt-0.5 block truncate text-meta text-muted-foreground">{sub}</span> : null}
      <span className="mt-auto block pt-5">
        <span className="flex items-baseline gap-2">
          <span className="num text-h1 font-bold leading-none text-foreground">{formatNumber(j.fulfilledCount)}</span>
          <span className="text-sm text-muted-foreground">
            عميل من <span className="num">{formatNumber(j.requestedCount)}</span>
          </span>
        </span>
        <span className="mt-3 block">
          <ProgressBar value={j.fulfilledCount} max={Math.max(1, j.requestedCount)} label="العملاء اللي وصلوك" tone={active ? "brand" : "emerald"} />
        </span>
      </span>
      <span className="mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm font-semibold text-primary">
        <span className="inline-flex items-center gap-1">
          {active ? "تابع الحملة" : "افتح القايمة"} <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </span>
        {!active && j.mode !== "PREVIEW" && typeof j.actualCharged === "number" ? (
          <span className="text-meta font-normal text-muted-foreground">
            اتخصم <span className="num">{formatNumber(j.actualCharged)}</span> من رصيدك
          </span>
        ) : null}
      </span>
    </Link>
  )
}

/** A next campaign, built only from this account's real past campaigns. */
export function SuggestionCard({ item: r }: { item: RepeatSuggestion }) {
  return (
    <Link href={r.href} className={cn("group flex h-full flex-col rounded-2xl border border-dashed border-primary/40 bg-accent/50 p-5", lift, focusRing)}>
      <span className="inline-flex h-7 w-fit items-center gap-1.5 rounded-full bg-card px-2.5 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/15">
        {r.kind === "newArea" ? <MapPin className="size-3.5" aria-hidden /> : <Building2 className="size-3.5" aria-hidden />}
        {DASHBOARD.repeat.tag}
      </span>
      <span className="mt-4 font-display text-h3 font-bold text-foreground">
        {r.targetLabel} · {r.areaLabel}
      </span>
      <span className="mt-1.5 text-sm text-muted-foreground">
        {r.kind === "newArea" && r.fromAreaLabel ? DASHBOARD.repeat.sameOfferNewArea(r.targetLabel, r.fromAreaLabel, r.areaLabel) : DASHBOARD.repeat.sameAreaNewTarget(r.targetLabel, r.areaLabel)}
      </span>
      <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-primary">
        {DASHBOARD.repeat.cta} <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
      </span>
    </Link>
  )
}
