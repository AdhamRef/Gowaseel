"use client"

import { useState } from "react"
import useSWR from "swr"
import { AlertTriangle, CheckCircle2, ChevronLeft, Plug, Power } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill, focusRing } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
import { RecordTable } from "@/components/admin-app/table-helpers"
import { cn } from "@/lib/utils"
import { HEALTH_LABELS, Note, egp, errMsg } from "./shared"
import { RoutingPolicyPanel } from "./routing-policy-panel"
import { ProviderDetail } from "./provider-card"
import { ProviderBenchmark, ProviderSimulator } from "./simulator-benchmark"
import type { ProviderConsoleRow, ProvidersResponse } from "./types"

/** One word for the owner: is this source working for new campaigns or not? */
function ProviderState({ row }: { row: ProviderConsoleRow }) {
  const p = row.provider
  if (!row.installed) return <StatusPill tone="neutral" label="مش متثبت" />
  if (!p.enabled) return <StatusPill tone="neutral" label="متوقف" />
  if (!row.eligibility.eligible) return <StatusPill tone="danger" label="مفعّل بس مش جاهز" dot />
  if (p.health === "DOWN" || p.health === "DEGRADED") return <StatusPill tone={HEALTH_LABELS[p.health].tone} label={HEALTH_LABELS[p.health].label} dot />
  return <StatusPill tone="success" label={p.isDemo ? "شغال (تجريبي)" : "شغال"} dot />
}

function SpendToday({ row }: { row: ProviderConsoleRow }) {
  const cap = row.provider.dailySpendCapEgp
  if (!row.installed) return <span className="text-muted-foreground">—</span>
  if (row.pricing?.freeMode) return <span className="text-muted-foreground">مجاني</span>
  return (
    <span className="num whitespace-nowrap">
      <span className="font-semibold text-foreground">{egp(row.spend.today)}</span>
      <span className="text-muted-foreground"> {cap > 0 ? `من ${egp(cap)}` : "من غير سقف"}</span>
    </span>
  )
}

export function ProvidersConsole() {
  const { data, error, mutate } = useSWR<ProvidersResponse>("/api/admin/providers", fetcher, { revalidateOnFocus: false })
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [tab, setTab] = useState<"sources" | "routing" | "test">("sources")
  const refresh = () => void mutate()
  const rows = [...(data?.providers ?? [])].sort((a, b) => Number(b.provider.enabled) - Number(a.provider.enabled) || a.provider.priority - b.provider.priority)
  const selected = rows.find((r) => r.provider.key === openKey) ?? null

  return (
    <Page>
      <PageHeader title="مصادر البيانات" description="مين بيجيب العملاء، حالته إيه، وبيصرف كام. أي تغيير بيطبّق على الحملات الجديدة بس." />

      {error ? (
        <ErrorState message={errMsg(error)} onRetry={refresh} />
      ) : !data ? (
        <LoadingRows rows={6} />
      ) : (
        <>
          <AdminTabs
            label="أقسام مصادر البيانات"
            value={tab}
            onChange={setTab}
            options={[
              { value: "sources", label: "المصادر" },
              { value: "routing", label: "قواعد الاختيار" },
              { value: "test", label: "قارن وجرّب" },
            ]}
          />

          {tab === "sources" ? (
          <>
          <StageStrip
            items={[
              { label: "المصادر", value: formatNumber(rows.length), hue: "slate", icon: <Plug /> },
              { label: "مفعّلة", value: formatNumber(rows.filter((r) => r.provider.enabled).length), hue: "blue", icon: <Power /> },
              { label: "جاهزة للحملات", value: formatNumber(rows.filter((r) => r.eligibility.eligible).length), hue: "emerald", icon: <CheckCircle2 /> },
              { label: "أعطال آخر 24 ساعة", value: formatNumber(rows.reduce((s, r) => s + r.failures24h, 0)), hue: rows.some((r) => r.failures24h) ? "coral" : "slate", icon: <AlertTriangle /> },
            ]}
          />

          <Panel title="المصادر" description="اضغط على أي مصدر تشوف تفاصيله وتعدّله.">
            {rows.length === 0 ? (
              <EmptyState icon={<Plug />} title="مفيش مصادر متسجلة" description="المصادر المثبتة بتتسجل من السيرفر (npm run db:seed)." />
            ) : (
              <RecordTable
                caption="مصادر البيانات"
                rows={rows}
                rowKey={(r) => r.provider.key}
                columns={[
                  {
                    head: "المصدر",
                    card: "title",
                    cell: (r) => (
                      <button type="button" onClick={() => setOpenKey(r.provider.key)} className={cn("inline-flex min-h-11 items-center rounded-sm text-start font-semibold text-primary hover:text-primary-hover hover:underline md:min-h-0", focusRing)}>
                        {r.provider.name}
                      </button>
                    ),
                  },
                  { head: "الحالة", card: "aside", cell: (r) => <ProviderState row={r} /> },
                  { head: "الأولوية", card: "hide", end: true, cell: (r) => <span className="num">{r.provider.priority}</span> },
                  { head: "أعطال 24 ساعة", end: true, cell: (r) => <span className={cn("num", r.failures24h && "font-semibold text-destructive-ink")}>{formatNumber(r.failures24h)}</span> },
                  { head: "تكلفة 1000 مؤهل", card: "hide", end: true, cell: (r) => <span className="num whitespace-nowrap">{r.metrics30d.costPer1000QualifiedEgp === null ? "—" : egp(r.metrics30d.costPer1000QualifiedEgp)}</span> },
                  { head: "صرف النهارده", end: true, cell: (r) => <SpendToday row={r} /> },
                  {
                    head: "",
                    card: "hide",
                    end: true,
                    cell: (r) => (
                      <Button size="sm" variant="ghost" onClick={() => setOpenKey(r.provider.key)} aria-label={`افتح ${r.provider.name}`}>
                        افتح <ChevronLeft aria-hidden />
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </Panel>

          {data.installedNotConfigured.length ? (
            <Note>
              مصادر متثبتة ولسه ما اتسجلتش: <span dir="ltr" className="num">{data.installedNotConfigured.join(", ")}</span>. بتتسجل من السيرفر (npm run db:seed).
            </Note>
          ) : null}

          </>
          ) : tab === "routing" ? (
            <RoutingPolicyPanel providers={data.providers} onChanged={refresh} />
          ) : (
            <>
              <ProviderSimulator />
              <ProviderBenchmark providers={data.providers} onDone={refresh} />
            </>
          )}

          <Sheet open={!!selected} onOpenChange={(o) => !o && setOpenKey(null)}>
            <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-[34rem]">
              <SheetHeader className="sr-only">
                <SheetTitle>{selected?.provider.name ?? "المصدر"}</SheetTitle>
                <SheetDescription>حالة المصدر وصرفه وإعداداته.</SheetDescription>
              </SheetHeader>
              {selected ? <div className="pt-14"><ProviderDetail key={selected.provider.key} row={selected} onChanged={refresh} /></div> : null}
            </SheetContent>
          </Sheet>
        </>
      )}
    </Page>
  )
}
