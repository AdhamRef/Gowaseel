"use client"

import type { ReactNode } from "react"
import { Ban, RotateCw } from "lucide-react"
import { Callout, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ERROR_CODE_AR, formatDate, formatNumber, JOB_STATUS } from "@/lib/client/format"
import { RailList, describeFilters, INTENT_LABEL, type JobFilters, type RailItem } from "./shared"
import { EXCLUSION_LABEL, TIER_LABEL } from "@/content/copy/quality"
import type { RelaxSuggestion } from "./relax-suggestions"

export interface JobDetail {
  id: string
  intent: "INDIVIDUAL" | "BUSINESS"
  mode: "PAID" | "PREVIEW"
  filters: JobFilters
  status: string
  progress: number
  requestedCount: number
  fulfilledCount: number
  estimatedCost: number
  reservedCredits: number
  actualCharged: number
  releasedCredits: number
  duplicateCount: number
  rejectedCount: number
  /** Lead-validation outcome counts (no costs). */
  quality?: { exclusions: Record<string, number>; lowerConfidence: number }
  /** Proposed relaxations (applied only after the customer confirms). */
  relaxSuggestions?: RelaxSuggestion[]
  isDemo: boolean
  cancelRequested: boolean
  errorCode: string | null
  errorMessage: string | null
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  productMode: "BASIC" | "AI_PROSPECTING"
  campaignName: string | null
  offerOverride: string | null
  businessProfileId?: string | null
  /** Campaign size the visitor intended (free previews deliver fewer). */
  targetCount?: number | null
  ai: AiPhase | null
}

export interface AiPhase {
  status: "PENDING" | "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED" | "SKIPPED" | null
  requested: number
  delivered: number
  reserved: number
  charged: number
  released: number
  researchRequested: number
  researchDelivered: number
  researchCharged: number
  errorMessage: string | null
}

/** The AI phase runs after the search settles; poll while it is pending/running. */
export function aiActive(job: JobDetail | undefined) {
  return !!job?.ai && (job.ai.status === "PENDING" || job.ai.status === "RUNNING")
}

export interface JobDetailResponse {
  job: JobDetail
  events: { type: string; message: string; createdAt: string }[]
}

const AI_STATUS_AR: Record<string, string> = {
  PENDING: "مستني البحث يخلص",
  RUNNING: "شغال",
  COMPLETED: "خلص",
  PARTIAL: "خلص جزئيًا",
  FAILED: "متجهزش",
  SKIPPED: "اتلغى",
}

export const ACTIVE_STATUSES = ["QUEUED", "RUNNING"]
export const RETRYABLE_STATUSES = ["FAILED", "PARTIAL", "CANCELLED"]

export function jobErrorText(job: JobDetail): string | null {
  // Free previews carry trial wording from the server (never credit wording).
  if (job.mode === "PREVIEW" && job.errorMessage) return job.errorMessage
  return job.errorCode ? ERROR_CODE_AR[job.errorCode] ?? job.errorMessage : job.errorMessage
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border px-5 py-4 last:border-b-0">
      <h3 className="mb-3 text-xs font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

/** Side panel with everything about the search behind a table. */
export function JobDetailsSheet({
  data,
  open,
  onOpenChange,
  onCancel,
  onRetry,
}: {
  data: JobDetailResponse | undefined
  open: boolean
  onOpenChange: (o: boolean) => void
  onCancel: () => void
  onRetry: () => void
}) {
  const job = data?.job
  const d = describeFilters(job?.filters)
  const st = job ? JOB_STATUS[job.status] ?? { label: job.status, tone: "neutral" as const } : null
  const active = !!job && ACTIVE_STATUSES.includes(job.status)
  const errText = job ? jobErrorText(job) : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="relative isolate overflow-hidden border-b border-border p-5 pe-12">
              <div aria-hidden className="glow-pastel pointer-events-none absolute inset-0 -z-10" />
              <div aria-hidden className="bg-dots mask-radial-top pointer-events-none absolute inset-0 -z-10 opacity-60" />
          <SheetTitle className="text-base">تفاصيل الحملة</SheetTitle>
          <SheetDescription className="text-xs">
            {d.what} · {d.where}
          </SheetDescription>
        </SheetHeader>
        {job && st ? (
          <div className="flex-1 overflow-y-auto">
            <Section title="الحملة">
              <RailList
                items={[
                  ["الحالة", <StatusPill key="s" label={st.label} tone={st.tone} dot />],
                  ["النوع", INTENT_LABEL[job.intent]],
                  ["الوضع", job.mode === "PREVIEW" ? "معاينة مجانية" : "حملة مدفوعة"],
                  ["المنطقة", d.where],
                  ["الشركات", `${formatNumber(job.fulfilledCount)} من ${formatNumber(job.requestedCount)}`],
                  ["اتعمل", formatDate(job.createdAt)],
                  ...(job.finishedAt ? [["خلص", formatDate(job.finishedAt)] as RailItem] : []),
                ]}
              />
            </Section>

            {errText ? (
              <div className="border-b border-border px-5 py-4">
                <Callout tone="warning">{errText}</Callout>
              </div>
            ) : null}

            <Section title="الرصيد">
              {job.mode === "PAID" ? (
                <RailList
                  items={[
                    ["محجوز (الحد الأقصى)", formatNumber(job.reservedCredits)],
                    ["اتخصم فعلًا", formatNumber(job.actualCharged), "على الشركات المؤهلة اللي اتسلمت بس"],
                    ["رجع لرصيدك", active ? "—" : formatNumber(job.releasedCredits), active ? "بيتحسب بعد ما الحملة تخلص" : "الرصيد اللي ماتستخدمش"],
                  ]}
                />
              ) : (
                <p className="text-[0.8125rem] leading-6 text-muted-foreground">معاينة مجانية — بيانات التواصل مخفية لحد ما تفتح الشركة بكريدت.</p>
              )}
            </Section>

            {job.ai ? (
              <Section title="تحليلات الذكاء الاصطناعي">
                <RailList
                  items={[
                    ["الحالة", AI_STATUS_AR[job.ai.status ?? "PENDING"] ?? "—"],
                    ...(job.offerOverride ? [["الخدمة في الحملة دي", job.offerOverride] as RailItem] : []),
                    ["اتجهز", `${formatNumber(job.ai.delivered)} تحليل ورسالة`],
                    ["محجوز", formatNumber(job.ai.reserved)],
                    ["اتخصم", aiActive(job) ? "—" : formatNumber(job.ai.charged), "على التحليلات اللي اتسلمت بس"],
                    ["رجع لرصيدك", aiActive(job) ? "—" : formatNumber(job.ai.released)],
                    ...(job.ai.researchRequested
                      ? [["بحث متعمق", `${formatNumber(job.ai.researchDelivered)} من ${formatNumber(job.ai.researchRequested)}`, "بيتخصم بس على المواقع اللي اتقرت فعلًا"] as RailItem]
                      : []),
                  ]}
                />
                {job.ai.errorMessage ? <p className="mt-2 text-xs leading-5 text-[#94590b]">{job.ai.errorMessage}</p> : null}
              </Section>
            ) : null}

            {job.duplicateCount > 0 || job.rejectedCount > 0 ? (
              <Section title="شركات اتشالت ومتحسبتش عليك">
                <RailList
                  items={[
                    ["مكرر", formatNumber(job.duplicateCount), "اتسلمتلك قبل كده أو متكررة في نفس الحملة"],
                    ["غير مؤهل", formatNumber(job.rejectedCount), "ناقص بيانات مطلوبة أو مش مطابق للفلاتر"],
                    ...Object.entries(job.quality?.exclusions ?? {})
                      .filter(([, n]) => n > 0)
                      .map(([k, n]): RailItem => [`منها: ${EXCLUSION_LABEL[k] ?? k}`, formatNumber(n), "اتشالت بسبب حالة النشاط أو الحدود اللي اخترتها"]),
                  ]}
                />
              </Section>
            ) : null}

            {job.quality && job.quality.lowerConfidence > 0 ? (
              <Callout tone="info">
                {formatNumber(job.quality.lowerConfidence)} شركة اتسلمت في مجموعة «{TIER_LABEL.LOWER_CONFIDENCE}»: الأدلة على إنها شغالة أو مطابقة للاستهداف أقل. مش معناها إنها مقفولة — اتأكد قبل التواصل. افتح أي شركة عشان تشوف الأسباب.
              </Callout>
            ) : null}

            <Section title="سجل الأحداث">
              {data.events.length === 0 ? (
                <p className="text-[0.8125rem] text-muted-foreground">مفيش أحداث لسه.</p>
              ) : (
                <ol className="relative space-y-3 border-s border-border ps-4">
                  {data.events.map((ev, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -start-[1.2813rem] top-2 h-2 w-2 rounded-full bg-foreground ring-2 ring-white" aria-hidden />
                      <p className="text-[0.8125rem] leading-6 text-foreground">{ev.message}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(ev.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Section>
          </div>
        ) : (
          <div className="flex-1" />
        )}
        {job && (active || RETRYABLE_STATUSES.includes(job.status)) ? (
          <div className="flex flex-wrap gap-2 border-t border-border p-4">
            {active && !job.cancelRequested ? (
              <Button variant="outline" onClick={onCancel}>
                <Ban aria-hidden /> إلغاء الحملة
              </Button>
            ) : null}
            {active && job.cancelRequested ? <p className="text-xs text-[#94590b]">جاري الإلغاء — هيتوقف بعد الدفعة الحالية.</p> : null}
            {RETRYABLE_STATUSES.includes(job.status) ? (
              <Button onClick={onRetry}>
                <RotateCw aria-hidden /> كمّل العدد الباقي
              </Button>
            ) : null}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
