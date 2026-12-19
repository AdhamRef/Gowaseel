import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowDown, ArrowLeft, Building2, Globe, MapPin, MessageCircle, Phone } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"
import { DEMO_ROWS } from "./demo-data"
import { BTN_PRIMARY, ExampleBadge } from "./ui"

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
        <figcaption className="flex min-w-0 flex-1 items-center gap-2 truncate text-xs font-semibold text-mk-body">
          <span aria-hidden className="relative flex h-2 w-2 shrink-0">
            <span className="gw-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          {title}
        </figcaption>
        {badge}
      </div>
      {children}
    </figure>
  )
}

/** Compact, read-only rendering of a campaign (illustrative data). The 3rd column is the sales idea only while AI is live. */
function CampaignWindow({ rows = 4, ai }: { rows?: number; ai: boolean }) {
  const w = H.window
  // Phones: company · contact · status (readable without zoom); the idea/website column joins from sm.
  const cols = "grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_auto]"
  return (
    <Frame title={w.title} badge={<ExampleBadge>{w.example}</ExampleBadge>}>
      <div className="overflow-hidden text-start">
        <div className={cn(cols, "border-b border-mk-line bg-mk-canvas/60 px-4 py-2 text-[0.6875rem] font-semibold text-mk-muted")}>
          <span>{w.company}</span>
          <span>{w.contact}</span>
          <span className="hidden sm:block">{ai ? w.idea : w.website}</span>
          <span>{w.status}</span>
        </div>
        <ul className="divide-y divide-mk-line">
          {DEMO_ROWS.slice(0, rows).map((r, i) => (
            <li key={r.resultId} className={cn(cols, "gw-row-in items-center px-4 py-3 text-xs")} style={{ ["--row-i" as string]: i }}>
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
                <span className="hidden truncate text-mk-body sm:block">{r.insight?.opportunityAngle}</span>
              ) : r.website ? (
                <span className="hidden truncate text-mk-body sm:block" dir="ltr">
                  {r.website}
                </span>
              ) : (
                <span className="hidden text-mk-line sm:block">—</span>
              )}
              <span className={`justify-self-start whitespace-nowrap rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${STATUS[r.prospectStatus].cls}`}>{STATUS[r.prospectStatus].label}</span>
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
 * Split hero (Dec 2026 CRO pass): headline, one sentence, ONE primary CTA, a
 * reassurance line and a quiet link to the product proof; the illustrative
 * campaign window on the other side. Claims follow capabilities (AI column and
 * opener card only when live). Commercial facts live in the strip below, not here.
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
  /** Reassurance under the CTA. */
  microcopy?: string
  /** AI analyses are live (sales-idea column and opener card). */
  ai?: boolean
  /** Overrides the default campaign window. */
  visual?: ReactNode
  footer?: ReactNode
}) {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-white">
      <div aria-hidden className="gw-dot-pattern absolute inset-0 -z-10 [mask-image:radial-gradient(100vw_circle_at_center,black,transparent)] md:[mask-image:radial-gradient(70vw_circle_at_center,black,transparent)]" />
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 pb-12 pt-8 sm:px-6 sm:pt-12 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12 lg:px-8 lg:py-12">
        {/* Copy */}
        <div className="relative z-10 min-w-0 space-y-5 text-center sm:space-y-6 lg:text-start">
          <p className="inline-flex items-center gap-2 rounded-full border border-mk-line bg-white/90 px-3.5 py-1 text-sm font-semibold text-mk-body shadow-sm">
            <Building2 className="h-4 w-4 text-mk-plum" aria-hidden />
            {eyebrow}
          </p>
          <h1 id="hero-title" className="text-[1.75rem] font-extrabold leading-[1.4] text-mk-ink min-[390px]:text-[2rem] sm:text-5xl sm:leading-[1.25] xl:text-[3.4rem]">
            {lead}
            {accent ? <span className="block text-mk-plum">{accent}</span> : null}
          </h1>
          <p className="mx-auto max-w-xl text-base leading-8 text-mk-body sm:text-lg lg:mx-0 xl:text-xl xl:leading-9">{subheadline}</p>
          <div className="flex flex-col items-center gap-3 lg:items-start">
            <Link href={ctaHref} data-cta="hero" className={cn(BTN_PRIMARY, "h-14 w-full max-w-sm px-7 text-base sm:w-auto sm:max-w-none lg:text-lg")}>
              {ctaLabel}
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </Link>
            {microcopy ? <p className="max-w-sm text-sm leading-6 text-mk-muted sm:max-w-none">{microcopy}</p> : null}
            <Link href="#proof" className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-mk-pink-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50">
              {H.secondaryCta} <ArrowDown className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Product visual (illustrative, labelled) */}
        <div className="relative min-w-0">
          {/* The big brand circle behind the product. Centred by the inline transform (the glow keyframes reuse it), so reduced motion keeps it in place. */}
          <div
            aria-hidden
            className="gw-glow absolute left-1/2 top-[62%] -z-10 aspect-square w-[105%] max-w-[56rem] sm:w-[125%] lg:top-1/2 rounded-full bg-gradient-to-b from-mk-plum to-mk-pink opacity-90 shadow-[0_40px_120px_-30px_color-mix(in_srgb,var(--color-mk-plum)_60%,transparent)] lg:left-[38%]"
            style={{ transform: "translate(-50%, -50%)" }}
          />
          <div className="relative mx-auto max-w-2xl">
            {visual ?? (
              <>
                <CampaignWindow rows={3} ai={ai} />
                <div className="animate-float absolute left-0 top-full -mt-3 hidden lg:block xl:-left-10">
                  <FloatingCard ai={ai} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {footer}
    </section>
  )
}
