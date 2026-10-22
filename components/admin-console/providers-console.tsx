"use client"

import useSWR from "swr"
import { AlertTriangle, CheckCircle2, Plug, Power } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, SectionTitle, cardBase } from "@/components/kit"
import { Note, errMsg } from "./shared"
import { RoutingPolicyPanel } from "./routing-policy-panel"
import { ProviderCard } from "./provider-card"
import { ProviderBenchmark, ProviderSimulator } from "./simulator-benchmark"
import type { ProvidersResponse } from "./types"

export function ProvidersConsole() {
  const { data, error, isLoading, mutate } = useSWR<ProvidersResponse>("/api/admin/providers", fetcher, { revalidateOnFocus: false })
  const refresh = () => void mutate()

  return (
    <Page>
      <PageHeader title="مصادر البيانات ومحركات البحث" icon={<Plug />} hue="teal" description="تحكم في المصادر المثبتة، التوجيه، الحقوق، السقوف والتكلفة — من غير تعديل كود." />
      <Note tone="warning">
        <strong>التغييرات بتطبق على عمليات البحث الجديدة بس.</strong> أي بحث شغال بيكمل بنسخة ثابتة (snapshot) من المصدر والسياسة والسقوف اللي بدأ بيها. مينفعش تضيف مصدر بالاسم — بس المصادر اللي الـ adapter
        بتاعها متثبت ومتختبر في الكود. المفاتيح السرية بتتضبط كـ env vars على السيرفر وبتظهر هنا مخفية بس.
      </Note>

      {error ? (
        <ErrorState message={errMsg(error)} onRetry={refresh} />
      ) : isLoading || !data ? (
        <LoadingRows rows={6} />
      ) : (
        <>
          <KpiStrip
            className="card-sheen"
            items={[
              { label: "المصادر المتسجلة", value: formatNumber(data.providers.length), hue: "teal", icon: <Plug />, hint: data.installedNotConfigured.length ? `${formatNumber(data.installedNotConfigured.length)} adapter مش متسجل` : undefined },
              { label: "مفعّلة", value: formatNumber(data.providers.filter((r) => r.provider.enabled).length), hue: "blue", icon: <Power /> },
              { label: "مؤهلة للبحث الجديد", value: formatNumber(data.providers.filter((r) => r.eligibility.eligible).length), hue: "emerald", icon: <CheckCircle2 /> },
              { label: "أعطال آخر 24 ساعة", value: formatNumber(data.providers.reduce((s, r) => s + r.failures24h, 0)), hue: "coral", icon: <AlertTriangle /> },
            ]}
          />

          <RoutingPolicyPanel providers={data.providers} onChanged={refresh} />

          <section aria-labelledby="providers-list" className="space-y-3">
            <SectionTitle>
              <span id="providers-list">
                المصادر <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatNumber(data.providers.length)}</span>
              </span>
            </SectionTitle>
            {data.installedNotConfigured.length ? (
              <Note>
                Adapters متثبتة لكن مش متسجلة كمصدر في قاعدة البيانات: <span className="font-mono text-xs">{data.installedNotConfigured.join("، ")}</span> — بتتسجل عن طريق الـ seed (npm run db:seed).
              </Note>
            ) : null}
            {data.providers.length === 0 ? (
              <div className={cardBase}>
                <EmptyState icon={<Plug />} title="مفيش مصادر متسجلة" description="شغّل الـ seed عشان تتسجل المصادر المثبتة." />
              </div>
            ) : (
              data.providers.map((row) => <ProviderCard key={row.provider.key} row={row} onChanged={refresh} />)
            )}
          </section>

          <ProviderSimulator />
          <ProviderBenchmark providers={data.providers} onDone={refresh} />
        </>
      )}
    </Page>
  )
}
