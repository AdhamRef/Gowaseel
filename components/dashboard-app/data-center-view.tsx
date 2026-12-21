"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { CalendarClock, CheckCircle2, Database, Download, Lock, SearchX, Sparkles, Users } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { getGovernorate } from "@/server/taxonomy/geo"
import { Callout, DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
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
      else toast.error(`تقدر تختار لحد ${formatNumber(cap)} شركة المرة دي`)
      return n
    })

  const take = (body: { businessIds?: string[]; filters?: DcFilters; count?: number }) =>
    run(async () => {
      try {
        const res = await api<{ jobId: string; taken: number }>("/api/data-center/take", { body, idempotencyKey: newIdempotencyKey() })
        toast.success(`اتضافت ${formatNumber(res.taken)} شركة لحسابك كحملة جديدة`)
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
        <PageHeader title="مكتبة جوميكسو" icon={<Database />} hue="plum" />
        <EmptyState
          icon={<Lock />}
          title="المكتبة مش مفتوحة لحسابك"
          description="مكتبة جوميكسو فيها شركات جاهزة تدوّر فيها وتفلترها في أي وقت، غير حملاتك. بتتفتح مع باقة النمو أو باقة التوسع."
          action={<Button asChild><Link href="/pricing#packages">شوف الباقات</Link></Button>}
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
        icon={<Database />}
        hue="plum"
        description={
          basic
            ? "شركات جاهزة من مكتبة جوميكسو. دوّر بالاسم أو النوع أو المحافظة، وخد اللي يناسبك — بتتضاف لحسابك كحملة ببيانات التواصل المتاحة."
            : "شركات جاهزة من مكتبة جوميكسو. شوف الأنواع والمناطق والتقييم ووسايل التواصل المتاحة، وخد اللي يناسبك — بتتضاف لحسابك كحملة ببيانات التواصل المتاحة."
        }
      />
      <p className="flex items-start gap-2 rounded-xl bg-cta/[0.07] px-4 py-3 text-sm leading-6 text-foreground/85 ring-1 ring-inset ring-cta/20">
        <Users className="mt-0.5 h-4 w-4 shrink-0 text-link-ink" aria-hidden />
        المكتبة مشتركة بين عملاء جوميكسو — مش حصرية لحساب واحد. بيانات الحملات والخطط الخاصة بكل عميل مش بتظهر لحد تاني.
      </p>

      <section className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-3 [&>*]:bg-card" aria-label="صلاحيتك">
        <div className="p-5">
          <p className="text-sm text-muted-foreground">المتاح ليك</p>
          <p className="mt-2 text-sm font-semibold leading-6">{scope}</p>
        </div>
        <div className="p-5">
          <p className="text-sm text-muted-foreground">{paid ? "رصيدك من الشركات" : "الشركات اللي تقدر تاخدها"}</p>
          <p className="mt-2 text-[1.5rem] font-bold leading-none tabular-nums">{remaining == null ? "من غير حد" : formatNumber(remaining)}</p>
          {paid ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              كل شركة تاخدها من المكتبة بتتحسب من رصيدك زي الحملة بالظبط.{" "}
              <Link href="/dashboard/credits" className="font-medium text-link-ink underline-offset-4 hover:underline">
                اشحن رصيد
              </Link>
            </p>
          ) : used != null ? (
            <>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden>
                <div className="h-full rounded-full bg-cta" style={{ width: `${used}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">خدت {formatNumber(access.leadsTaken)} من {formatNumber(access.leadLimit!)}</p>
            </>
          ) : (
            <p className="mt-1.5 text-xs text-muted-foreground">خدت {formatNumber(access.leadsTaken)} لحد دلوقتي</p>
          )}
        </div>
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {basic ? <Sparkles className="h-4 w-4" aria-hidden /> : <CalendarClock className="h-4 w-4" aria-hidden />}
            {basic ? "مستوى الوصول" : "الصلاحية"}
          </p>
          {basic ? (
            <>
              <p className="mt-2 text-sm font-semibold">وصول أساسي — بحث بالنوع والمنطقة</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                الفلترة المتقدمة والتقييم ووسايل التواصل لكل شركة في{" "}
                <Link href="/pricing#packages" className="font-medium text-link-ink underline-offset-4 hover:underline">
                  باقة التوسع
                </Link>
                .
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm font-semibold">{access.expiresAt ? `لحد ${formatDate(access.expiresAt, false)}` : "مفتوحة"}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">الشركات اللي عندك بالفعل مش بتتحسب تاني.</p>
            </>
          )}
        </div>
      </section>

      {paid && open && remaining === 0 ? (
        <Callout tone="info" title="رصيد الشركات خلص">
          تقدر تدوّر في المكتبة عادي، وعشان تاخد شركات{" "}
          <Link href="/dashboard/credits" className="font-medium underline underline-offset-4">
            اشحن رصيدك
          </Link>
          .
        </Callout>
      ) : null}

      {access.state === "EXHAUSTED" ? (
        <Callout tone="info" title="خدت كل حصتك من مركز البيانات">
          الشركات اللي خدتها موجودة في حملاتك. لو محتاج زيادة، كلّمنا.
        </Callout>
      ) : access.state === "EXPIRED" ? (
        <Callout tone="info" title="صلاحية مركز البيانات انتهت">
          الشركات اللي خدتها فاضلة في حسابك. كلّمنا لو محتاج تمدّها.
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
            title={data ? `${formatNumber(data.total)} شركة متاحة بالفلاتر دي` : "الشركات"}
            description={basic ? "بيانات التواصل بتظهر بعد ما تاخد الشركة." : "بيانات التواصل بتظهر بعد ما تاخد الشركة. الأيقونات بتوريك المتاح لكل شركة."}
            actions={
              data?.total && cap > 0 ? (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setBulkOpen(true)} disabled={busy}>
                  <Download className="h-4 w-4" aria-hidden />
                  خد أول عدد من النتايج
                </Button>
              ) : undefined
            }
          >
            {error ? (
              <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
            ) : isLoading && !data ? (
              <LoadingRows rows={8} />
            ) : !data?.items.length ? (
              <EmptyState icon={<SearchX />} title="مفيش شركات بالفلاتر دي" description="جرّب تشيل فلتر أو تختار منطقة أوسع." />
            ) : (
              <>
                <DataTable
                  caption="شركات مركز البيانات"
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
                    "الشركة",
                    "النوع",
                    "المنطقة",
                    ...(basic ? [] : ["المتاح للتواصل", "التقييم"]),
                  ]}
                >
                  {data.items.map((r) => (
                    <tr key={r.id} className={r.owned ? "opacity-60" : "cursor-pointer"} onClick={() => !r.owned && toggle(r.id)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        {r.owned ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-label="عندك بالفعل" />
                        ) : (
                          <Checkbox checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`اختار ${r.displayName}`} />
                        )}
                      </td>
                      <td className="max-w-[18rem]">
                        <span className="block truncate font-semibold">{r.displayName}</span>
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
            <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-3 rounded-2xl border border-border bg-popover px-4 py-3 shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_16px_36px_-12px_rgba(0,0,0,0.75)]" role="region" aria-label="الشركات المختارة">
              <span className="text-sm font-semibold tabular-nums">اخترت {formatNumber(picked.size)} شركة</span>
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
      <DialogContent dir="rtl" className="rounded-2xl sm:max-w-md">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>تاخد كام شركة؟</DialogTitle>
          <DialogDescription>
            بناخد أول الشركات اللي بتطابق الفلاتر والترتيب الحاليين، ونتخطى اللي عندك بالفعل. بتتضاف لحسابك كحملة جديدة
            {paid ? "، وكل شركة بتتحسب من رصيدك." : "."}
          </DialogDescription>
        </DialogHeader>
        <CountInput id="dc-take" value={n} onChange={setN} presets={presets.length ? presets : [max]} min={1} max={max} unit="شركة" label="عدد الشركات" />
        <DialogFooter className="gap-2 sm:justify-start">
          <Button disabled={busy} onClick={() => onTake(n)}>
            {busy ? "بنضيفهم…" : `ضيف ${formatNumber(n)} شركة`}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            رجوع
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
