"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { CalendarClock, CheckCircle2, Download, Lock, SearchX, Sparkles, Users } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { getGovernorate } from "@/server/taxonomy/geo"
import { Callout, DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill, cardBase } from "@/components/kit"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CountInput } from "@/components/inputs/count-input"
import { Pager, errorMessage, useBusy } from "@/components/admin-app/shared"
import { DcFilterBar } from "@/components/data-center/filter-bar"
import { ChannelIcons, RatingCell, TypeCell, areaName, filtersToQuery, typeName, type DcFilters } from "@/components/data-center/shared"

interface Access {
  state: "ACTIVE" | "EXHAUSTED" | "EXPIRED"
  /** ADMIN = free allowance; PACKAGE = from a plan, takes use the lead balance. */
  source: "ADMIN" | "PACKAGE"
  tier: "BASIC" | "FULL"
  leadBalance: number | null
  categoryKeys: string[]
  governorateKeys: string[]
  leadLimit: number | null
  leadsTaken: number
  remaining: number | null
  expiresAt: string | null
}

interface Row {
  id: string
  displayName: string
  categoryKey: string | null
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  rating: number | null
  reviewCount: number | null
  activityConfidence: string | null
  /** null on the BASIC tier. */
  has: { phone: boolean; website: boolean; email: boolean; social: boolean } | null
  owned: boolean
}

const PAGE_SIZE = 50
const MAX_TAKE = 500

/**
 * Customer view of the data center (admin-granted). Browsing shows what each
 * company is and which channels it has; taking leads moves them into the
 * account as a campaign with the full contact details.
 */
export function DataCenterView() {
  const router = useRouter()
  const { data: acc, error: accError, mutate: mutateAccess } = useSWR<{ access: Access | null }>("/api/data-center/access", fetcher)
  const access = acc?.access
  const open = access?.state === "ACTIVE"
  const [filters, setFilters] = useState<DcFilters>({})
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [bulkOpen, setBulkOpen] = useState(false)
  const { busy, run } = useBusy()

  const qs = filtersToQuery(filters, { page, pageSize: PAGE_SIZE })
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; pageSize: number; items: Row[] }>(open ? `/api/data-center/businesses?${qs}` : null, fetcher, { keepPreviousData: true })

  const paid = access?.source === "PACKAGE"
  const basic = access?.tier === "BASIC"
  const remaining = paid ? access?.leadBalance ?? 0 : access?.remaining ?? null
  const cap = Math.min(MAX_TAKE, remaining ?? MAX_TAKE)
  const selectable = useMemo(() => (data?.items ?? []).filter((r) => !r.owned), [data])
  const allOnPage = selectable.length > 0 && selectable.every((r) => picked.has(r.id))

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else if (n.size < cap) n.add(id)
      else toast.error(`تقدر تختار لحد ${formatNumber(cap)} عميل المرة دي`)
      return n
    })

  const take = (body: { businessIds?: string[]; filters?: DcFilters; count?: number }) =>
    run(async () => {
      try {
        const res = await api<{ jobId: string; taken: number }>("/api/data-center/take", { body, idempotencyKey: newIdempotencyKey() })
        toast.success(`ضفنا ${formatNumber(res.taken)} عميل لحسابك كحملة جديدة.`)
        setPicked(new Set())
        setBulkOpen(false)
        void mutateAccess()
        void mutate()
        router.push(`/dashboard/results/${res.jobId}`)
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })

  if (accError) return <Page><ErrorState message={errorMessage(accError)} onRetry={() => mutateAccess()} /></Page>
  if (!acc) return <Page><LoadingRows rows={6} /></Page>

  if (!access) {
    return (
      <Page>
        <PageHeader title="مكتبة جوميكسو" />
        <EmptyState
          icon={<Lock />}
          title="المكتبة مش مفتوحة لحسابك"
          description="المكتبة بتتفتح للحسابات اللي اتفعّلت ليها بس. لو عندك سؤال عنها، كلّمنا."
          action={<Button asChild size="lg"><Link href="/contact">كلّمنا</Link></Button>}
        />
      </Page>
    )
  }

  const scope = [
    access.categoryKeys.length ? access.categoryKeys.map((k) => typeName(k)).join("، ") : "كل الأنواع",
    access.governorateKeys.length ? access.governorateKeys.map((k) => getGovernorate(k)?.ar ?? k).join("، ") : "كل المحافظات",
  ].join(" · ")
  const used = access.leadLimit ? Math.min(100, Math.round((access.leadsTaken / access.leadLimit) * 100)) : null

  return (
    <Page>
      <PageHeader
        title="مكتبة جوميكسو"
        description={
          basic
            ? "عملاء جاهزين من مكتبة جوميكسو. دوّر بالاسم أو النوع أو المحافظة، وخد اللي يناسبك: بيتضافوا لحسابك كحملة ببيانات التواصل المتاحة."
            : "عملاء جاهزين من مكتبة جوميكسو. شوف النوع والمنطقة والتقييم ووسايل التواصل المتاحة، وخد اللي يناسبك: بيتضافوا لحسابك كحملة ببيانات التواصل المتاحة."
        }
      />
      <Callout tone="info" icon={<Users className="mt-1 size-4 shrink-0" aria-hidden />}>
        المكتبة مشتركة بين كل حسابات جوميكسو، مش حصرية لحساب واحد. حملاتك وخططك نفسها مش بتظهر لحد تاني.
      </Callout>

      <section className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card sm:grid-cols-3 [&>*]:bg-card" aria-label="صلاحيتك">
        <div className="p-5">
          <p className="text-meta text-muted-foreground">المتاح ليك</p>
          <p className="mt-2 text-sm font-semibold leading-6">{scope}</p>
        </div>
        <div className="p-5">
          <p className="text-meta text-muted-foreground">{paid ? "رصيد عملاءك" : "العملاء اللي تقدر تاخدهم"}</p>
          <p className="num mt-2 text-kpi font-semibold text-foreground">{remaining == null ? "من غير حد" : formatNumber(remaining)}</p>
          {paid ? (
            <p className="mt-1.5 text-meta text-muted-foreground">
              كل عميل تاخده من المكتبة بيتحسب من رصيدك زي الحملة بالظبط.{" "}
              <Link href="/dashboard/credits" className="font-semibold text-primary underline-offset-4 hover:underline">
                زوّد رصيدك
              </Link>
            </p>
          ) : used != null ? (
            <>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-primary" style={{ width: `${used}%` }} />
              </div>
              <p className="num mt-1.5 text-meta text-muted-foreground">خدت {formatNumber(access.leadsTaken)} من {formatNumber(access.leadLimit!)}</p>
            </>
          ) : (
            <p className="mt-1.5 text-meta text-muted-foreground">خدت {formatNumber(access.leadsTaken)} لحد دلوقتي</p>
          )}
        </div>
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-meta text-muted-foreground">
            {basic ? <Sparkles className="h-4 w-4" aria-hidden /> : <CalendarClock className="h-4 w-4" aria-hidden />}
            {basic ? "مستوى الوصول" : "الصلاحية"}
          </p>
          {basic ? (
            <>
              <p className="mt-2 text-sm font-semibold">وصول أساسي — بحث بالنوع والمنطقة</p>
              <p className="mt-1.5 text-meta text-muted-foreground">
                الفلترة المتقدمة والتقييم ووسايل التواصل لكل عميل في{" "}
                <Link href="/pricing#packages" className="font-semibold text-primary underline-offset-4 hover:underline">
                  باقة التوسع
                </Link>
                .
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm font-semibold">{access.expiresAt ? `لحد ${formatDate(access.expiresAt, false)}` : "مفتوحة"}</p>
              <p className="mt-1.5 text-meta text-muted-foreground">العملاء اللي عندك بالفعل مش بيتحسبوا تاني.</p>
            </>
          )}
        </div>
      </section>

      {paid && open && remaining === 0 ? (
        <Callout tone="info" title="رصيد عملاءك خلص">
          تقدر تدوّر في المكتبة عادي، وعشان تاخد عملاء{" "}
          <Link href="/dashboard/credits" className="font-semibold underline underline-offset-4">
            زوّد رصيدك
          </Link>
          .
        </Callout>
      ) : null}

      {access.state === "EXHAUSTED" ? (
        <Callout tone="info" title="خدت كل حصتك من المكتبة">
          العملاء اللي خدتهم موجودين في حملاتك. لو محتاج زيادة، كلّمنا.
        </Callout>
      ) : access.state === "EXPIRED" ? (
        <Callout tone="info" title="صلاحية المكتبة انتهت">
          العملاء اللي خدتهم فاضلين في حسابك. كلّمنا لو محتاج تمدّها.
        </Callout>
      ) : null}

      {open ? (
        <>
          <DcFilterBar
            value={filters}
            onChange={(f) => {
              setFilters(f)
              setPage(1)
            }}
            allowedTypes={access.categoryKeys}
            allowedGovs={access.governorateKeys}
            basic={basic}
          />
          <Panel
            title={data ? `${formatNumber(data.total)} عميل متاح بالفلاتر دي` : "العملاء"}
            description={basic ? "بيانات التواصل بتظهر بعد ما تاخد العميل." : "بيانات التواصل بتظهر بعد ما تاخد العميل. الأيقونات بتوريك المتاح لكل واحد."}
            actions={
              data?.total && cap > 0 ? (
                <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)} disabled={busy}>
                  <Download aria-hidden />
                  خد عدد من أول القايمة
                </Button>
              ) : undefined
            }
          >
            {error ? (
              <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
            ) : isLoading && !data ? (
              <LoadingRows rows={8} />
            ) : !data?.items.length ? (
              <EmptyState icon={<SearchX />} title="مفيش عملاء بالفلاتر دي" description="شيل فلتر أو اتنين، أو اختار منطقة أوسع." />
            ) : (
              <>
                <DataTable
                  caption="عملاء المكتبة"
                  rows={data.items}
                  renderCard={(r) => (
                    <label className={cn(cardBase, "flex min-h-11 items-start gap-3 p-4", r.owned ? "opacity-70" : "cursor-pointer")}>
                      {r.owned ? <CheckCircle2 className="mt-1 size-5 shrink-0 text-success" aria-label="عندك بالفعل" /> : <Checkbox className="mt-1" checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`اختار ${r.displayName}`} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold text-foreground">{r.displayName}</span>
                        <span className="mt-0.5 block truncate text-meta text-muted-foreground">
                          {typeName(r.categoryKey ?? "")} · {areaName(r.governorateKey, r.cityKey, r.districtKey)}
                        </span>
                        {r.has ? (
                          <span className="mt-2 flex items-center gap-3">
                            <ChannelIcons has={r.has} />
                            <RatingCell rating={r.rating} count={r.reviewCount} />
                          </span>
                        ) : null}
                        {r.owned ? <StatusPill label="عندك بالفعل" tone="success" className="mt-2" /> : null}
                      </span>
                    </label>
                  )}
                  className={basic ? "[&_table]:min-w-[36rem]" : "[&_table]:min-w-[52rem]"}
                  head={[
                    <Checkbox
                      key="all"
                      checked={allOnPage}
                      disabled={!selectable.length}
                      onCheckedChange={(c) =>
                        setPicked((s) => {
                          const n = new Set(s)
                          for (const r of selectable) {
                            if (c) {
                              if (n.size < cap) n.add(r.id)
                            } else n.delete(r.id)
                          }
                          return n
                        })
                      }
                      aria-label="اختار كل الصفحة"
                    />,
                    "العميل",
                    "النوع",
                    "المنطقة",
                    ...(basic ? [] : ["المتاح للتواصل", "التقييم"]),
                  ]}
                >
                  {data.items.map((r) => (
                    <tr key={r.id} className={r.owned ? "opacity-60" : "cursor-pointer"} onClick={() => !r.owned && toggle(r.id)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        {r.owned ? (
                          <CheckCircle2 className="size-4 text-success" aria-label="عندك بالفعل" />
                        ) : (
                          <Checkbox checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`اختار ${r.displayName}`} />
                        )}
                      </td>
                      <td className="max-w-[18rem]">
                        <span className="block truncate font-semibold text-foreground">{r.displayName}</span>
                        {r.owned ? <StatusPill label="عندك بالفعل" tone="success" className="mt-1" /> : null}
                      </td>
                      <td className="max-w-[12rem]">
                        <TypeCell categoryKey={r.categoryKey} />
                      </td>
                      <td className="max-w-[14rem] truncate">{areaName(r.governorateKey, r.cityKey, r.districtKey)}</td>
                      {r.has ? (
                        <>
                          <td>
                            <ChannelIcons has={r.has} />
                          </td>
                          <td>
                            <RatingCell rating={r.rating} count={r.reviewCount} />
                          </td>
                        </>
                      ) : null}
                    </tr>
                  ))}
                </DataTable>
                <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
              </>
            )}
          </Panel>

          {picked.size ? (
            <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-3 rounded-2xl border border-border bg-popover px-4 py-3 shadow-raised" role="region" aria-label="العملاء المختارين">
              <span className="num text-sm font-semibold text-foreground">اخترت {formatNumber(picked.size)} عميل</span>
              <Button size="sm" disabled={busy} onClick={() => take({ businessIds: [...picked] })}>
                {busy ? "بنضيفهم…" : paid ? `ضيفهم لحسابي (${formatNumber(picked.size)} من رصيدك)` : "ضيفهم لحسابي"}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPicked(new Set())}>
                الغِ الاختيار
              </Button>
            </div>
          ) : null}

          {bulkOpen && data ? <BulkTake max={Math.min(cap, data.total)} paid={paid} busy={busy} onClose={() => setBulkOpen(false)} onTake={(count) => take({ filters, count })} /> : null}
        </>
      ) : null}
    </Page>
  )
}

function BulkTake({ max, paid, busy, onClose, onTake }: { max: number; paid: boolean; busy: boolean; onClose: () => void; onTake: (n: number) => void }) {
  const [n, setN] = useState(Math.min(50, max))
  const presets = [25, 50, 100, 200, 500].filter((p) => p <= max)
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>تاخد كام عميل؟</DialogTitle>
          <DialogDescription>
            بناخد أول العملاء اللي بيطابقوا الفلاتر والترتيب الحاليين، ونتخطى اللي عندك بالفعل. بيتضافوا لحسابك كحملة جديدة
            {paid ? "، وكل عميل بيتحسب من رصيدك." : "."}
          </DialogDescription>
        </DialogHeader>
        <CountInput id="dc-take" value={n} onChange={setN} presets={presets.length ? presets : [max]} min={1} max={max} unit="عميل" label="عدد العملاء" />
        <DialogFooter className="gap-2 sm:justify-start">
          <Button disabled={busy} onClick={() => onTake(n)}>
            {busy ? "بنضيفهم…" : `ضيف ${formatNumber(n)} عميل`}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            رجوع
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
