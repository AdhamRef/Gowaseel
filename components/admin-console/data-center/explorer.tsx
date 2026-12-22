"use client"

import { useState } from "react"
import useSWR from "swr"
import { Download, ExternalLink, Globe, Mail, MapPin, Phone, SearchX } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { ACTIVITY_LABEL } from "@/content/copy/quality"
import { DetailList, EmptyState, ErrorState, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { DataTable } from "@/components/admin-app/auto-table"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Pager, errorMessage } from "@/components/admin-app/shared"
import { DcFilterBar } from "@/components/data-center/filter-bar"
import { SOURCE_LABELS } from "./source-labels"
import { ChannelIcons, RatingCell, STATUS_LABELS, TypeCell, areaName, filtersToQuery, typeName, type DcFilters } from "@/components/data-center/shared"

interface Row {
  id: string
  displayName: string
  categoryKey: string | null
  rawCategories: string[]
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  address: string | null
  phones: string[]
  website: string | null
  emails: string[]
  socialLinks: string[]
  sourceRating: number | null
  sourceReviewCount: number | null
  activityConfidence: string | null
  contactabilityScore: number | null
  status: string
  primarySource: string
  createdAt: string
  lastCheckedAt: string
}

interface Detail {
  business: Row & { lat: number | null; lng: number | null; operatingStatus: string | null; validatedAt: string | null }
  shareable: boolean
  externalIds: { source: string; createdAt: string }[]
  evidence: { field: string; source: string; count: number; lastCapturedAt: string | null }[]
  deliveries: { count: number; customers: number; first: string | null; last: string | null }
}

const PAGE_SIZE = 50

/** Every record in the data center, filterable, with a detail panel and CSV export. */
export function DcExplorer({ filters, onFilters, sources, canExport }: { filters: DcFilters; onFilters: (f: DcFilters) => void; sources: string[]; canExport: boolean }) {
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const qs = filtersToQuery(filters, { page, pageSize: PAGE_SIZE })
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; pageSize: number; items: Row[] }>(`/api/admin/data-center/businesses?${qs}`, fetcher, { keepPreviousData: true })

  return (
    <div className="space-y-4">
      <DcFilterBar
        admin
        sources={sources}
        sourceLabels={SOURCE_LABELS}
        value={filters}
        onChange={(f) => {
          onFilters(f)
          setPage(1)
        }}
      />
      <Panel
        title={data ? `${formatNumber(data.total)} نشاط` : "الأنشطة"}
        description="اضغط على أي نشاط تشوف كل بياناته ومصدره واتسلّم كام مرة."
        actions={
          canExport ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={`/api/admin/data-center/export?${filtersToQuery(filters)}`} download>
                <Download className="h-4 w-4" aria-hidden />
                صدّر CSV (لحد 5,000)
              </a>
            </Button>
          ) : undefined
        }
      >
        {error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
        ) : isLoading && !data ? (
          <LoadingRows rows={8} />
        ) : !data?.items.length ? (
          <EmptyState icon={<SearchX />} title="مفيش أنشطة بالفلاتر دي" description="جرّب تشيل فلتر أو توسّع المنطقة." />
        ) : (
          <>
            <DataTable caption="أنشطة مركز البيانات" head={["النشاط", "النوع", "المنطقة", "التواصل", "التقييم", "الحالة", "المصدر", "اتضاف"]} className="[&_table]:min-w-[64rem]">
              {data.items.map((b) => {
                const st = STATUS_LABELS[b.status]
                return (
                  <tr key={b.id} className="cursor-pointer" onClick={() => setOpenId(b.id)}>
                    <td className="max-w-[16rem]">
                      <button type="button" className="block max-w-full truncate text-start font-semibold hover:underline max-md:min-h-11" onClick={() => setOpenId(b.id)}>
                        {b.displayName}
                      </button>
                      {b.address ? <span className="block truncate text-xs text-muted-foreground">{b.address}</span> : null}
                    </td>
                    <td className="max-w-[12rem]">
                      <TypeCell categoryKey={b.categoryKey} raw={b.rawCategories} />
                    </td>
                    <td className="max-w-[12rem] truncate">{areaName(b.governorateKey, b.cityKey, b.districtKey)}</td>
                    <td>
                      <ChannelIcons has={{ phone: b.phones.length > 0, website: !!b.website, email: b.emails.length > 0, social: b.socialLinks.length > 0 }} />
                    </td>
                    <td>
                      <RatingCell rating={b.sourceRating} count={b.sourceReviewCount} />
                    </td>
                    <td>{st ? <StatusPill label={st.label} tone={st.tone} dot /> : b.status}</td>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{SOURCE_LABELS[b.primarySource] ?? b.primarySource}</td>
                    <td className="whitespace-nowrap text-xs text-muted-foreground num">{formatDate(b.createdAt, false)}</td>
                  </tr>
                )
              })}
            </DataTable>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>
      <BusinessSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

function BusinessSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, error, isLoading } = useSWR<Detail>(id ? `/api/admin/data-center/businesses/${id}` : null, fetcher)
  const b = data?.business
  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="text-start">
          <SheetTitle>{b?.displayName ?? "تفاصيل النشاط"}</SheetTitle>
          <SheetDescription>{b ? `${typeName(b.categoryKey, b.rawCategories)} · ${areaName(b.governorateKey, b.cityKey, b.districtKey)}` : "بنحمّل البيانات…"}</SheetDescription>
        </SheetHeader>
        {error ? (
          <div className="mt-6">
            <ErrorState message={errorMessage(error)} />
          </div>
        ) : isLoading || !data || !b ? (
          <div className="mt-6">
            <LoadingRows rows={6} />
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap gap-2">
              {STATUS_LABELS[b.status] ? <StatusPill label={STATUS_LABELS[b.status].label} tone={STATUS_LABELS[b.status].tone} dot /> : null}
              <StatusPill label={data.shareable ? "ممكن تتشارك مع العملاء" : "للإدارة بس (حقوق المصدر)"} tone={data.shareable ? "success" : "warning"} />
              {b.activityConfidence && ACTIVITY_LABEL[b.activityConfidence] ? <StatusPill label={ACTIVITY_LABEL[b.activityConfidence].label} tone={ACTIVITY_LABEL[b.activityConfidence].tone} /> : null}
            </div>

            <section aria-label="بيانات التواصل" className="space-y-2">
              <h3 className="text-sm font-semibold">التواصل</h3>
              <ul className="space-y-1.5 text-sm">
                {b.phones.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <a href={`tel:${p}`} dir="ltr" className="num hover:underline">
                      {p}
                    </a>
                  </li>
                ))}
                {b.website ? (
                  <li className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <a href={b.website} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="truncate hover:underline">
                      {b.website}
                    </a>
                  </li>
                ) : null}
                {b.emails.map((e) => (
                  <li key={e} className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <a href={`mailto:${e}`} dir="ltr" className="hover:underline">
                      {e}
                    </a>
                  </li>
                ))}
                {b.socialLinks.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <a href={s} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="truncate hover:underline">
                      {s}
                    </a>
                  </li>
                ))}
                {!b.phones.length && !b.website && !b.emails.length && !b.socialLinks.length ? <li className="text-muted-foreground">مفيش وسيلة تواصل متسجلة.</li> : null}
              </ul>
              {b.address || b.lat != null ? (
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    {b.address}
                    {b.lat != null && b.lng != null ? (
                      <a className="ms-2 text-primary underline-offset-4 hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`}>
                        افتح على الخريطة
                      </a>
                    ) : null}
                  </span>
                </p>
              ) : null}
            </section>

            <DetailList
              items={[
                ["التقييم", <RatingCell key="r" rating={b.sourceRating} count={b.sourceReviewCount} />],
                ["قابلية التواصل", b.contactabilityScore != null ? `${b.contactabilityScore}/100` : "—"],
                ["المصدر", SOURCE_LABELS[b.primarySource] ?? b.primarySource],
                ["اتضافت", formatDate(b.createdAt)],
                ["آخر تحديث من المصدر", formatDate(b.lastCheckedAt)],
                ["آخر فحص جودة", b.validatedAt ? formatDate(b.validatedAt) : "—"],
              ]}
            />

            <section aria-label="الاستخدام" className="rounded-xl border border-border bg-muted p-4">
              <h3 className="text-sm font-semibold">اتسلّمت في الحملات</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.deliveries.count
                  ? `${formatNumber(data.deliveries.count)} مرة لـ ${formatNumber(data.deliveries.customers)} عميل — أول مرة ${formatDate(data.deliveries.first, false)}، وآخر مرة ${formatDate(data.deliveries.last, false)}.`
                  : "لسه ما اتسلّمتش لأي عميل."}
              </p>
            </section>

            {data.evidence.length ? (
              <section aria-label="مصادر كل معلومة" className="space-y-2">
                <h3 className="text-sm font-semibold">مصدر كل معلومة</h3>
                <ul className="divide-y divide-border rounded-xl border border-border text-sm">
                  {data.evidence.map((e) => (
                    <li key={`${e.field}:${e.source}`} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="font-medium">{e.field}</span>
                      <span className="text-xs text-muted-foreground">
                        {SOURCE_LABELS[e.source] ?? e.source} · {formatNumber(e.count)} · {formatDate(e.lastCapturedAt, false)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
