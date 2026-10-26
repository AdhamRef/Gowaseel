import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowDown, Building2, Globe, Lightbulb, MapPin, MessageCircle, Phone, Receipt, Sparkles } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"
import { DEMO_ROWS } from "./demo-data"
import { BTN_PRIMARY, BTN_SECONDARY, ExampleBadge } from "./ui"

const H = HOME.hero
const STATUS: Record<string, { label: string; cls: string }> = {
  INTERESTED: { label: "مهتم", cls: "bg-emerald-50 text-emerald-700" },
  CONTACTED: { label: "اتواصلت", cls: "bg-mk-tint text-mk-pink-ink" },
  SAVED: { label: "محفوظ", cls: "bg-mk-plum/10 text-mk-plum" },
  NEW: { label: "جديد", cls: "bg-mk-canvas text-mk-muted" },
}

/** App-window frame around the compact campaign view. */
function Frame({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <figure className="w-full min-w-0 overflow-hidden rounded-2xl border border-mk-line bg-white shadow-mk-frame">
      <div className="flex items-center gap-3 border-b border-mk-line bg-mk-canvas/80 px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </span>
        <figcaption className="min-w-0 flex-1 truncate text-xs font-semibold text-mk-body">{title}</figcaption>
        {badge}
      </div>
      {children}
    </figure>
  )
}

/** Compact, read-only rendering of a campaign (illustrative data). The 3rd column is the sales idea only while AI is live. */
function CampaignWindow({ rows = 4, ai }: { rows?: number; ai: boolean }) {
  const w = H.window
  const cols = "grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_auto] gap-3"
  return (
    <Frame title={w.title} badge={<ExampleBadge>{w.example}</ExampleBadge>}>
      <div className="overflow-hidden text-start">
        <div className={cn(cols, "border-b border-mk-line bg-mk-canvas/60 px-4 py-2 text-[0.6875rem] font-semibold text-mk-muted")}>
          <span>{w.company}</span>
          <span>{w.contact}</span>
          <span>{ai ? w.idea : w.website}</span>
          <span>{w.status}</span>
        </div>
        <ul className="divide-y divide-mk-line">
          {DEMO_ROWS.slice(0, rows).map((r) => (
            <li key={r.resultId} className={cn(cols, "items-center px-4 py-3 text-xs")}>
              <span className="min-w-0">
                <span className="block truncate font-bold text-mk-ink">{r.name}</span>
                <span className="block truncate text-[0.6875rem] text-mk-muted">{r.area}</span>
              </span>
              <span className="flex min-w-0 items-center gap-1 text-mk-body" dir="ltr">
                {r.phones[0] ? (
                  <>
                    <Phone className="h-3 w-3 shrink-0 text-mk-muted" aria-hidden />
                    <span className="truncate tabular-nums">{r.phones[0]}</span>
                  </>
                ) : (
                  <span className="text-mk-line">—</span>
                )}
              </span>
              {ai ? (
                <span className="truncate text-mk-body">{r.insight?.opportunityAngle}</span>
              ) : r.website ? (
                <span className="truncate text-mk-body" dir="ltr">
                  {r.website}
                </span>
              ) : (
                <span className="text-mk-line">—</span>
              )}
              <span className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${STATUS[r.prospectStatus].cls}`}>{STATUS[r.prospectStatus].label}</span>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  )
}

/** Floating card: the opener (AI live) or the company's record (data only). */
function FloatingCard({ ai }: { ai: boolean }) {
  const r = DEMO_ROWS[0]
  const c = H.card
  const shell = "w-[19rem] rounded-2xl border border-mk-line bg-white p-4 text-start shadow-[0_30px_60px_-30px_color-mix(in_srgb,var(--color-mk-plum)_55%,transparent)]"
  if (ai && r.insight) {
    return (
      <div className={shell}>
        <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
          <MessageCircle className="h-4 w-4" aria-hidden /> {c.opener} — {r.name}
        </p>
        <p className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs leading-6 text-emerald-950">{r.insight.whatsappMessage}</p>
        <p className="mt-2 text-[0.6875rem] text-mk-muted">{c.hint}</p>
      </div>
    )
  }
  return (
    <div className={shell}>
      <p className="flex items-center gap-1.5 text-xs font-bold text-mk-plum">
        <Building2 className="h-4 w-4" aria-hidden /> {c.record}
      </p>
      <p className="mt-2 text-sm font-bold text-mk-ink">{r.name}</p>
      <ul className="mt-2 space-y-1.5 text-xs text-mk-body">
        <li className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-mk-muted" aria-hidden /> {r.area}
        </li>
        <li className="flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5 text-mk-muted" aria-hidden />
          <span dir="ltr" className="tabular-nums">
            {r.phones[0]}
          </span>
        </li>
        {r.website ? (
          <li className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-mk-muted" aria-hidden />
            <span dir="ltr">{r.website}</span>
          </li>
        ) : null}
      </ul>
      <span className="mt-3 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700">{c.status}</span>
    </div>
  )
}

/**
 * Split hero: copy, CTAs and three pillars on one side; the campaign window
 * over a large brand-gradient circle with a floating card on the other, on a
 * dot pattern. Claims follow capabilities (AI pillars/column/card only when live).
 */
export function Hero({
  eyebrow = H.eyebrow,
  lead,
  accent,
  subheadline,
  ctaLabel,
  ctaHref = "/start",
  microcopy,
  ai = false,
  visual,
  footer,
}: {
  eyebrow?: string
  /** Headline; with `accent`, the accent renders as a second, coloured line. */
  lead: string
  accent?: string
  subheadline: string
  ctaLabel: string
  ctaHref?: string
  microcopy?: string
  /** AI analyses are live (sales-idea pillars, column and opener card). */
  ai?: boolean
  /** Overrides the default campaign window. */
  visual?: ReactNode
  footer?: ReactNode
}) {
  const P = H.pillars
  const pillars = ai
    ? [
        { icon: <Building2 />, ...P.companies },
        { icon: <Lightbulb />, ...P.idea },
        { icon: <MessageCircle />, ...P.opener },
      ]
    : [
        { icon: <Building2 />, ...P.companies },
        { icon: <Phone />, ...P.contacts },
        { icon: <Receipt />, ...P.charge },
      ]
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-white">
      <div aria-hidden className="gw-dot-pattern absolute inset-0 -z-10 [mask-image:radial-gradient(100vw_circle_at_center,black,transparent)] md:[mask-image:radial-gradient(70vw_circle_at_center,black,transparent)]" />
      <div className="mx-auto grid w-full max-w-[120rem] grid-cols-1 items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8 lg:px-8 lg:py-12">
        {/* Copy */}
        <div className="relative z-10 min-w-0 space-y-6 text-center lg:text-start">
          <p className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-mk-line bg-white/90 px-4 py-1.5 shadow-sm backdrop-blur-sm">
            <Sparkles className="h-4 w-4 text-mk-pink" aria-hidden />
            <span className="text-sm font-semibold text-mk-body">{eyebrow}</span>
          </p>
          <h1 id="hero-title" className="text-[1.875rem] font-extrabold leading-[1.35] text-mk-ink sm:text-5xl sm:leading-[1.25] xl:text-[3.4rem]">
            {lead}
            {accent ? <span className="block text-mk-plum">{accent}</span> : null}
          </h1>
          <p className="animate-fade-up mx-auto max-w-2xl text-base leading-8 text-mk-body sm:text-lg lg:mx-0 xl:text-xl xl:leading-9" style={{ animationDelay: "120ms" }}>
            {subheadline}
          </p>
          <div className="animate-fade-up flex flex-col items-center gap-3 sm:flex-row lg:justify-start" style={{ animationDelay: "200ms" }}>
            <Link href={ctaHref} data-cta="hero" className={cn(BTN_PRIMARY, "w-full max-w-xs px-7 py-4 text-base sm:w-auto lg:text-lg")}>
              {ctaLabel}
            </Link>
            <Link href="#proof" className={cn(BTN_SECONDARY, "w-full max-w-xs px-6 py-4 text-base sm:w-auto")}>
              {H.secondaryCta} <ArrowDown className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          {microcopy ? (
            <p className="animate-fade-up text-sm text-mk-muted" style={{ animationDelay: "240ms" }}>
              {microcopy}
            </p>
          ) : null}
          <ul className="animate-fade-up grid grid-cols-3 gap-3 pt-2 sm:max-w-lg lg:mx-0" style={{ animationDelay: "280ms" }}>
            {pillars.map((p) => (
              <li key={p.title} className="flex flex-col items-center gap-2 rounded-2xl border border-mk-line bg-white/80 p-3 text-center shadow-sm lg:items-start lg:text-start">
                <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-mk-plum to-mk-pink text-white [&_svg]:h-5 [&_svg]:w-5">
                  {p.icon}
                </span>
                <span className="text-sm font-bold text-mk-ink">{p.title}</span>
                <span className="text-xs leading-5 text-mk-muted">{p.body}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Product visual */}
        <div className="relative min-w-0">
          <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[130%] max-w-[56rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-mk-plum to-mk-pink opacity-90 lg:left-[30%]" />
          <div className="relative mx-auto max-w-2xl">
            {visual ?? (
              <>
                <div className="hidden sm:block">
                  <CampaignWindow ai={ai} />
                </div>
                <div className="sm:hidden">
                  <CampaignWindow rows={2} ai={ai} />
                </div>
                <div className="animate-float absolute -bottom-28 left-2 hidden md:block lg:-left-8">
                  <FloatingCard ai={ai} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white to-transparent" />
      {footer}
    </section>
  )
}
