import type { ReactNode } from "react"
import { Building2, Database, Download, FileSpreadsheet, Globe, Lightbulb, ListChecks, ListPlus, Mail, MapPin, Phone } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { DEMO_ROWS } from "./demo-data"
import { CARD, ExampleBadge, StepNumber } from "./ui"

type PartKey = keyof typeof HOME.proof.parts

const PART_ICONS: Record<PartKey, ReactNode> = {
  business: <Building2 />,
  contacts: <Phone />,
  source: <Database />,
  status: <ListChecks />,
  export: <FileSpreadsheet />,
  ai: <Lightbulb />,
}

/** One annotated block of the record card; its number matches the legend. */
function Part({ n, children, className }: { n: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative border-t border-mk-line py-4 ps-5 pe-12 first:border-t-0 sm:pe-14", className)}>
      <StepNumber n={n} className="absolute left-4 top-4 h-6 w-6 text-xs" />
      {children}
    </div>
  )
}

function ContactLine({ icon, value, ltr = true }: { icon: ReactNode; value: string | null; ltr?: boolean }) {
  return (
    <p className="flex items-center gap-2 text-sm">
      <span className="text-mk-muted [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
      {value ? (
        <span dir={ltr ? "ltr" : undefined} className="truncate text-mk-ink tabular-nums">
          {value}
        </span>
      ) : (
        <span className="text-mk-muted">مش متاح</span>
      )}
    </p>
  )
}

/**
 * Product proof: one company as it appears in a campaign (illustrative data),
 * each part numbered with a one-line explanation.
 * AI and export parts appear only when those capabilities are live.
 */
export function LeadAnatomy({ caps }: { caps: PublicCapabilities }) {
  const p = HOME.proof
  const r = DEMO_ROWS[0]
  const keys: PartKey[] = ["business", "contacts", "source", "status", ...(caps.export ? (["export"] as const) : []), ...(caps.ai ? (["ai"] as const) : [])]
  const num = (k: PartKey) => keys.indexOf(k) + 1

  return (
    <section id="proof" aria-labelledby="proof-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-mk-ink px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      {/* Background photo (Unsplash License) under a deep navy wash. */}
      <img src={p.photo.src} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-l from-[#0b1a3c] via-[#0b1a3c]/92 to-[#13306f]/80" />
      <div aria-hidden className="absolute -right-32 -top-32 -z-10 h-96 w-96 rounded-full bg-cta/30 blur-3xl" />
      <span dir="ltr" className="absolute bottom-3 left-4 text-[0.625rem] text-white/40">
        {p.photo.credit}
      </span>
      <div className="mx-auto max-w-6xl">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
        {/* Heading + legend (first in DOM → right side in RTL) */}
        <div>
          <div data-reveal>
            <p className="text-sm font-bold tracking-wide text-[#8fb0ff]">{p.eyebrow}</p>
            <h2 id="proof-title" className="mt-3 text-[1.875rem] font-extrabold leading-[1.35] text-white sm:text-[2.5rem]">
              {p.headline}
            </h2>
            <p className="mt-4 text-base leading-8 text-white/70 sm:text-lg">{p.lead}</p>
          </div>
          <ol className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {keys.map((k) => (
              <li key={k} data-reveal style={{ ["--reveal-i" as string]: num(k) }} className="flex gap-3.5">
                <StepNumber n={num(k)} className="bg-white/10 text-white ring-1 ring-white/20 backdrop-blur" />
                <div>
                  <h3 className="flex items-center gap-2 font-bold text-white">
                    <span aria-hidden className="text-[#8fb0ff] [&_svg]:h-4 [&_svg]:w-4">
                      {PART_ICONS[k]}
                    </span>
                    {p.parts[k].title}
                  </h3>
                  <p className="mt-1 text-sm leading-7 text-white/65">{p.parts[k].body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* The record */}
        <article data-reveal aria-label={`${r.name} (مثال توضيحي)`} className={cn(CARD, "overflow-hidden rounded-mk-frame shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)] ring-1 ring-white/10")}>
          <div className="flex items-center justify-between gap-3 border-b border-mk-line bg-mk-canvas/60 px-5 py-3">
            <span className="text-xs font-semibold text-mk-muted">شركة من حملة «مطاعم في الجيزة»</span>
            <ExampleBadge />
          </div>
          <Part n={num("business")}>
            <h3 className="text-lg font-bold text-mk-ink">{r.name}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-mk-body">
              <MapPin className="h-4 w-4 text-mk-muted" aria-hidden /> {r.category} · {r.area}
            </p>
            {r.address ? <p className="mt-1 text-sm text-mk-muted">{r.address}</p> : null}
          </Part>
          <Part n={num("contacts")} className="space-y-2">
            <ContactLine icon={<Phone />} value={r.phones[0] ?? null} />
            <ContactLine icon={<Globe />} value={r.website} />
            <ContactLine icon={<Mail />} value={r.emails[0] ?? null} />
          </Part>
          <Part n={num("source")}>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mk-body">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="font-semibold text-mk-ink">{r.source}</span>
              <span className="text-mk-muted">· اتجاب 1 أكتوبر</span>
            </p>
            <p className="mt-2.5 flex items-center gap-2 text-xs text-mk-muted">
              اكتمال البيانات
              <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-mk-canvas">
                <span className="block h-full rounded-full bg-mk-ink/70" style={{ width: `${r.coverageScore}%` }} />
              </span>
              <span className="tabular-nums">{r.coverageScore.toLocaleString("en-US")}%</span>
            </p>
          </Part>
          <Part n={num("status")}>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span className="rounded-full border border-mk-line px-2.5 py-1 text-mk-muted">اتواصلت</span>
              <span className="rounded-full bg-emerald-700 px-2.5 py-1 text-white">مهتم</span>
              <span className="rounded-full border border-mk-line px-2.5 py-1 text-mk-muted">مش مهتم</span>
              <span className="ms-auto inline-flex items-center gap-1 rounded-lg border border-mk-line px-2.5 py-1 font-semibold text-mk-body">
                <ListPlus className="h-3.5 w-3.5" aria-hidden /> احفظ في قائمة
              </span>
            </div>
          </Part>
          {caps.export ? (
            <Part n={num("export")}>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-cta px-3 py-1.5 text-xs font-semibold text-white">
                <Download className="h-3.5 w-3.5" aria-hidden /> تصدير Excel
              </span>
            </Part>
          ) : null}
          {caps.ai && r.insight ? (
            <Part n={num("ai")} className="space-y-2">
              <p className="text-xs font-bold text-mk-pink-ink">فكرة البيع</p>
              <p className="text-sm leading-7 text-mk-ink">{r.insight.opportunityAngle}</p>
              <p className="rounded-xl bg-emerald-50 p-3 text-sm leading-7 text-emerald-950">{r.insight.whatsappMessage}</p>
            </Part>
          ) : null}
        </article>
      </div>
      </div>
    </section>
  )
}
