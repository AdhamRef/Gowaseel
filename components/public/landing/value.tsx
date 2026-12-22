import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Download, MapPin, MessageCircle, Phone, Sparkles, UserRound } from "lucide-react"
import { REFUND_TERMS } from "@/content/business"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/components/public/cn"
import { NEUTRAL_STATUS } from "./demo-data"
import { CARD, ExampleNote, MkHeading, MkSection } from "./ui"

const V = HOME.value
const F = HOME.hero.figure

/** One client, opened: the thing the buyer pays for, big enough to read at a glance. */
export function OpenClient() {
  const s = V.record.sample
  return (
    <div className="scene-rise mx-auto w-full max-w-[24rem] rounded-2xl bg-card p-5 text-card-foreground shadow-xl sm:p-6">
      <div className="flex items-center gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <UserRound className="size-6" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-bold leading-8">{s.name}</span>
          <span className="block text-meta text-muted-foreground">{s.sub}</span>
        </span>
        <span className="rounded-full bg-success-soft px-2.5 text-xs font-semibold leading-6 text-success-ink">{NEUTRAL_STATUS.INTERESTED.label}</span>
      </div>
      <bdi dir="ltr" className="num mt-5 block text-center text-2xl font-bold tracking-wide">
        {s.phone}
      </bdi>
      <div className="mt-4 grid grid-cols-3 gap-2 text-sm font-semibold">
        <span className="flex h-12 items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground shadow-primary">
          <Phone className="size-4" /> {F.call}
        </span>
        <span className="flex h-12 items-center justify-center gap-1.5 rounded-lg bg-success-soft text-success-ink">
          <MessageCircle className="size-4" /> {F.whatsapp}
        </span>
        <span className="flex h-12 items-center justify-center gap-1.5 rounded-lg border border-border-strong">
          <MapPin className="size-4" /> {F.map}
        </span>
      </div>
      <p className="mt-4 border-t pt-3 text-center text-xs text-muted-foreground">
        {s.source} · {s.date}
      </p>
    </div>
  )
}

function Tile({ i, visual, title, body, children }: { i: number; visual: ReactNode; title: string; body: string; children?: ReactNode }) {
  return (
    <div data-reveal style={{ ["--reveal-i" as string]: i }} className={cn(CARD, "flex items-center gap-5 rounded-3xl p-5 sm:gap-6 sm:p-7")}>
      <div aria-hidden className="grid size-20 shrink-0 place-items-center sm:size-24">
        {visual}
      </div>
      <div className="min-w-0">
        <h3 className="font-display text-h3 font-bold text-foreground">{title}</h3>
        <p className="mt-1 text-meta text-muted-foreground">{body}</p>
        {children}
      </div>
    </div>
  )
}

/**
 * What arrives + what you pay. One big card shows the product (a client, opened);
 * three tiles answer the money doubts, one each: pay for what arrives, no expiry,
 * refund. Export and AI only while those capabilities are live. The client sits
 * over a «مثال توضيحي» caption.
 */
export function Value({ caps }: { caps: PublicCapabilities }) {
  const extras = [...(caps.export ? [{ I: Download, t: V.export.title }] : []), ...(caps.ai ? [{ I: Sparkles, t: V.ai.title }] : [])]
  const r = V.receipt
  return (
    <MkSection id="value" labelledBy="value-title" tone="canvas">
      <MkHeading id="value-title" eyebrow={V.eyebrow} title={V.headline} />
      <div className="mt-10 grid gap-5 md:mt-14 lg:grid-cols-2 lg:gap-6">
        <div data-reveal className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card">
          <div aria-hidden className="hero-stage relative isolate flex flex-1 items-center px-4 py-10 sm:px-8">
            <div className="hero-dots absolute inset-0 -z-10" />
            <OpenClient />
          </div>
          <div className="p-6 sm:p-7">
            <h3 className="font-display text-h2 font-bold text-foreground">{V.record.short.title}</h3>
            <p className="mt-1 text-body text-muted-foreground">{V.record.short.body}</p>
            {extras.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {extras.map(({ I, t }) => (
                  <li key={t} className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-3.5 text-sm font-semibold text-accent-foreground">
                    <I aria-hidden className="size-4" /> {t}
                  </li>
                ))}
              </ul>
            ) : null}
            <ExampleNote className="mt-4" />
          </div>
        </div>

        <div className="grid gap-5 lg:gap-6">
          <Tile
            i={1}
            title={V.charge.title}
            body={V.charge.body}
            visual={
              <span className="w-full space-y-1.5 text-xs font-semibold">
                <span className="flex h-7 items-center justify-center gap-1 rounded-md bg-success text-success-foreground">
                  <Check className="size-3.5" strokeWidth={3} /> {r.mini.counted}
                </span>
                {r.mini.skipped.map((t) => (
                  <span key={t} className="flex h-7 items-center justify-center whitespace-nowrap rounded-md bg-muted text-subtle-foreground line-through">
                    {t}
                  </span>
                ))}
              </span>
            }
          />
          <Tile
            i={2}
            title={V.expiry.title}
            body={V.expiry.body}
            visual={
              <span className="grid size-20 place-items-center rounded-full bg-teal-soft text-teal-ink sm:size-24">
                <svg viewBox="0 0 48 24" className="w-12 sm:w-14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
                  <path d="M24 12c4-6 7-9 12-9a9 9 0 0 1 0 18c-5 0-8-3-12-9s-7-9-12-9a9 9 0 0 0 0 18c5 0 8-3 12-9Z" />
                </svg>
              </span>
            }
          />
          <Tile
            i={3}
            title={V.refund.short.title}
            body={V.refund.short.body}
            visual={
              <span className="flex size-20 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-accent text-primary sm:size-24">
                <span className="num text-h2 font-bold leading-none">{REFUND_TERMS.unusedRefundDays}</span>
                <span className="text-sm font-semibold">يوم</span>
              </span>
            }
          >
            <Link href="/refund-policy" className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {V.refund.link} <ArrowLeft className="size-4" aria-hidden />
            </Link>
          </Tile>
        </div>
      </div>
    </MkSection>
  )
}
