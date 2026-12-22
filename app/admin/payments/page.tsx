"use client"

import Link from "next/link"
import { Suspense } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { ChevronLeft, SearchX } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { errorMessage, KIND_LABELS, Pager } from "@/components/admin-app/shared"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
import { SearchField } from "@/components/admin-app/table-helpers"
import { QueueEmpty, QueueTable, RecoveryPanel, type QueueItem, type RecoveryResponse } from "@/components/admin-app/payment-queue"
import { ADMIN_ORDER_STATUS, ageText, counted, orderHref } from "@/components/admin-app/queue-logic"

interface QueueResponse {
  total: number
  page: number
  pageSize: number
  counts: Record<string, number>
  summary?: { pendingReview: number; needsInfo: number; oldestWaitingMinutes: number | null }
  nextPendingOrderId: string | null
  items: QueueItem[]
}

type Tab = "pending" | "info" | "recovery" | "history"
const HISTORY = ["APPROVED", "REJECTED", "AWAITING_TRANSFER", "EXPIRED", "CANCELLED"] as const

/** `?status=` links from the overview, emails and bookmarks keep working. */
function tabOf(status: string, view: string): Tab {
  if (view === "recovery") return "recovery"
  if (status === "NEEDS_INFO") return "info"
  if ((HISTORY as readonly string[]).includes(status)) return "history"
  return "pending"
}

function PaymentsInbox() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const status = sp.get("status") ?? ""
  const tab = tabOf(status, sp.get("view") ?? "")
  const kind = sp.get("kind") ?? ""
  const flagged = sp.get("flagged") === "true"
  const q = sp.get("q") ?? ""
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1)

  function setParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k)
      else next.set(k, v)
    }
    if (!("page" in patch)) next.delete("page")
    const s = next.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }
  const openTab = (t: Tab) => router.replace(t === "pending" ? pathname : t === "info" ? `${pathname}?status=NEEDS_INFO` : t === "recovery" ? `${pathname}?view=recovery` : `${pathname}?status=APPROVED`, { scroll: false })

  const qs = new URLSearchParams({ status: tab === "pending" || tab === "recovery" ? "PENDING_REVIEW" : status })
  if (tab !== "recovery") {
    if (kind) qs.set("kind", kind)
    if (flagged) qs.set("flagged", "true")
    if (q) qs.set("q", q)
    if (page > 1) qs.set("page", String(page))
  }
  const { data, error, mutate } = useSWR<QueueResponse>(`/api/admin/payments?${qs.toString()}`, fetcher, { refreshInterval: 30_000 })
  const recovery = useSWR<RecoveryResponse>("/api/admin/payments?view=recovery", fetcher, { refreshInterval: 120_000 })

  const pending = data?.summary?.pendingReview ?? data?.counts?.PENDING_REVIEW ?? 0
  const oldest = data?.summary?.oldestWaitingMinutes ?? null
  const hasFilters = !!(kind || flagged || q)

  return (
    <Page>
      <PageHeader
        title="صندوق التحويلات"
        description={
          !data
            ? "التحويلات اللي مستنية مراجعتك، والأقدم فوق."
            : pending > 0
              ? `${counted(pending, "تحويل واحد مستنيك", "تحويلين مستنيينك", "تحويلات مستنياك", "تحويل مستنيك")}${oldest !== null ? `، وأقدمهم مستني من ${ageText(oldest)}` : ""}.`
              : "مفيش تحويلات مستنية مراجعتك دلوقتي."
        }
        actions={
          tab === "pending" && data?.nextPendingOrderId ? (
            <Button asChild className="max-sm:w-full">
              <Link href={orderHref(data.nextPendingOrderId)}>
                ابدأ بالأقدم <ChevronLeft aria-hidden />
              </Link>
            </Button>
          ) : undefined
        }
      />

      <AdminTabs<Tab>
        label="أقسام صندوق التحويلات"
        value={tab}
        onChange={openTab}
        options={[
          { value: "pending", label: "مستني مراجعتك", count: data ? pending : undefined },
          { value: "info", label: "مستنيين رد العميل", count: data ? (data.counts.NEEDS_INFO ?? 0) : undefined },
          { value: "recovery", label: "ما دفعوش لسه", count: recovery.data?.items.length },
          { value: "history", label: "السجل" },
        ]}
      />

      {tab === "recovery" ? (
        <Panel>
          <RecoveryPanel swr={recovery} />
        </Panel>
      ) : (
        <Panel padded={false}>
          <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-6">
            <SearchField label="بحث برقم الطلب" placeholder="GW-..." ltr maxLength={40} value={q} onSearch={(v) => setParams({ q: v || null })} />
            {tab === "history" ? (
              <div className="grid grid-cols-2 gap-3 sm:flex">
                <Select value={status} onValueChange={(v) => setParams({ status: v })}>
                  <SelectTrigger aria-label="حالة الطلب" className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HISTORY.map((s) => (
                      <SelectItem key={s} value={s}>
                        {ADMIN_ORDER_STATUS[s].label} ({formatNumber(data?.counts?.[s] ?? 0)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={kind || "ALL"} onValueChange={(v) => setParams({ kind: v === "ALL" ? null : v })}>
                  <SelectTrigger aria-label="نوع الطلب" className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">كل الأنواع</SelectItem>
                    <SelectItem value="CREDITS">{KIND_LABELS.CREDITS}</SelectItem>
                    <SelectItem value="COURSE">{KIND_LABELS.COURSE}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <Label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-normal sm:ms-auto">
              <Checkbox checked={flagged} onCheckedChange={(c) => setParams({ flagged: c === true ? "true" : null })} />
              اللي عليها تنبيه بس
            </Label>
          </div>

          <div className="p-5 sm:p-6">
            {error ? (
              <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
            ) : !data ? (
              <LoadingRows />
            ) : data.items.length === 0 ? (
              hasFilters ? (
                <EmptyState
                  icon={<SearchX />}
                  title="مفيش طلبات بالفلاتر دي"
                  description="جرّب رقم طلب تاني أو امسح الفلاتر."
                  action={
                    <Button variant="outline" onClick={() => setParams({ q: null, kind: null, flagged: null })}>
                      امسح الفلاتر
                    </Button>
                  }
                />
              ) : tab === "pending" ? (
                <QueueEmpty />
              ) : (
                <EmptyState title={tab === "info" ? "مفيش طلبات مستنية رد العميل" : "مفيش طلبات هنا"} description={tab === "info" ? "لما تطلب معلومة من عميل، طلبه بيقعد هنا لحد ما يرد." : "جرّب حالة تانية من القايمة فوق."} />
              )
            ) : (
              <>
                <QueueTable items={data.items} showStatus={tab === "history"} />
                <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => setParams({ page: String(p) })} />
              </>
            )}
          </div>
        </Panel>
      )}
    </Page>
  )
}

export default function AdminPaymentsPage() {
  return (
    <Suspense
      fallback={
        <Page>
          <PageHeader title="صندوق التحويلات" />
          <LoadingRows />
        </Page>
      }
    >
      <PaymentsInbox />
    </Suspense>
  )
}
