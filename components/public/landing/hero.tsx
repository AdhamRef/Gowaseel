import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import { ArrowLeft, BellRing, Check, Download, Globe, Infinity as InfinityIcon, Mail, MapPin, Phone, ReceiptText, Target } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"
import { NEUTRAL_ROWS, NEUTRAL_STATUS, type NeutralRow } from "./demo-data"
import { BTN_PRIMARY, ExampleBadge } from "./ui"

const H = HOME.hero
const W = H.window

/** Pulsing dot (status "live"). */
function LiveDot({ tone = "mint" }: { tone?: "mint" | "emerald" }) {
  const c = tone === "mint" ? "bg-mk-pink" : "bg-emerald-400"
  return (
    <span aria-hidden className="relative flex h-2 w-2 shrink-0">
      <span className={cn("gw-ping absolute inline-flex h-full w-full rounded-full", c)} />
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", c)} />
    </span>
  )
}

function Token({ icon: Icon, children }: { icon: ComponentType<{ className?: string }>; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-mk-plum/[0.07] px-2.5 py-1 text-[0.6875rem] font-semibold text-mk-plum ring-1 ring-inset ring-mk-plum/15">
      <Icon className="h-3.5 w-3.5" aria-hidden /> {children}
    </span>
  )
}

const CONTACT_ICONS: { key: keyof NeutralRow["has"]; icon: ComponentType<{ className?: string }> }[] = [
  { key: "phone", icon: Phone },
  { key: "website", icon: Globe },
  { key: "email", icon: Mail },
  { key: "address", icon: MapPin },
]

/** The campaign window: glass chrome on navy, white panel inside. Neutral, labelled illustration. */
function CampaignWindow({ exportOn }: { exportOn: boolean }) {
  // Phones: client · contact · status. "Available" icons join from sm; the 4th row from sm.
  const cols = "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 sm:grid-cols-[minmax(0,1.3fr)_auto_auto_auto] sm:gap-4"
  return (
    <figure className="relative w-full min-w-0 rounded-[1.375rem] bg-[#0f1f4d] p-1.5 shadow-[0_50px_100px_-30px_rgba(0,0,0,0.65)] ring-1 ring-white/15 sm:bg-white/[0.07] sm:backdrop-blur-xl">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
        </span>
        <figcaption className="flex min-w-0 flex-1 items-center gap-2 truncate text-xs font-semibold text-white/85">
          <LiveDot tone="emerald" /> {W.title}
        </figcaption>
        <ExampleBadge />
      </div>
      <div className="overflow-hidden rounded-2xl bg-white text-start text-mk-ink">
        <div className="flex flex-wrap gap-1.5 border-b border-mk-line px-4 py-3">
          <Token icon={Target}>{W.tokens.type}</Token>
          <Token icon={MapPin}>{W.tokens.area}</Token>
          <Token icon={Phone}>{W.tokens.phone}</Token>
        </div>
        <div className={cn(cols, "border-b border-mk-line bg-mk-canvas/70 px-4 py-2 text-[0.6875rem] font-semibold text-mk-muted")}>
          <span>{W.cols.client}</span>
          <span>{W.cols.contact}</span>
          <span className="hidden sm:block">{W.cols.available}</span>
          <span>{W.cols.status}</span>
        </div>
        <ul className="divide-y divide-mk-line">
          {NEUTRAL_ROWS.map((r, i) => (
            <li key={r.id} className={cn(cols, "gw-row-in px-4 py-3 text-xs", i === 3 && "hidden sm:grid")} style={{ ["--row-i" as string]: i }}>
              <span className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-mk-plum/15 to-mk-pink/20 text-xs font-bold text-mk-plum">
                  {r.letter}
                </span>
                <span className="min-w-0">
                  <span aria-hidden className="block select-none truncate font-bold text-mk-ink blur-[3px]">
                    {W.name}
                  </span>
                  <span className="sr-only">{W.srName}</span>
                  <span className="block truncate text-[0.6875rem] text-mk-muted">{r.area}</span>
                </span>
              </span>
              <span dir="ltr" className="whitespace-nowrap tabular-nums text-mk-body">
                {r.phone}
              </span>
              <span aria-hidden className="hidden items-center gap-1.5 sm:flex">
                {CONTACT_ICONS.map(({ key, icon: Icon }) => (
                  <Icon key={key} className={cn("h-3.5 w-3.5", r.has[key] ? "text-mk-plum" : "text-mk-line")} />
                ))}
              </span>
              <span className={cn("justify-self-start whitespace-nowrap rounded-full px-2 py-0.5 text-[0.625rem] font-bold", NEUTRAL_STATUS[r.status].cls)}>{NEUTRAL_STATUS[r.status].label}</span>
            </li>
          ))}
        </ul>
        <div className="hidden items-center justify-between gap-3 border-t border-mk-line bg-mk-canvas/60 px-4 py-2.5 text-[0.6875rem] font-semibold text-mk-muted sm:flex">
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={3} aria-hidden /> {W.footer}
          </span>
          {exportOn ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-mk-ink ring-1 ring-mk-line">
              <Download className="h-3.5 w-3.5" aria-hidden /> {W.export}
            </span>
          ) : null}
        </div>
      </div>
    </figure>
  )
}

/** "New client" notification. */
function Toast() {
  const t = H.toast
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white py-2.5 pe-4 ps-2.5 text-start shadow-[0_24px_48px_-20px_rgba(0,0,0,0.55)] ring-1 ring-black/5">
      <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
        <BellRing className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-xs font-bold text-mk-ink">{t.title}</span>
        <span className="block text-[0.6875rem] text-mk-muted">{t.body}</span>
      </span>
    </div>
  )
}

/** What counts against the balance. The skipped lines are the quiet, struck "old way". */
function Receipt({ className }: { className?: string }) {
  const r = H.receipt
  return (
    <div className={cn("rounded-2xl bg-white p-4 text-start text-mk-ink shadow-[0_30px_60px_-25px_rgba(0,0,0,0.55)] ring-1 ring-black/5", className)}>
      <p className="flex items-center gap-2 text-sm font-bold">
        <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-lg bg-mk-ink text-mk-pink">
          <ReceiptText className="h-4 w-4" />
        </span>
        {r.title}
      </p>
      <ul className="mt-3 space-y-2 text-xs">
        <li className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 font-bold">
            <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="h-2.5 w-2.5" strokeWidth={4} />
            </span>
            {r.counted.label}
          </span>
          <span className="font-semibold text-emerald-700">{r.counted.note}</span>
        </li>
        {r.skipped.map((s) => (
          <li key={s} className="flex items-center justify-between gap-3 text-mk-muted">
            <s className="gw-strike ms-5">{s}</s>
            <span>{r.skippedNote}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Dark premium hero (landing v3): capability badge, two-line headline, one
 * sentence, ONE primary action with a micro line, then the neutral campaign
 * window over the brand circle with a toast and the "what you pay for" receipt.
 * The H1, sub and CTA have no entrance animation (they are the LCP).
 */
export function Hero({
  badge,
  lead,
  accent,
  subheadline,
  ctaLabel,
  ctaHref = "/start",
  trial,
  exportOn = false,
}: {
  badge: ReactNode
  lead: string
  /** Second, gradient line of the headline. */
  accent?: string
  subheadline: string
  ctaLabel: string
  ctaHref?: string
  /** Free-preview pill (only while the preview is really available). */
  trial?: string | null
  /** Excel export is live (shown in the window footer). */
  exportOn?: boolean
}) {
  // Industry pages carry longer headlines: smaller desktop type and a wider copy column keep them to three lines.
  const long = lead.length + (accent?.length ?? 0) > 48
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-[#081333] text-white">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70%_55%_at_50%_-5%,rgba(59,103,214,0.5),transparent_70%)]" />
      <div aria-hidden className="mk-grid-light mk-mask-top absolute inset-0 -z-10" />
      <div
        className={cn(
          "mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 pb-28 pt-10 sm:px-6 sm:pt-14 lg:gap-14 lg:px-8 lg:pb-40 lg:pt-24",
          long ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
        )}
      >
        {/* Copy (first in DOM → right side in RTL) */}
        <div className="relative z-10 min-w-0 text-center lg:text-start">
          {/* Capability pill: phones and tablets only (on desktop the numbers band shows it in the same view). */}
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3.5 py-1.5 text-sm font-semibold text-white/85 ring-1 ring-inset ring-white/15 lg:hidden">
            <LiveDot /> {badge}
          </p>
          <h1
            id="hero-title"
            className={cn(
              "text-balance text-[2rem] font-extrabold leading-[1.3] min-[390px]:text-[2.25rem] sm:text-5xl sm:leading-[1.25]",
              long ? "lg:text-[2.5rem] xl:text-[2.75rem]" : "lg:text-[2.75rem] xl:text-[3.25rem]",
            )}
          >
            {lead}
            {accent ? <span className="block bg-gradient-to-l from-[#8fb0ff] to-mk-pink bg-clip-text pb-1 text-transparent">{accent}</span> : null}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-white/70 sm:text-lg sm:leading-9 lg:mx-0">{subheadline}</p>
          <div className="mt-8 flex flex-col items-center gap-3 lg:items-start">
            <Link
              href={ctaHref}
              data-cta="hero"
              className={cn(
                BTN_PRIMARY,
                "group h-14 w-full max-w-sm px-8 text-base shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_18px_44px_-12px_rgba(59,103,214,0.85)] ring-1 ring-white/20 focus-visible:ring-offset-[#081333] sm:w-auto sm:max-w-none lg:text-lg",
              )}
            >
              {ctaLabel}
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
            </Link>
            <p className="text-sm text-white/60">{H.micro}</p>
            {trial ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> {trial}
              </p>
            ) : null}
          </div>
        </div>

        {/* Product visual (illustrative, labelled) */}
        <div className="relative min-w-0">
          {/* The big brand circle, behind the window only. Centred by the inline transform (the glow keyframes reuse it). */}
          <div
            aria-hidden
            className="gw-glow absolute left-1/2 top-1/2 -z-10 aspect-square w-[92%] max-w-[42rem] rounded-full lg:w-[84%] lg:max-w-[38rem] bg-gradient-to-b from-mk-plum to-mk-pink opacity-80 shadow-[0_0_120px_-10px_rgba(59,103,214,0.65)]"
            style={{ transform: "translate(-50%, -50%)" }}
          />
          <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[118%] max-w-[54rem] rounded-full ring-1 ring-white/10" style={{ transform: "translate(-50%, -50%)" }} />
          <div className="relative mx-auto max-w-2xl">
            <div className="relative">
              <div className="absolute inset-x-0 -bottom-6 z-10 flex justify-center sm:inset-x-auto sm:-top-6 sm:bottom-auto sm:right-4 sm:justify-start lg:-right-6">
                <div className="animate-float [animation-delay:-2s]">
                  <Toast />
                </div>
              </div>
              <CampaignWindow exportOn={exportOn} />
            </div>
            <Receipt className="relative z-20 mt-12 sm:-mt-10 sm:me-6 sm:ms-auto sm:max-w-xs lg:absolute lg:-bottom-10 lg:-left-4 lg:me-0 lg:mt-0 lg:w-[16rem]" />
          </div>
        </div>
      </div>
    </section>
  )
}

/** The white card overlapping the hero's bottom edge: capability numbers only (no counts we haven't measured). */
export function NumbersBand({ types, governorates }: { types: number; governorates: number }) {
  const n = HOME.numbers
  const items: { key: string; figure: ReactNode; label: string }[] = [
    { key: "types", figure: <span dir="ltr">+{types.toLocaleString("en-US")}</span>, label: n.types },
    { key: "govs", figure: governorates.toLocaleString("en-US"), label: n.governorates },
    { key: "expiry", figure: <InfinityIcon className="h-9 w-9" strokeWidth={2.5} aria-hidden />, label: n.expiry },
    { key: "refund", figure: n.refund.figure, label: n.refund.label },
  ]
  return (
    <section
      aria-label="جوميكسو في سطور"
      className="relative z-10 -mt-16 bg-[linear-gradient(to_bottom,transparent_4rem,var(--color-mk-canvas)_4rem)] px-4 sm:px-6 lg:-mt-20 lg:bg-[linear-gradient(to_bottom,transparent_5rem,var(--color-mk-canvas)_5rem)] lg:px-8"
    >
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-mk-line shadow-[0_30px_70px_-35px_rgba(8,19,51,0.5)] ring-1 ring-mk-line lg:grid-cols-4">
        {items.map((it) => (
          <li key={it.key} className="flex flex-col items-center justify-center bg-white px-4 py-6 text-center sm:px-6 sm:py-7">
            <span className="flex h-10 items-center text-[1.875rem] font-black leading-none text-mk-ink tabular-nums sm:text-4xl">{it.figure}</span>
            <span className="mt-2 max-w-[13rem] text-xs leading-5 text-mk-body sm:text-sm sm:leading-6">{it.label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
