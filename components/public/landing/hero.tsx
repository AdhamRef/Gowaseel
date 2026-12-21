import Link from "next/link"
import type { ComponentType, CSSProperties, ReactNode } from "react"
import { ArrowLeft, Check, Download, Globe, Infinity as InfinityIcon, Mail, MapPin, Phone, Sparkles, Target } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"
import { CountUp } from "./count-up"
import { NEUTRAL_ROWS, NEUTRAL_STATUS, type NeutralRow } from "./demo-data"
import { CAIRO, CITIES, EGYPT_PATH, MAP_H, MAP_W, NILE_PATHS, PINS, project } from "./egypt-map"
import { BTN_PRIMARY, ExampleBadge, PANEL } from "./ui"

const H = HOME.hero
const F = H.figure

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

/** Contact channels, in the order the app shows them. */
const CHANNELS: { key: keyof NeutralRow["has"]; icon: ComponentType<{ className?: string }> }[] = [
  { key: "phone", icon: Phone },
  { key: "website", icon: Globe },
  { key: "email", icon: Mail },
  { key: "address", icon: MapPin },
]

const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`

/**
 * Egypt as a glowing dot map: the dots fill the country (one SVG pattern, not
 * hundreds of nodes), the Nile glows mint, city dots sit on top, and the
 * chosen area (Cairo) pulses while clients light up around it. Decorative.
 */
function EgyptMap() {
  const [cx, cy] = CAIRO
  return (
    <svg viewBox={`-12 -12 ${MAP_W + 24} ${MAP_H + 24}`} className="relative block h-auto w-full overflow-visible" aria-hidden>
      <defs>
        <pattern id="eg-dots" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1.25" fill="#8FB0FF" />
        </pattern>
        <radialGradient id="eg-heat" cx={pct(cx, MAP_W)} cy={pct(cy, MAP_H)} r="62%">
          <stop offset="0" stopColor="#16D3CA" stopOpacity="0.55" />
          <stop offset="0.18" stopColor="#3B67D6" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#3B67D6" stopOpacity="0.06" />
          <stop offset="1" stopColor="#3B67D6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="eg-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16285A" />
          <stop offset="1" stopColor="#0B1533" />
        </linearGradient>
        <linearGradient id="eg-nile" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3B67D6" stopOpacity="0.5" />
          <stop offset="1" stopColor="#4FE3DA" />
        </linearGradient>
        <clipPath id="eg-clip">
          <path d={EGYPT_PATH} />
        </clipPath>
      </defs>

      {/* Country: soft navy body, dot matrix, heat around the chosen area, crisp edge. */}
      <path d={EGYPT_PATH} fill="url(#eg-fill)" />
      <g clipPath="url(#eg-clip)">
        <rect x="-12" y="-12" width={MAP_W + 24} height={MAP_H + 24} fill="url(#eg-dots)" opacity="0.32" />
        <rect x="-12" y="-12" width={MAP_W + 24} height={MAP_H + 24} fill="url(#eg-heat)" />
      </g>
      <path d={EGYPT_PATH} fill="none" stroke="#7C9DFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinejoin="round" />

      {/* The Nile: a wide soft glow under a thin bright line. */}
      {NILE_PATHS.map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke="#16D3CA" strokeOpacity="0.18" strokeWidth="7" strokeLinecap="round" />
          <path d={d} fill="none" stroke="url(#eg-nile)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      ))}

      {/* Cities. */}
      {CITIES.map((c, i) => {
        const [x, y] = project(c)
        return <circle key={i} cx={x} cy={y} r="2.2" fill="#C9D7FF" fillOpacity="0.55" />
      })}

      {/* Target area: sonar rings + core. */}
      <circle cx={cx} cy={cy} r="30" fill="#16D3CA" fillOpacity="0.08" />
      <circle className="gw-sonar-svg" cx={cx} cy={cy} r="14" fill="none" stroke="#16D3CA" strokeWidth="1.5" />
      <circle className="gw-sonar-svg [animation-delay:1.6s]" cx={cx} cy={cy} r="14" fill="none" stroke="#16D3CA" strokeWidth="1.5" />

      {/* Clients lighting up around the area. */}
      {PINS.map(([dx, dy], i) => (
        <g key={i} className="gw-pin" style={{ ["--pin-i" as string]: i } as CSSProperties}>
          <circle cx={cx + dx} cy={cy + dy} r="4.5" fill="#16D3CA" fillOpacity="0.22" />
          <circle cx={cx + dx} cy={cy + dy} r="2.1" fill="#E6FFFD" />
        </g>
      ))}
      <circle cx={cx} cy={cy} r="5" fill="#16D3CA" stroke="#070D1E" strokeWidth="2" />
    </svg>
  )
}

/** The campaign the clients land in: live count, the brief, and the first clients with their contact channels. */
function CampaignPanel({ exportOn, ai }: { exportOn: boolean; ai: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[1.25rem] bg-[#0E1834]/95 text-start text-mk-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(143,176,255,0.14)] sm:bg-[#0E1834]/80 sm:backdrop-blur-xl">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#8FB0FF]/50 to-transparent" />
      <div className="flex items-center gap-2 px-4 pb-1 pt-3.5">
        <span aria-hidden className="h-5 w-5 shrink-0 rounded-md bg-gradient-to-br from-[#3B67D6] to-mk-pink" />
        <span className="text-sm font-bold">{F.title}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[0.6875rem] font-semibold text-mk-body">
          <MapPin className="h-3 w-3 text-mk-pink" aria-hidden /> {F.area}
        </span>
        <ExampleBadge className="ms-auto px-2 py-0.5 text-[0.625rem]" />
      </div>

      <div className="flex items-end justify-between gap-3 px-4 pb-3 pt-2">
        <p className="leading-none">
          <span className="block text-[2rem] font-black text-white sm:text-[2.25rem]">
            <CountUp to={128} />
          </span>
          <span className="mt-1.5 block text-xs font-semibold text-mk-body">{F.count}</span>
        </p>
        <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[0.6875rem] font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
          <LiveDot tone="emerald" /> {F.live}
        </span>
      </div>
      <div aria-hidden className="mx-4 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="gw-fill h-full w-[72%] rounded-full bg-gradient-to-l from-mk-pink to-[#3B67D6]" />
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 pt-3">
        {[
          { icon: Target, label: F.tokens.type },
          { icon: Phone, label: F.tokens.phone },
        ].map(({ icon: Icon, label }) => (
          <span key={label} className="inline-flex items-center gap-1 rounded-md bg-[#3B67D6]/15 px-2 py-1 text-[0.6875rem] font-semibold text-[#A9C1FF] ring-1 ring-inset ring-[#3B67D6]/25">
            <Icon className="h-3 w-3" aria-hidden /> {label}
          </span>
        ))}
      </div>

      <ul className="mt-2 divide-y divide-white/[0.06]">
        {NEUTRAL_ROWS.slice(0, 3).map((r, i) => (
          <li key={r.id} className="gw-row-in flex items-center gap-3 px-4 py-2.5" style={{ ["--row-i" as string]: i } as CSSProperties}>
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#3B67D6]/30 to-mk-pink/25 text-xs font-bold text-white ring-1 ring-inset ring-white/10">
              {r.letter}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block select-none truncate text-[0.8125rem] font-bold text-white/90 blur-[3px]">{F.name}</span>
              <span className="block truncate text-[0.6875rem] text-mk-muted">{r.area}</span>
            </span>
            <span className="hidden items-center gap-1.5 min-[400px]:flex">
              {CHANNELS.map(({ key, icon: Icon }) => (
                <Icon key={key} className={cn("h-3.5 w-3.5", r.has[key] ? "text-mk-pink" : "text-white/20")} />
              ))}
            </span>
            <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[0.625rem] font-bold", NEUTRAL_STATUS[r.status].cls)}>{NEUTRAL_STATUS[r.status].label}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-[0.6875rem] font-semibold text-mk-muted">
        <span className="inline-flex items-center gap-1.5">
          <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={3} aria-hidden /> {F.footer}
        </span>
        {exportOn ? (
          <span className="inline-flex items-center gap-1 text-mk-body">
            <Download className="h-3.5 w-3.5" aria-hidden /> {F.export}
          </span>
        ) : null}
        {ai ? (
          <span className="inline-flex items-center gap-1 text-[#A9C1FF]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> {F.ai}
          </span>
        ) : null}
      </div>
    </div>
  )
}

/**
 * The hero figure «مصر → حملتك»: a dot map of Egypt on the big blue glow, the
 * chosen area pulsing with clients lighting up, a flow line, and the campaign
 * they land in. One labelled illustration (role="img"): no industry, seller or
 * real names.
 */
function HeroFigure({ exportOn, ai }: { exportOn: boolean; ai: boolean }) {
  const [cx, cy] = CAIRO
  return (
    <div className="relative min-w-0">
      <figure role="img" aria-label={F.label} className="relative isolate mx-auto w-full max-w-[24rem] sm:max-w-[34rem] lg:max-w-[36rem]">
        {/* The big blue circle, now a glow behind the map. */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[38%] -z-10 aspect-square w-[120%] -translate-x-1/2 -translate-y-1/2">
          <div className="gw-breathe absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(59,103,214,0.42),rgba(46,139,218,0.16)_42%,transparent_68%)]" />
          <div className="absolute inset-[14%] hidden rounded-full ring-1 ring-[#8FB0FF]/10 sm:block" />
          <div className="absolute inset-[2%] hidden rounded-full ring-1 ring-[#8FB0FF]/[0.06] sm:block" />
        </div>

        <div className="relative">
          <EgyptMap />
          {/* Area label next to the pulsing target. */}
          <span
            className="absolute -translate-y-1/2 whitespace-nowrap rounded-full bg-[#0E1834]/90 px-2.5 py-1 text-[0.6875rem] font-bold text-white shadow-lg ring-1 ring-mk-pink/40"
            style={{ right: `calc(${100 - ((cx + 12) / (MAP_W + 24)) * 100}% + 1.1rem)`, top: pct(cy + 12, MAP_H + 24) }}
          >
            <span aria-hidden className="me-1 inline-block h-1.5 w-1.5 rounded-full bg-mk-pink align-middle" />
            {F.area}
          </span>
          {/* Brief chip floating over the western desert. */}
          <span className="absolute left-[3%] top-[30%] hidden items-center gap-1.5 rounded-xl bg-[#0E1834]/85 px-3 py-2 text-[0.75rem] font-semibold text-mk-body shadow-xl ring-1 ring-white/10 sm:inline-flex">
            <Target className="h-3.5 w-3.5 text-[#8FB0FF]" aria-hidden /> {F.tokens.type}
          </span>
        </div>

        {/* Campaign panel: over the western desert on larger screens, under the map on phones. */}
        <div className="relative z-10 -mt-16 sm:absolute sm:-bottom-6 sm:-left-4 sm:mt-0 sm:w-[64%] lg:-left-8">
          <div className="gw-float-sm">
            <CampaignPanel exportOn={exportOn} ai={ai} />
          </div>
        </div>
      </figure>
    </div>
  )
}

/**
 * Dark hero panel: capability badge, two-line headline, one sentence, ONE
 * primary action with a micro line, then the labelled Egypt-map figure. The
 * H1, sub and CTA have no entrance animation (they are the LCP); no image.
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
  ai = false,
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
  /** Excel export is live (shown in the campaign footer). */
  exportOn?: boolean
  /** AI openers are live (shown in the campaign footer). */
  ai?: boolean
}) {
  // Industry pages carry longer headlines: smaller desktop type keeps them to three lines.
  const long = lead.length + (accent?.length ?? 0) > 48
  return (
    <section aria-labelledby="hero-title" className={cn(PANEL, "mt-2 bg-[#081131] after:ring-[#1C2A50]")}>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(80%_60%_at_80%_0%,rgba(59,103,214,0.22),transparent_60%),radial-gradient(60%_50%_at_10%_100%,rgba(22,211,202,0.08),transparent_70%)]"
      />
      <div
        aria-hidden
        className="mk-grid absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_30%,#000_20%,transparent_75%)]"
      />
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-24 pt-10 sm:px-8 sm:pb-32 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8 lg:px-12 lg:pb-36 lg:pt-20">
        {/* Copy (first in DOM → right side in RTL) */}
        <div className="relative z-10 min-w-0 text-center lg:text-start">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-sm font-semibold text-mk-body ring-1 ring-inset ring-white/10">
            <LiveDot /> {badge}
          </p>
          <h1
            id="hero-title"
            className={cn(
              "text-balance text-[2rem] font-extrabold leading-[1.3] text-white sm:text-5xl sm:leading-[1.22]",
              long ? "lg:text-[2.5rem] xl:text-[2.75rem]" : "lg:text-[2.875rem] xl:text-[3.25rem]",
            )}
          >
            {lead}
            {accent ? <span className="block bg-gradient-to-l from-[#8FB0FF] via-[#7CC4FF] to-mk-pink bg-clip-text pb-1 text-transparent">{accent}</span> : null}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-mk-body sm:text-lg sm:leading-9 lg:mx-0">{subheadline}</p>
          <div className="mt-8 flex flex-col items-center gap-3 lg:items-start">
            <Link
              href={ctaHref}
              data-cta="hero"
              className={cn(
                BTN_PRIMARY,
                "group h-14 w-full max-w-sm px-8 text-base shadow-[0_0_0_1px_rgba(143,176,255,0.25),0_18px_44px_-12px_color-mix(in_srgb,var(--cta)_85%,transparent)] focus-visible:ring-offset-[#081131] sm:w-auto sm:max-w-none lg:text-lg",
              )}
            >
              {ctaLabel}
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
            </Link>
            <p className="text-sm text-mk-muted">{H.micro}</p>
            {trial ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> {trial}
              </p>
            ) : null}
          </div>
        </div>

        <HeroFigure exportOn={exportOn} ai={ai} />
      </div>
    </section>
  )
}

/** The numbers card overlapping the hero panel's bottom edge: capability numbers only (no counts we haven't measured). */
export function NumbersBand({ types, governorates }: { types: number; governorates: number }) {
  const n = HOME.numbers
  const items: { key: string; figure: ReactNode; label: string }[] = [
    { key: "types", figure: <span dir="ltr">+{types.toLocaleString("en-US")}</span>, label: n.types },
    { key: "govs", figure: governorates.toLocaleString("en-US"), label: n.governorates },
    { key: "expiry", figure: <InfinityIcon className="h-9 w-9" strokeWidth={2.5} aria-hidden />, label: n.expiry },
    { key: "refund", figure: n.refund.figure, label: n.refund.label },
  ]
  return (
    <section aria-label="جوميكسو في سطور" className="relative z-10 -mt-12 px-4 sm:-mt-14 sm:px-8 lg:-mt-16 lg:px-12">
      <ul className="mx-auto grid max-w-5xl grid-cols-2 gap-px overflow-hidden rounded-[1.25rem] bg-white/[0.07] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.08] lg:grid-cols-4">
        {items.map((it) => (
          <li key={it.key} className="flex flex-col items-center justify-center bg-[#0D1630] px-4 py-6 text-center sm:py-7">
            <span className="flex h-10 items-center justify-center bg-gradient-to-b from-white to-[#A9C1FF] bg-clip-text text-[1.875rem] font-black leading-none text-transparent tabular-nums sm:text-4xl [&_svg]:text-[#A9C1FF]">
              {it.figure}
            </span>
            <span className="mt-2 max-w-[13rem] text-xs leading-5 text-mk-body sm:text-sm sm:leading-6">{it.label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
