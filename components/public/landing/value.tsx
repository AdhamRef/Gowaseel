import Link from "next/link"
import { ArrowLeft, Check, ChevronLeft, Download, Sparkles } from "lucide-react"
import { REFUND_TERMS } from "@/content/business"
import { HOME } from "@/content/copy"
import { Badge } from "@/components/ui/badge"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/components/public/cn"
import { NEUTRAL_STATUS, type NeutralStatus } from "./demo-data"
import { ClientRecord } from "./lead-anatomy"
import { CARD, ExampleNote, IconTile, MkHeading, MkSection } from "./ui"

const V = HOME.value

/** The statuses a buyer moves each client through (their own actions, never promised replies). */
function StatusFlow() {
  const flow: NeutralStatus[] = ["NEW", "CONTACTED", "INTERESTED"]
  return (
    <ol className="flex flex-wrap items-center gap-1.5">
      {flow.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5">
          <Badge tone={NEUTRAL_STATUS[s].tone}>{NEUTRAL_STATUS[s].label}</Badge>
          {i < flow.length - 1 ? <ChevronLeft aria-hidden className="size-4 text-subtle-foreground" /> : null}
        </li>
      ))}
    </ol>
  )
}

/**
 * What counts against the balance, as a statement: the delivered client is
 * credited, the cases the pipeline skips for free are struck (quiet gray). Never
 * «مش مطابق لشروطك»: clients outside the chosen area or type ARE charged.
 */
function CountsReceipt() {
  const r = V.receipt
  return (
    <ul className="perforated rounded-xl border bg-card px-5 pb-5 text-sm shadow-card">
      <li className="flex items-baseline pt-2">
        <span className="flex shrink-0 items-center gap-2 font-semibold text-foreground">
          <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-success text-success-foreground">
            <Check className="size-3" strokeWidth={3.5} />
          </span>
          {r.counted.label}
        </span>
        <span aria-hidden className="leader" />
        <span className="shrink-0 font-semibold text-success-ink">{r.counted.note}</span>
      </li>
      {r.skipped.map((s) => (
        <li key={s} className="mt-3 flex items-baseline border-t border-dashed pt-3 text-subtle-foreground">
          <s className="gw-strike ms-7 shrink-0">{s}</s>
          <span aria-hidden className="leader" />
          <span className="shrink-0">{r.skippedNote}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * What arrives + what you pay. Start: one annotated client line (the product proof
 * while there are no customers yet) and how each client is followed. End: the
 * «what counts» receipt, the no-expiry line and the refund seal. Illustrative line
 * under a «مثال توضيحي» caption; export and AI only while those capabilities are live.
 */
export function Value({ caps }: { caps: PublicCapabilities }) {
  return (
    <MkSection id="value" labelledBy="value-title" tone="canvas">
      <MkHeading id="value-title" eyebrow={V.eyebrow} title={V.headline} />
      <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
        <div data-reveal className={cn(CARD, "p-6 sm:p-8")}>
          <h3 className="font-display text-h3 font-bold text-foreground">{V.record.title}</h3>
          <p className="mt-1.5 text-body text-muted-foreground">{V.record.body}</p>
          <ClientRecord className="mt-6" />
          <ExampleNote className="mt-4" />
          <div className="mt-6 border-t pt-5">
            <p className="text-sm font-semibold text-foreground">{V.status.title}</p>
            <div className="mt-3">
              <StatusFlow />
            </div>
          </div>
          {caps.export || caps.ai ? (
            <ul className="mt-5 flex flex-wrap gap-2">
              {caps.export ? (
                <li className="inline-flex items-center gap-1.5 rounded-full border bg-canvas px-3 py-1.5 text-meta font-medium text-foreground">
                  <Download aria-hidden className="size-4 text-primary" /> {V.export.title} · <span className="text-muted-foreground">{V.export.body}</span>
                </li>
              ) : null}
              {caps.ai ? (
                <li className="inline-flex items-center gap-1.5 rounded-full border bg-canvas px-3 py-1.5 text-meta font-medium text-foreground">
                  <Sparkles aria-hidden className="size-4 text-primary" /> {V.ai.title} · <span className="text-muted-foreground">{V.ai.body}</span>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <div data-reveal style={{ ["--reveal-i" as string]: 1 }}>
            <h3 className="mb-3 font-display text-h3 font-bold text-foreground">{V.charge.receiptTitle}</h3>
            <CountsReceipt />
          </div>

          <div data-reveal style={{ ["--reveal-i" as string]: 2 }} className={cn(CARD, "flex items-start gap-4 p-5 sm:p-6")}>
            <IconTile>
              <Check strokeWidth={2.25} />
            </IconTile>
            <div>
              <h3 className="font-semibold text-foreground">{V.expiry.title}</h3>
              <p className="mt-1 text-meta text-muted-foreground">{V.expiry.body}</p>
            </div>
          </div>

          {/* The refund seal: an engraved rosette with the day count, like a stamp on a certificate. */}
          <div data-reveal style={{ ["--reveal-i" as string]: 3 }} className={cn(CARD, "flex items-start gap-4 p-5 sm:p-6")}>
            <span aria-hidden className="relative isolate flex size-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-accent text-primary">
             
              <span className="num text-h3 font-bold leading-none">{REFUND_TERMS.unusedRefundDays}</span>
              <span className="text-xs font-semibold">يوم</span>
            </span>
            <div>
              <h3 className="font-semibold text-foreground">{V.refund.title}</h3>
              <p className="mt-1 text-meta text-muted-foreground">{V.refund.body}</p>
              <Link href="/refund-policy" className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                {V.refund.link} <ArrowLeft className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MkSection>
  )
}
