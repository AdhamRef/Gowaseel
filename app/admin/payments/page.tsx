"use client"

import Link from "next/link"
import { Suspense, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { CheckCircle2, Clock, CreditCard, HelpCircle, Hourglass, Search } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, ORDER_STATUS } from "@/lib/client/format"
import { DataTable, EmptyState, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, Panel, SkeletonBlock, StatusPill } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { errorMessage, FlagBadges, KIND_LABELS, Pager } from "@/components/admin-app/shared"

interface QueueItem {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  status: string
  amountMinor: number
  flags: string[]
  submissionCount: number
  createdAt: string
  updatedAt: string
  user: { id: string; name: string | null; email: string } | null
}

interface QueueResponse {
  total: number
  page: number
  pageSize: number
  counts: Record<string, number>
  items: QueueItem[]
}

// "" = API default (PENDING_REVIEW + NEEDS_INFO).
const TABS: Array<{ value: string; label: string }> = [
  { value: "", label: "محتاجة إجراء" },
  { value: "PENDING_REVIEW", label: ORDER_STATUS.PENDING_REVIEW.label },
  { value: "NEEDS_INFO", label: ORDER_STATUS.NEEDS_INFO.label },
  { value: "AWAITING_TRANSFER", label: ORDER_STATUS.AWAITING_TRANSFER.label },
  { value: "APPROVED", label: ORDER_STATUS.APPROVED.label },
  { value: "REJECTED", label: ORDER_STATUS.REJECTED.label },
  { value: "EXPIRED", label: ORDER_STATUS.EXPIRED.label },
  { value: "CANCELLED", label: ORDER_STATUS.CANCELLED.label },
]

function PaymentsQueue() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const status = sp.get("status") ?? ""
  const kind = sp.get("kind") ?? ""
  const flagged = sp.get("flagged") === "true"
  const q = sp.get("q") ?? ""
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1)
  const [search, setSearch] = useState(q)

  function setParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k)
      else next.set(k, v)
    }
    if (!("page" in patch)) next.delete("page")
    router.replace(`${pathname}?${next.toString()}`)
  }

  const qs = new URLSearchParams()
  if (status) qs.set("status", status)
  if (kind) qs.set("kind", kind)
  if (flagged) qs.set("flagged", "true")
  if (q) qs.set("q", q)
  if (page > 1) qs.set("page", String(page))
  const { data, error, isLoading, mutate } = useSWR<QueueResponse>(`/api/admin/payments?${qs.toString()}`, fetcher, { refreshInterval: 30_000 })

  const counts = data?.counts ?? {}
  const countFor = (v: string) => (v === "" ? (counts.PENDING_REVIEW ?? 0) + (counts.NEEDS_INFO ?? 0) : counts[v] ?? 0)
  const hasFilters = !!(status || kind || flagged || q)

  return (
    <Page>
      <PageHeader
        title="مراجعة المدفوعات"
        icon={<CreditCard />}
        hue="violet"
        description="الصورة مجرد دليل من العميل، مش تأكيد. افتح كل طلب واتأكد إن التحويل وصل فعلًا في سجل محفظة فودافون كاش قبل ما توافق."
      />

      {!data ? (
        <SkeletonBlock className="h-[6.5rem]" />
      ) : (
        <KpiStrip
          className="card-sheen"
          items={[
            { label: ORDER_STATUS.PENDING_REVIEW.label, value: formatNumber(countFor("PENDING_REVIEW")), hue: "violet", icon: <Clock />, hint: "مستنية قرارك", href: "/admin/payments?status=PENDING_REVIEW" },
            { label: ORDER_STATUS.NEEDS_INFO.label, value: formatNumber(countFor("NEEDS_INFO")), hue: "amber", icon: <HelpCircle />, hint: "رجعت للعميل", href: "/admin/payments?status=NEEDS_INFO" },
            { label: ORDER_STATUS.AWAITING_TRANSFER.label, value: formatNumber(countFor("AWAITING_TRANSFER")), hue: "slate", icon: <Hourglass />, hint: "العميل لسه ما رفعش إثبات", href: "/admin/payments?status=AWAITING_TRANSFER" },
            { label: ORDER_STATUS.APPROVED.label, value: formatNumber(countFor("APPROVED")), hue: "emerald", icon: <CheckCircle2 />, href: "/admin/payments?status=APPROVED" },
          ]}
        />
      )}

      <Panel padded={false}>
        <div className="space-y-3 border-b border-border px-4 py-3">
          <div className="overflow-x-auto">
            <SegmentedTabs
              label="حالة الطلب"
              value={status || "ALL_ACTION"}
              onChange={(v) => setParams({ status: v === "ALL_ACTION" ? null : v })}
              options={TABS.map((t) => ({ value: t.value || "ALL_ACTION", label: t.label, count: countFor(t.value) }))}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Select value={kind || "ALL"} onValueChange={(v) => setParams({ kind: v === "ALL" ? null : v })}>
              <SelectTrigger id="kind-filter" aria-label="النوع" className="h-8 w-full text-[0.8125rem] sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">كل الأنواع</SelectItem>
                <SelectItem value="CREDITS">{KIND_LABELS.CREDITS}</SelectItem>
                <SelectItem value="COURSE">{KIND_LABELS.COURSE}</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex h-8 items-center gap-2 rounded-md border border-input bg-white px-2.5">
              <Checkbox id="flagged-only" checked={flagged} onCheckedChange={(c) => setParams({ flagged: c === true ? "true" : null })} />
              <Label htmlFor="flagged-only" className="text-[0.8125rem] font-normal">
                المعلّم عليها بس (محتاجة تحقيق)
              </Label>
            </div>
            <form
              className="flex flex-1 items-center gap-2 sm:justify-end"
              onSubmit={(e) => {
                e.preventDefault()
                setParams({ q: search.trim() || null })
              }}
            >
              <Label htmlFor="ref-search" className="sr-only">
                بحث برقم الطلب
              </Label>
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input id="ref-search" dir="ltr" value={search} maxLength={40} onChange={(e) => setSearch(e.target.value)} placeholder="GW-..." className="h-8 pr-8 text-[0.8125rem]" />
              </div>
              <Button type="submit" variant="outline" size="sm">
                بحث
              </Button>
            </form>
          </div>
        </div>

        <div className="p-4">
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          ) : isLoading || !data ? (
            <LoadingRows />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<CreditCard />}
              title={status === "" && !kind && !flagged && !q ? "مفيش طلبات مستنية إجراء" : "مفيش طلبات هنا"}
              description={status === "" && !kind && !flagged && !q ? "كل طلبات الدفع اتراجعت — هتظهر هنا أول ما عميل يرفع إثبات." : "مفيش طلبات مطابقة للفلاتر دي."}
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={() => {
                      setSearch("")
                      router.replace(pathname)
                    }}
                  >
                    مسح الفلاتر
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable caption="طلبات الدفع" head={["رقم الطلب", "المستخدم", "النوع", <span key="amt" className="block text-end">المبلغ المطلوب</span>, "الحالة", "اتعمل", "آخر تحديث", "تنبيهات"]}>
                {data.items.map((o) => {
                  const st = ORDER_STATUS[o.status] ?? { label: o.status, tone: "neutral" as const }
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/payments/${o.id}`} className="font-mono text-[0.8125rem] font-medium text-[#4338ca] hover:underline" dir="ltr">
                          {o.reference}
                        </Link>
                      </td>
                      <td>
                        <div className="font-medium text-foreground">{o.user?.name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground" dir="ltr">
                          {o.user?.email ?? ""}
                        </div>
                      </td>
                      <td className="text-muted-foreground">{KIND_LABELS[o.kind] ?? o.kind}</td>
                      <td className="text-end font-medium tabular-nums text-foreground">{formatEgp(o.amountMinor)}</td>
                      <td>
                        <StatusPill label={st.label} tone={st.tone} />
                      </td>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(o.createdAt)}</td>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(o.updatedAt)}</td>
                      <td>
                        <FlagBadges flags={o.flags} />
                      </td>
                    </tr>
                  )
                })}
              </DataTable>
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => setParams({ page: String(p) })} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}

export default function AdminPaymentsPage() {
  return (
    <Suspense
      fallback={
        <Page>
          <LoadingRows />
        </Page>
      }
    >
      <PaymentsQueue />
    </Suspense>
  )
}
