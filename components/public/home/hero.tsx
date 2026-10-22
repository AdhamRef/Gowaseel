import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowDown, Building2, Lightbulb, MessageCircle, Phone, Sparkles } from "lucide-react"
import { CTA_VARIANTS, HERO_VARIANTS, HOME } from "@/content/copy"
import { DEMO_ROWS } from "./demo-data"
import { ExampleBadge, PRIMARY_CTA, ProductFrame, SECONDARY_CTA } from "./ui"

const PILLAR_ICONS = [<Building2 key="b" />, <Lightbulb key="l" />, <MessageCircle key="m" />]
const STATUS: Record<string, { label: string; cls: string }> = {
  INTERESTED: { label: "مهتم", cls: "bg-emerald-50 text-emerald-700" },
  CONTACTED: { label: "اتواصلت", cls: "bg-pink-50 text-pink-700" },
  SAVED: { label: "محفوظ", cls: "bg-indigo-50 text-indigo-700" },
  NEW: { label: "جديد", cls: "bg-gray-100 text-gray-600" },
}

/** Compact, read-only rendering of a campaign table (illustrative data). */
function CampaignWindow({ rows = 4 }: { rows?: number }) {
  return (
    <ProductFrame title="حملة: مطاعم في الجيزة — تسويق على السوشيال" badge={<ExampleBadge>بيانات توضيحية</ExampleBadge>}>
      <div className="overflow-hidden text-start">
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_auto] gap-3 border-b border-gray-100 bg-gray-50/60 px-4 py-2 text-[0.6875rem] font-semibold text-gray-500">
          <span>الشركة</span>
          <span>التواصل</span>
          <span>فكرة البيع</span>
          <span>الحالة</span>
        </div>
        <ul className="divide-y divide-gray-100">
          {DEMO_ROWS.slice(0, rows).map((r) => (
            <li key={r.resultId} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_auto] items-center gap-3 px-4 py-3 text-xs">
              <span className="min-w-0">
                <span className="block truncate font-bold text-zinc-800">{r.name}</span>
                <span className="block truncate text-[0.6875rem] text-gray-500">{r.area}</span>
              </span>
              <span className="flex min-w-0 items-center gap-1 text-gray-700" dir="ltr">
                {r.phones[0] ? (
                  <>
                    <Phone className="h-3 w-3 shrink-0 text-gray-400" aria-hidden />
                    <span className="truncate tabular-nums">{r.phones[0]}</span>
                  </>
                ) : (
                  <span className="text-gray-300">—</span>
                )}
              </span>
              <span className="truncate text-gray-600">{r.insight?.opportunityAngle}</span>
              <span className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${STATUS[r.prospectStatus].cls}`}>{STATUS[r.prospectStatus].label}</span>
            </li>
          ))}
        </ul>
      </div>
    </ProductFrame>
  )
}

/** Floating opener card, as shown in the lead panel. */
function OpenerCard() {
  const r = DEMO_ROWS[0]
  return (
    <div className="w-[19rem] rounded-2xl border border-gray-200 bg-white p-4 text-start shadow-[0_30px_60px_-30px_rgba(100,13,95,0.55)]">
      <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
        <MessageCircle className="h-4 w-4" aria-hidden /> رسالة البداية — {r.name}
      </p>
      <p className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs leading-6 text-emerald-950">{r.insight?.whatsappMessage}</p>
      <p className="mt-2 text-[0.6875rem] text-gray-500">بتعدّلها وتبعتها بنفسك</p>
    </div>
  )
}

export function Hero({
  variant = "A",
  ctaVariant = "A",
  ctaHref = "#try",
  badge = HOME.hero.badge,
  headline,
  subheadline,
  visual,
  extra,
}: {
  variant?: keyof typeof HERO_VARIANTS
  ctaVariant?: keyof typeof CTA_VARIANTS
  ctaHref?: string
  badge?: string
  /** Overrides for audience landing pages (ad message match). */
  headline?: string
  subheadline?: string
  visual?: ReactNode
  extra?: ReactNode
}) {
  const h = { headline: headline ?? HERO_VARIANTS[variant].headline, subheadline: subheadline ?? HERO_VARIANTS[variant].subheadline }
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-white">
      <div aria-hidden className="gw-dot-pattern absolute inset-0 -z-10 [mask-image:radial-gradient(100vw_circle_at_center,black,transparent)] md:[mask-image:radial-gradient(70vw_circle_at_center,black,transparent)]" />
      <div className="mx-auto grid w-full max-w-[90rem] grid-cols-1 items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8 lg:px-8 lg:py-12">
        {/* Copy */}
        <div className="relative z-10 min-w-0 space-y-6 text-center lg:text-right">
          <p className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white/90 px-4 py-1.5 shadow-sm backdrop-blur-sm">
            <Sparkles className="h-4 w-4 text-[#EA2264]" aria-hidden />
            <span className="text-sm font-semibold text-gray-700">{badge}</span>
          </p>
          <h1 id="hero-title" className="text-[1.875rem] font-extrabold leading-[1.35] text-[#0D1164] sm:text-5xl sm:leading-[1.25] xl:text-[3.4rem]">
            {h.headline}
          </h1>
          <p className="animate-fade-up mx-auto max-w-2xl text-base leading-8 text-gray-600 sm:text-lg lg:mx-0 xl:text-xl xl:leading-9" style={{ animationDelay: "120ms" }}>
            {h.subheadline}
          </p>
          <div className="animate-fade-up flex flex-col items-center gap-3 sm:flex-row lg:justify-start" style={{ animationDelay: "200ms" }}>
            <Link href={ctaHref} data-cta="hero" className={`${PRIMARY_CTA} w-full max-w-xs px-7 py-4 text-base sm:w-auto lg:text-lg`}>
              {CTA_VARIANTS[ctaVariant]}
            </Link>
            <Link href="#how" className={`${SECONDARY_CTA} w-full max-w-xs px-6 py-4 text-base sm:w-auto`}>
              {HOME.hero.secondaryCta} <ArrowDown className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <p className="animate-fade-up text-sm text-gray-500" style={{ animationDelay: "240ms" }}>
            {HOME.hero.microcopy}
          </p>
          <ul className="animate-fade-up grid grid-cols-3 gap-3 pt-2 sm:max-w-lg lg:mx-0" style={{ animationDelay: "280ms" }}>
            {HOME.hero.pillars.map((p, i) => (
              <li key={p.title} className="flex flex-col items-center gap-2 rounded-2xl border border-gray-100 bg-white/80 p-3 text-center shadow-sm lg:items-start lg:text-start">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white [&_svg]:h-5 [&_svg]:w-5">{PILLAR_ICONS[i]}</span>
                <span className="text-sm font-bold text-zinc-800">{p.title}</span>
                <span className="text-xs leading-5 text-gray-500">{p.body}</span>
              </li>
            ))}
          </ul>
          {extra}
        </div>

        {/* Product visual */}
        <div className="relative min-w-0">
          <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[130%] max-w-[56rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-[#640D5F] to-[#EA2264] opacity-90 lg:left-[30%]" />
          <div className="relative mx-auto max-w-2xl">
            {visual ?? (
              <>
            <div className="hidden sm:block">
              <CampaignWindow />
            </div>
            <div className="sm:hidden">
              <CampaignWindow rows={2} />
            </div>
            <div className="animate-float absolute -bottom-28 left-2 hidden md:block lg:-left-8">
              <OpenerCard />
            </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white to-transparent" />
    </section>
  )
}
