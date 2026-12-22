"use client"

import type { ReactNode } from "react"
import useSWR from "swr"
import { Gauge } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { ErrorState, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { DataTable } from "@/components/admin-app/auto-table"
import { ACTIVITY_LABEL, EXCLUSION_LABEL, QUALITY_I18N } from "@/content/copy/quality"
import type { JobQualityReport } from "@/server/quality/report"
import { EstimateTag, egp, errMsg } from "./shared"

/**
 * Admin quality report for one campaign and its batches. Counts and
 * percentages only — no business names or contact details.
 */

const REJECTION_AR: Record<string, string> = {
  SUPPRESSED: "في قائمة عدم التواصل",
  "FILTER:EXCLUDED_TERM": "فلتر: كلمة مستبعدة",
  "FILTER:NO_INCLUDED_TERM": "فلتر: مفيش الكلمة المطلوبة",
  "FILTER:RATING_BELOW_MIN": "فلتر: التقييم أقل",
  "FILTER:RATING_UNKNOWN": "فلتر: التقييم مش معروف",
  "FILTER:REVIEWS_BELOW_MIN": "فلتر: تقييمات أقل",
  "FILTER:REVIEWS_UNKNOWN": "فلتر: عدد التقييمات مش معروف",
  "FILTER:STATUS_EXCLUDED": "فلتر: الحالة مستبعدة",
  "FILTER:STATUS_UNKNOWN": "فلتر: الحالة مش معروفة",
  "FILTER:NOT_VERIFIED": "فلتر: الصفحة مش مستلمة",
  "FILTER:VERIFIED_UNKNOWN": "فلتر: الاستلام مش معروف",
  "UNQUALIFIED:NO_NAME": "غير مؤهل: من غير اسم",
  "UNQUALIFIED:NO_CONTACT_CHANNEL": "غير مؤهل: مفيش وسيلة تواصل",
  "UNQUALIFIED:PHONE_REQUIRED": "غير مؤهل: مفيش تليفون",
  "UNQUALIFIED:WEBSITE_REQUIRED": "غير مؤهل: مفيش موقع",
  "UNQUALIFIED:LOW_COVERAGE": "غير مؤهل: تغطية قليلة",
}

const reasonLabel = (k: string) => EXCLUSION_LABEL[k] ?? REJECTION_AR[k] ?? k
const pct = (p: number | null) => (p === null ? "—" : `${formatNumber(p)}%`)

function Rows({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="divide-y divide-border text-sm">
      {items.map(([k, v], i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-1.5">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="font-medium num text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Counts({ data, label }: { data: Record<string, number>; label: (k: string) => string }) {
  const entries = Object.entries(data).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  if (!entries.length) return <p className="text-xs text-muted-foreground">—</p>
  return <Rows items={entries.map(([k, n]) => [label(k), formatNumber(n)])} />
}

export function JobQualityPanel({ jobId }: { jobId: string }) {
  const { data, error, isLoading, mutate } = useSWR<{ report: JobQualityReport }>(`/api/admin/quality/jobs/${jobId}`, fetcher)
  const r = data?.report
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-muted-foreground" aria-hidden /> تقرير الجودة
        </span>
      }
      description="أرقام مجمّعة بس — من غير أسماء أو بيانات تواصل. الدرجات قواعد مش احتمالات معايرة."
    >
      {isLoading ? (
        <LoadingRows rows={5} />
      ) : error || !r ? (
        <ErrorState message={error ? errMsg(error) : "مفيش تقرير"} onRetry={() => void mutate()} />
      ) : (
        <div className="space-y-5">
          {!r.job.scored ? <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">الحملة دي اتعملت قبل نظام التقييم — الدرجات مش متاحة.</p> : null}
          <div className="grid gap-5 md:grid-cols-2">
            <section aria-label="المسار">
              <h4 className="mb-1 text-xs font-semibold text-foreground">من المصدر للتسليم</h4>
              <Rows
                items={[
                  ["سجلات رجعت من Outscraper", r.pipeline.sourceRecords ?? "—"],
                  ["أماكن محسوبة في الفاتورة (تقدير)", formatNumber(r.pipeline.billedPlaces)],
                  ["سجلات اتعملها توحيد", r.pipeline.normalized ?? "—"],
                  ["اتراجعت في الحملة", formatNumber(r.pipeline.processed)],
                  ["مكرر اتشال", formatNumber(r.pipeline.duplicatesRemoved)],
                  ["من الكاش", formatNumber(r.pipeline.cacheHits)],
                  ["اتسلّمت (مقبولة)", `${formatNumber(r.accepted.total)} / ${formatNumber(r.job.requestedCount)}`],
                ]}
              />
            </section>
            <section aria-label="الاستبعاد">
              <h4 className="mb-1 text-xs font-semibold text-foreground">اتشالت حسب السبب</h4>
              <Counts data={r.excludedByReason} label={reasonLabel} />
            </section>
            <section aria-label="المقبولة حسب الثقة">
              <h4 className="mb-1 text-xs font-semibold text-foreground">المقبولة حسب الأدلة على النشاط</h4>
              <Counts data={r.accepted.byConfidence} label={(k) => ACTIVITY_LABEL[k]?.label ?? (k === "unscored" ? "من غير تقييم" : k)} />
              <p className="mt-2 text-xs text-muted-foreground">
                مجموعة «ثقة أقل»: {formatNumber(r.accepted.byTier.LOWER_CONFIDENCE ?? 0)} · محتاجة مراجعة: {formatNumber(r.manualReview.acceptedNeedsReview)} · تكرار محتمل مستني مراجعة: {formatNumber(r.manualReview.probableDuplicatesPending)}
              </p>
            </section>
            <section aria-label="توفر البيانات">
              <h4 className="mb-1 text-xs font-semibold text-foreground">توفر البيانات في المقبولة</h4>
              <Rows
                items={[
                  ["تليفون", pct(r.availability.phone.pct)],
                  ["موقع", pct(r.availability.website.pct)],
                  ["إيميل", pct(r.availability.email.pct)],
                  ["تقييم", pct(r.availability.rating.pct)],
                  ["عدد تقييمات", pct(r.availability.reviewCount.pct)],
                  ["حالة النشاط من المصدر", pct(r.availability.businessStatus.pct)],
                ]}
              />
            </section>
            <section aria-label="فحص التقييمات">
              <h4 className="mb-1 flex items-center gap-2 text-xs font-semibold text-foreground">
                فحص تاريخ آخر تقييم <EstimateTag />
              </h4>
              <Rows
                items={[
                  ["دفعات / طلبات", `${formatNumber(r.reviewEnrichment.batches)} / ${formatNumber(r.reviewEnrichment.requests)}`],
                  ["دفعات فشلت", formatNumber(r.reviewEnrichment.failedBatches)],
                  ["أنشطة اتفحصت", formatNumber(r.reviewEnrichment.placesChecked)],
                  ["تقييمات محسوبة (تقدير)", formatNumber(r.reviewEnrichment.billedReviewsEstimate)],
                  ["التكلفة (تقدير بالمعادلة)", egp(r.reviewEnrichment.costEgp)],
                ]}
              />
              <div className="mt-2">
                <Counts data={r.reviewEnrichment.outcomes} label={(k) => (QUALITY_I18N.ar.reviewCheck as Record<string, string>)[k] ?? (k === "SKIPPED" ? "اتخطّى (حد التكلفة)" : k)} />
              </div>
            </section>
            <section aria-label="فحص التليفون والموقع">
              <h4 className="mb-1 text-xs font-semibold text-foreground">فحوصات التليفون والموقع</h4>
              <Rows
                items={[
                  ["أرقام اتفحص تنسيقها", formatNumber(r.phoneChecks.numbers)],
                  ["تنسيق صحيح / غلط", `${formatNumber(r.phoneChecks.numberPlanValid)} / ${formatNumber(r.phoneChecks.invalid)}`],
                  ["اتأكدنا إنها بترد", `${formatNumber(r.phoneChecks.connectivityVerified)} (مفيش طريقة فحص مفعّلة)`],
                ]}
              />
              <div className="mt-2">
                <Counts data={r.websiteChecks} label={(k) => (QUALITY_I18N.ar.websiteCheck as Record<string, string>)[k] ?? k} />
              </div>
            </section>
          </div>

          <section aria-label="التكلفة" className="rounded-lg border border-border bg-muted p-3 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">تكلفة المورد:</span> {egp(r.cost.totalEgp)}
              <StatusPill label={r.cost.basis === "vendor-reported" ? "مبلّغ من المورد" : r.cost.basis === "none" ? "مفيش تكلفة متسجلة" : "تقدير بالمعادلة"} tone={r.cost.basis === "vendor-reported" ? "success" : "neutral"} />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              تكلفة العميل المقبول: {r.cost.perAcceptedLeadEgp !== null ? egp(r.cost.perAcceptedLeadEgp) : "مش بتتحسب: مفيش تكلفة فعلية من المورد (التقدير بس مش كفاية)."}
            </p>
          </section>

          {r.batches.length ? (
            <div className="-mx-5 border-t border-border px-5 pt-5 sm:-mx-6 sm:px-6 sm:pt-6">
            <DataTable
              className="[&_table]:min-w-[44rem]"
              caption="الدفعات"
              head={["#", "النوع", "الوقت", "طلبات", "من المصدر", "اتسلّم", "مكرر", "اتشال", "اتفحص", "أخطاء", "التكلفة"]}
            >
              {r.batches.map((b) => (
                <tr key={b.n}>
                  <td className="num">{b.n}</td>
                  <td>
                    {b.kind === "reviews" ? "تقييمات" : b.provider === "local_cache" ? "الكاش" : "بحث"}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(b.at)}</td>
                  <td className="num">{b.requests}</td>
                  <td className="num">{b.kind === "search" ? b.sourceRecords : "—"}</td>
                  <td className="num">{b.kind === "search" ? b.accepted : "—"}</td>
                  <td className="num">{b.kind === "search" ? b.duplicates : "—"}</td>
                  <td className="num">{b.kind === "search" ? b.rejected : "—"}</td>
                  <td className="num">{b.kind === "reviews" ? b.placesChecked : "—"}</td>
                  <td className="num">{b.errors}</td>
                  <td className="num text-xs">
                    {egp(b.costEgp)} {b.costBasis === "estimate" ? <span className="text-muted-foreground">(تقدير)</span> : null}
                  </td>
                </tr>
              ))}
            </DataTable>
            </div>
          ) : null}
        </div>
      )}
    </Panel>
  )
}
