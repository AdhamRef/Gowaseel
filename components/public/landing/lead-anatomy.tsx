import type { ReactNode } from "react"
import { Building2, Check, Database, Download, FileSpreadsheet, Globe, Lightbulb, ListChecks, ListPlus, Mail, MapPin, Phone, X } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { DEMO_ROWS } from "./demo-data"
import { CARD, ExampleBadge, MkHeading, MkSection, StepNumber } from "./ui"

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
 * each part numbered and explained, then raw list vs organised campaign.
 * AI and export parts appear only when those capabilities are live.
 */
export function LeadAnatomy({ caps }: { caps: PublicCapabilities }) {
  const p = HOME.proof
  const r = DEMO_ROWS[0]
  const keys: PartKey[] = ["business", "contacts", "source", "status", ...(caps.export ? (["export"] as const) : []), ...(caps.ai ? (["ai"] as const) : [])]
  const num = (k: PartKey) => keys.indexOf(k) + 1

  return (
    <MkSection id="proof" labelledBy="proof-title" tone="canvas" texture="dots">
      <MkHeading id="proof-title" eyebrow={p.eyebrow} title={p.headline} lead={p.lead} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
        {/* The record */}
        <article aria-label={`${r.name} (مثال توضيحي)`} className={cn(CARD, "overflow-hidden rounded-mk-frame shadow-mk-frame")}>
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
              <span className="text-mk-muted">· اتجاب ١ أكتوبر</span>
            </p>
            <p className="mt-2.5 flex items-center gap-2 text-xs text-mk-muted">
              اكتمال البيانات
              <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-mk-canvas">
                <span className="block h-full rounded-full bg-mk-ink/70" style={{ width: `${r.coverageScore}%` }} />
              </span>
              <span className="tabular-nums">{r.coverageScore.toLocaleString("ar-EG")}٪</span>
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
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-mk-ink px-3 py-1.5 text-xs font-semibold text-white">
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

        {/* Legend */}
        <ol className="space-y-6">
          {keys.map((k) => (
            <li key={k} className="flex gap-4">
              <StepNumber n={num(k)} />
              <div>
                <h3 className="flex items-center gap-2 font-bold text-mk-ink">
                  <span aria-hidden className="text-mk-plum [&_svg]:h-4 [&_svg]:w-4">
                    {PART_ICONS[k]}
                  </span>
                  {p.parts[k].title}
                </h3>
                <p className="mt-1 text-[0.9375rem] leading-7 text-mk-body">{p.parts[k].body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Raw list vs organised campaign */}
      <div className="mt-16 lg:mt-20">
        <h3 className="mb-6 text-center text-xl font-bold text-mk-ink sm:text-2xl">{p.compare.headline}</h3>
        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
          <div className="rounded-mk-card border border-mk-line bg-white/60 p-6">
            <p className="font-bold text-mk-muted">{p.compare.raw.title}</p>
            <ul className="mt-4 space-y-3">
              {p.compare.raw.items.map((x) => (
                <li key={x} className="flex gap-2.5 text-[0.9375rem] leading-7 text-mk-body">
                  <X className="mt-1.5 h-4 w-4 shrink-0 text-mk-muted" aria-hidden /> {x}
                </li>
              ))}
            </ul>
          </div>
          <div className={cn(CARD, "border-mk-plum/20 p-6")}>
            <p className="font-bold text-mk-plum">{p.compare.campaign.title}</p>
            <ul className="mt-4 space-y-3">
              {p.compare.campaign.items.map((x) => (
                <li key={x} className="flex gap-2.5 text-[0.9375rem] leading-7 text-mk-ink">
                  <Check className="mt-1.5 h-4 w-4 shrink-0 text-mk-plum" strokeWidth={3} aria-hidden /> {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </MkSection>
  )
}
