"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import useSWR from "swr"
import { ArrowDownLeft, ArrowLeft, ArrowUpLeft, ChevronLeft, CircleCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SkeletonBlock, focusRing, type KpiItem } from "@/components/kit"
import { Stage, StageCard, StageStat, stageButton, stageLink } from "@/components/kit/stage"
import { fetcher } from "@/lib/client/api"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { ProofThumb, WaitChip, snapshotName, type QueueItem } from "./payment-queue"
import { ageText, counted, orderHref } from "./queue-logic"

/** The page's key numbers on the blue panel. Takes the same items as the kit KpiStrip. */
export function StageStrip({ items, label = "ملخص سريع", note }: { items: KpiItem[]; label?: string; note?: ReactNode }) {
  return (
    <section aria-label={label} className="app-stage relative isolate overflow-hidden rounded-3xl p-5 shadow-md sm:p-7">
      <span aria-hidden className="hero-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <dl className={cn("grid grid-cols-2 gap-x-5 gap-y-6 lg:gap-x-8", items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
        {items.map((k) => {
          const Arrow = k.trend?.direction === "down" ? ArrowDownLeft : ArrowUpLeft
          return (
            <div key={k.label} className="min-w-0 border-s-2 border-white/25 ps-3.5 sm:ps-4">
              <dt className="text-meta leading-snug text-white/85">
                {k.href ? (
                  <Link href={k.href} className="-my-3 inline-flex min-h-11 items-center gap-0.5 rounded-sm underline decoration-white/40 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    {k.label}
                    <ChevronLeft className="size-4" aria-hidden />
                  </Link>
                ) : (
                  k.label
                )}
              </dt>
              <dd className="num mt-1.5 break-words text-h2 font-bold leading-tight text-white">{k.value}</dd>
              {k.trend || k.hint ? (
                <dd className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta leading-snug text-white/85">
                  {k.trend ? (
                    <span className="num inline-flex h-6 items-center gap-0.5 rounded-full bg-white/15 px-2 text-xs font-semibold text-white" aria-label={k.trend.label}>
                      <Arrow className="size-3.5" aria-hidden />
                      {k.trend.value}
                    </span>
                  ) : null}
                  {k.hint ? <span className="min-w-0">{k.hint}</span> : null}
                </dd>
              ) : null}
            </div>
          )
        })}
      </dl>
      {note ? <div className="mt-6 border-t border-white/20 pt-4 text-sm text-white/90">{note}</div> : null}
    </section>
  )
}

const personOf = (o: QueueItem) => o.user?.name || o.user?.email || "حساب محذوف"

/** Same request the payments inbox makes for its first page, so both share one cache entry. */
export const PENDING_KEY = "/api/admin/payments?status=PENDING_REVIEW"

/** Overview: who sent money and is waiting, oldest first. */
export function PaymentsStage({ pending, oldestMinutes, oldestOrderId, unpaid }: { pending: number; oldestMinutes: number | null; oldestOrderId: string | null; unpaid?: number }) {
  // Support staff cannot read the queue (403): they keep the count without the names.
  const { data, error } = useSWR<{ items: QueueItem[] }>(pending ? PENDING_KEY : null, fetcher, { refreshInterval: 30_000, shouldRetryOnError: false })

  if (!pending)
    return (
      <Stage labelledBy="pay-stage">
        <div className="flex items-start gap-4">
          <CircleCheck className="mt-1 size-9 shrink-0 text-white" strokeWidth={1.75} aria-hidden />
          <div>
            <h2 id="pay-stage" className="font-display text-h2 font-bold text-white">كل التحويلات اتراجعت</h2>
            <p className="mt-2 max-w-[34rem] text-white/90">أول ما عميل يرفع صورة تحويل هتلاقيه هنا.</p>
            {unpaid ? (
              <Link href="/admin/payments?view=recovery" className={cn(stageLink, "mt-2")}>
                تابع {counted(unpaid, "طلب واحد ما اتدفعش", "طلبين ما اتدفعوش", "طلبات ما اتدفعتش", "طلب ما اتدفعش")}
              </Link>
            ) : null}
          </div>
        </div>
      </Stage>
    )

  const next = data?.items.slice(0, 3) ?? []
  return (
    <Stage
      labelledBy="pay-stage"
      visual={
        error ? undefined : (
          <StageCard label="اللي عليهم الدور">
            <h3 className="font-display text-base font-bold">اللي عليهم الدور</h3>
            {!data ? (
              <SkeletonBlock className="mt-3 h-40" />
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {next.map((o) => (
                  <li key={o.id}>
                    <Link href={orderHref(o.id)} className={cn("-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-canvas", focusRing)}>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-foreground">{personOf(o)}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          {o.waitingMinutes !== null ? <WaitChip minutes={o.waitingMinutes} level={o.waitingLevel} /> : null}
                          {o.flags.length ? <span className="text-xs font-semibold text-destructive-ink">عليه تنبيه</span> : null}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="num font-semibold text-foreground">{formatEgp(o.expectedAmountMinor)}</span>
                        <ChevronLeft className="size-4 text-subtle-foreground" aria-hidden />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </StageCard>
        )
      }
    >
      <h2 id="pay-stage" className="font-display text-h1 font-bold leading-tight text-white">
        {counted(pending, "تحويل واحد مستنيك", "تحويلين مستنيينك", "تحويلات مستنياك", "تحويل مستنيك")}
      </h2>
      <p className="mt-3 max-w-[30rem] text-white/90">
        العملاء دول حوّلوا ومستنيين رصيدهم.
        {oldestMinutes !== null ? ` الأقدم مستني من ${ageText(oldestMinutes)}.` : ""}
      </p>
      <Button asChild size="lg" className={cn("mt-6 max-sm:w-full", stageButton)}>
        <Link href={oldestOrderId ? orderHref(oldestOrderId) : "/admin/payments"}>
          راجع الأقدم <ArrowLeft aria-hidden />
        </Link>
      </Button>
    </Stage>
  )
}

/** Payments inbox: the one transfer whose turn it is, ready to open. */
export function NextTransferStage({ order, waiting }: { order: QueueItem; waiting: number }) {
  const product = snapshotName(order.itemSnapshot)
  return (
    <Stage labelledBy="next-transfer">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <ProofThumb url={order.proof?.thumbnailUrl} className="size-20 rounded-xl border-white/30 shadow-lg sm:size-24" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white/85">عليه الدور</p>
            <h2 id="next-transfer" className="mt-0.5 break-words font-display text-h2 font-bold leading-tight text-white">{personOf(order)}</h2>
            <p className="mt-1 text-sm text-white/85">
              {product ? `${product} · ` : ""}
              <bdi dir="ltr" className="num">{order.reference}</bdi>
            </p>
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          <StageStat value={formatEgp(order.expectedAmountMinor)} label="المبلغ المطلوب" />
          {order.waitingMinutes !== null ? <StageStat value={ageText(order.waitingMinutes)} label="مستني من" /> : null}
          <StageStat value={formatNumber(waiting)} label="في الصندوق" />
        </dl>
        <Button asChild size="lg" className={cn("shrink-0 max-lg:w-full", stageButton)}>
          <Link href={orderHref(order.id)}>
            راجع التحويل <ArrowLeft aria-hidden />
          </Link>
        </Button>
      </div>
    </Stage>
  )
}
