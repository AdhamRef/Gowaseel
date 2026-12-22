"use client"

import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, MapPin, Plus, Target } from "lucide-react"
import { PLAN } from "@/content/copy"
import { fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, StatusPill, cardBase, focusRing } from "@/components/kit"
import { StatementGhostLine } from "@/components/kit/statement"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { errorMessage } from "@/components/dashboard-app/shared"

interface Row {
  id: string
  status: keyof typeof PLAN.list.status
  generatedAt: string | null
  presentation: { headline: string; area: string; categories: { key: string; label: string }[] } | null
}

const TONE: Record<Row["status"], "neutral" | "info" | "success" | "warning" | "danger" | "brand"> = {
  DRAFT: "neutral", CONFIGURING: "info", READY: "info", PAYMENT_PENDING: "warning", PAID: "success",
  GENERATING: "brand", COMPLETED: "success", FAILED: "danger", CANCELED: "neutral",
}

/** «خطط الاستهداف», not «خططي»: «خطة» next to «الباقات» reads as a pricing plan (app-ux D7). */
const PLANS_TITLE = "خطط الاستهداف"

/** The customer's saved audience plans (presentation only). Opening one never calls the AI. */
export function PlansList() {
  const { data, error, isLoading, mutate } = useSWR<{ plans: Row[] }>("/api/plans", fetcher)
  const L = PLAN.list
  return (
    <Page>
      <PageHeader
        title={PLANS_TITLE}
        description={L.description}
        actions={
          <Button asChild variant="outline">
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
        <EmptyState
          icon={<Target />}
          title={L.empty}
          description={L.emptyHint}
          preview={
            <ul className="divide-y divide-border rounded-lg border border-dashed border-border-strong bg-card text-start">
              <StatementGhostLine label="مطاعم · الجيزة" />
              <StatementGhostLine label="عيادات أسنان · المعادي" />
            </ul>
          }
          action={
            <Button asChild size="lg">
              <Link href="/start">
                {L.create} <ArrowLeft aria-hidden />
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.plans.map((p) => (
            <li key={p.id}>
              <Link
                href={`/dashboard/plans/${p.id}`}
                className={cn(cardBase, "flex h-full flex-col p-5 transition-[border-color,box-shadow] duration-[var(--dur-2)] [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg", focusRing)}
              >
                <div className="flex items-center justify-between gap-3">
                  <StatusPill label={L.status[p.status]} tone={TONE[p.status]} dot />
                  {p.generatedAt ? <span className="text-meta text-subtle-foreground">{formatDate(p.generatedAt, false)}</span> : null}
                </div>
                <p className="mt-3 text-base font-semibold text-foreground">{p.presentation?.headline ?? L.status.DRAFT}</p>
                {p.presentation ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.presentation.categories.slice(0, 3).map((c) => (
                      <span key={c.key} className="inline-flex h-7 items-center rounded-full bg-accent px-2.5 text-xs font-semibold text-accent-foreground">
                        {c.label}
                      </span>
                    ))}
                    <span className="inline-flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-semibold text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden /> {p.presentation.area}
                    </span>
                  </div>
                ) : null}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
                  {L.open} <ArrowLeft className="size-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
