"use client"

import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, MapPin, Plus, Target } from "lucide-react"
import { PLAN } from "@/content/copy"
import { fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/components/admin-app/shared"

interface Row {
  id: string
  status: keyof typeof PLAN.list.status
  generatedAt: string | null
  presentation: { headline: string; area: string; categories: { key: string; label: string }[] } | null
}

const TONE: Record<Row["status"], "neutral" | "info" | "success" | "warning" | "danger" | "brand"> = {
  DRAFT: "neutral", CONFIGURING: "info", READY: "brand", PAYMENT_PENDING: "warning", PAID: "success",
  GENERATING: "info", COMPLETED: "success", FAILED: "danger", CANCELED: "neutral",
}

/** The customer's saved audience plans (presentation only). Opening one never calls the AI. */
export function PlansList() {
  const { data, error, isLoading, mutate } = useSWR<{ plans: Row[] }>("/api/plans", fetcher)
  const L = PLAN.list
  return (
    <Page>
      <PageHeader
        title={L.title}
        description={L.description}
        icon={<Target />}
        hue="blue"
        actions={
          <Button asChild>
            <Link href="/start">
              <Plus aria-hidden /> {L.create}
            </Link>
          </Button>
        }
      />
      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <LoadingRows rows={4} />
      ) : !data.plans.length ? (
        <EmptyState icon={<Target />} title={L.empty} description={L.emptyHint} action={<Button asChild><Link href="/start">{L.create}</Link></Button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.plans.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/plans/${p.id}`} className="block h-full rounded-2xl border border-border bg-card p-5 transition-[border-color,box-shadow] hover:border-[#3A4E80] hover:shadow-[0_12px_32px_-18px_rgba(0,0,0,0.8)]">
                <div className="flex items-center justify-between gap-3">
                  <StatusPill label={L.status[p.status]} tone={TONE[p.status]} />
                  {p.generatedAt ? <span className="text-xs text-muted-foreground">{formatDate(p.generatedAt, false)}</span> : null}
                </div>
                <p className="mt-3 font-bold leading-7 text-foreground">{p.presentation?.headline ?? L.status.DRAFT}</p>
                {p.presentation ? (
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    {p.presentation.categories.slice(0, 3).map((c) => (
                      <span key={c.key} className="rounded-full bg-cta/15 px-2.5 py-1 font-semibold text-link-ink">
                        {c.label}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 font-semibold text-foreground/80">
                      <MapPin className="h-3 w-3" aria-hidden /> {p.presentation.area}
                    </span>
                  </div>
                ) : null}
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-link-ink">
                  {L.open} <ArrowLeft className="h-4 w-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
