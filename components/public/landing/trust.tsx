import Link from "next/link"
import { ArrowLeft, Check, Infinity as InfinityIcon, ReceiptText, RotateCcw } from "lucide-react"
import { HOME } from "@/content/copy"
import type { SocialProof } from "@/server/public/social-proof"
import { cn } from "@/lib/utils"
import { ContactCard, FounderCard, Testimonials } from "./social-proof"
import { IconTile, MkHeading, MkSection } from "./ui"

/**
 * What counts against the balance. Only the two cases the pipeline skips for
 * free are struck (quiet gray, drawn on reveal): never «مش مطابق لشروطك», because
 * clients outside the chosen area or type ARE charged.
 */
function Receipt({ className }: { className?: string }) {
  const r = HOME.trust.receipt
  return (
    <ul className={cn("space-y-3 rounded-[1rem] bg-card p-5 text-sm shadow-mk-float ring-1 ring-white/[0.07]", className)}>
      <li className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-bold text-mk-ink">
          <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="h-3 w-3" strokeWidth={4} />
          </span>
          {r.counted.label}
        </span>
        <span className="font-semibold text-emerald-300">{r.counted.note}</span>
      </li>
      {r.skipped.map((s) => (
        <li key={s} className="flex items-center justify-between gap-3 border-t border-dashed border-mk-line pt-3 text-mk-muted">
          <s className="gw-strike ms-7">{s}</s>
          <span>{r.skippedNote}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Promises + social proof (landing v4, light): a bento of three true promises
 * (billing with the receipt, no expiry, refund), then the people — founder,
 * direct contact and customer reviews. Each person part renders only with real
 * data (or labelled placeholders in preview mode).
 */
export function Trust({ proof }: { proof: SocialProof }) {
  const t = HOME.trust
  const p = t.promises
  const hasPeople = !!(proof.founder || proof.contact)
  return (
    <MkSection id="trust" labelledBy="trust-title" className="scroll-mt-24 py-20 lg:py-28">
      <MkHeading id="trust-title" eyebrow={t.eyebrow} title={t.headline} />

      <ul className="grid gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <li
          data-reveal
          className="relative isolate flex flex-col overflow-hidden rounded-[1.5rem] bg-mk-sky p-6 ring-1 ring-inset ring-mk-sky-line sm:p-8 md:col-span-2 lg:col-span-1 lg:row-span-2"
        >
          <span aria-hidden className="absolute -end-16 -top-16 -z-10 h-48 w-48 rounded-full ring-1 ring-mk-plum/10" />
          <span aria-hidden className="absolute -end-28 -top-28 -z-10 h-72 w-72 rounded-full ring-1 ring-mk-plum/[0.06]" />
          <IconTile size="lg">
            <ReceiptText />
          </IconTile>
          <h3 className="mt-5 text-xl font-bold leading-8 text-mk-ink">{p.charge.title}</h3>
          <Receipt className="mt-6 lg:mt-auto" />
        </li>
        <li data-reveal style={{ ["--reveal-i" as string]: 1 }} className="flex flex-col rounded-[1.5rem] bg-card p-6 shadow-mk-card ring-1 ring-mk-line sm:p-7">
          <IconTile tone="accent">
            <InfinityIcon />
          </IconTile>
          <h3 className="mt-4 text-lg font-bold leading-8 text-mk-ink">{p.expiry.title}</h3>
          <p className="mt-1 text-[0.9375rem] leading-7 text-mk-body">{p.expiry.body}</p>
        </li>
        <li data-reveal style={{ ["--reveal-i" as string]: 2 }} className="flex flex-col rounded-[1.5rem] bg-card p-6 shadow-mk-card ring-1 ring-mk-line sm:p-7">
          <IconTile>
            <RotateCcw />
          </IconTile>
          <h3 className="mt-4 text-lg font-bold leading-8 text-mk-ink">{p.refund.title}</h3>
          <p className="mt-1 text-[0.9375rem] leading-7 text-mk-body">{p.refund.body}</p>
          <Link
            href="/refund-policy"
            className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-mk-plum underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta/50"
          >
            {p.refund.link} <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </li>
      </ul>

      {hasPeople ? (
        <div className={cn("mt-14 grid gap-5 sm:mt-16", proof.founder && proof.contact ? "lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]" : "mx-auto max-w-3xl")}>
          {proof.founder ? <FounderCard f={proof.founder} /> : null}
          {proof.contact ? <ContactCard c={proof.contact} /> : null}
        </div>
      ) : null}

      <Testimonials items={proof.reviews} />
    </MkSection>
  )
}
