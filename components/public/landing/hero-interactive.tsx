"use client"

import { useEffect, useMemo, type ReactNode } from "react"
import { Check, MessageCircle } from "lucide-react"
import { HOME } from "@/content/copy"
import { Guilloche } from "@/components/brand/guilloche"
import { StatementCard, StatementLine, type Channel } from "@/components/kit/statement"
import { maskRef } from "@/lib/mask"
import { cn } from "@/components/public/cn"
import { BriefBar, registerOptions, setBrief, useBrief, type PickerOptions } from "./brief"
import { NEUTRAL_ROWS } from "./demo-data"

const H = HOME.hero
const S = H.statement

/**
 * The live statement («كشف عملاء»). It mirrors the brief: the type and area the
 * visitor picks re-title the card and appear on every line, so each visitor sees
 * their own statement. Lines show a generic kind with a masked name and phone,
 * never a real business; one caption «مثال توضيحي — مش بيانات حقيقية». The lines
 * slide in once (90ms apart) and again only when the pick changes. No counters,
 * no "arriving now" claims.
 */
function LiveStatement({ options, quickPicks }: { options: PickerOptions; quickPicks: { key: string }[] }) {
  const { type, gov } = useBrief()
  const picked = useMemo(() => options.groups.flatMap((g) => g.options).find((o) => o.key === type) ?? null, [options, type])
  const g = options.govs.find((x) => x.key === gov) ?? options.govs.find((x) => x.ar === S.govDefault) ?? options.govs[0]
  const typeLabel = picked?.ar ?? S.typeDefault
  // Industry pages: before a pick, the example shows that industry's own client types.
  const kinds = quickPicks.flatMap((q) => options.groups.flatMap((x) => x.options).find((o) => o.key === q.key)?.one ?? [])
  const animKey = `${type}|${g.key}`
  return (
    <figure aria-label={S.label} className="relative mx-auto w-full min-w-0 max-w-[30rem] lg:mx-0 lg:max-w-none">
      {/* The rosette the card sits on: engraved fine-lines that fade out (radial mask). */}
      <Guilloche variant="rosette" className="absolute start-1/2 top-1/2 -z-10 size-[34rem] -translate-y-1/2 translate-x-1/2 text-primary/[0.09] sm:size-[40rem]" />
      <StatementCard
        title={S.title(typeLabel, g.ar)}
        meta={S.meta}
        reference={maskRef("4821")}
        footer={
          <>
            <span className="text-muted-foreground">{S.footerCount}</span>
            <span className="font-semibold text-success-ink">{S.footerFree}</span>
          </>
        }
        className="shadow-lg"
      >
        {NEUTRAL_ROWS.map((r, i) => (
          <StatementLine
            key={`${animKey}-${r.id}`}
            name={`${picked?.one ?? (kinds.length ? kinds[i % kinds.length] : r.kind)} ${r.mask}`}
            sub={`${g.places[i % g.places.length]}، ${g.ar}`}
            source={S.source}
            date={S.date}
            channels={r.channels as Channel[]}
            phone={r.phone}
            masked={false}
            animateIndex={i}
            // Phones: 3 lines, so the first two stay inside the first 1.3 screens.
            className={cn(i >= 3 && "max-sm:hidden")}
          />
        ))}
      </StatementCard>
      <figcaption className="mt-3 text-center text-meta text-subtle-foreground lg:text-start">{S.caption}</figcaption>
    </figure>
  )
}

/**
 * Hero interaction: the brief bar and the statement that mirrors it, plus the
 * three true reasons and the founder chip under the CTA. `intro` (H1, sub) is
 * rendered on the server and passed in, so the LCP text never waits for JS.
 */
export function HeroInteractive({
  intro,
  options,
  quickPicks = [],
  ctaLabel,
  ctaHref,
  trial,
  founder = null,
}: {
  intro: ReactNode
  options: PickerOptions
  quickPicks?: { key: string; ar: string }[]
  ctaLabel: string
  ctaHref: string
  trial?: string | null
  founder?: { name: string; photo?: string; href?: string | null } | null
}) {
  useEffect(() => registerOptions(options), [options])
  const { type } = useBrief()
  return (
    <div className="container-page grid grid-cols-1 items-center gap-10 pb-12 pt-8 sm:pb-16 sm:pt-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-12 lg:pb-20 lg:pt-16">
      {/* Copy + brief bar (first in DOM → the start/right side in RTL) */}
      <div className="relative z-10 min-w-0">
        {intro}

        <div className="mt-6 max-w-[34rem] rounded-2xl border bg-card p-2.5 shadow-card sm:p-3 lg:mt-8">
          <BriefBar ctaLabel={ctaLabel} ctaHref={ctaHref} dataCta="hero" pickedCta="hero-picker" options={options} fieldClassName="bg-canvas hover:bg-card" />
        </div>

        {quickPicks.length ? (
          <div className="mt-4 max-w-[34rem]">
            <p className="text-meta text-muted-foreground">{H.picker.quick}</p>
            <ul className="mt-2 flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {quickPicks.map((q) => {
                const on = type === q.key
                return (
                  <li key={q.key} className="shrink-0 snap-start">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setBrief({ type: on ? "" : q.key })}
                      className={cn(
                        "inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors duration-[var(--dur-1)] md:h-9",
                        on ? "border-primary/30 bg-accent text-accent-foreground" : "border-border-strong bg-card text-foreground hover:bg-canvas",
                      )}
                    >
                      {q.ar}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}

        {/* One per line on phones, so the row never re-wraps when the font arrives. */}
        <ul className="mt-4 flex max-w-[34rem] flex-wrap gap-x-5 gap-y-2 max-sm:flex-col">
          {H.checks.map((c) => (
            <li key={c} className="inline-flex items-center gap-1.5 text-meta font-medium text-foreground">
              <Check className="size-4 text-success" strokeWidth={2.5} aria-hidden />
              {c}
            </li>
          ))}
        </ul>

        {trial ? <p className="mt-2 text-meta font-medium text-success-ink">{trial}</p> : null}

        {founder ? (
          <a
            href={founder.href ?? "/contact"}
            target={founder.href ? "_blank" : undefined}
            rel={founder.href ? "noopener noreferrer" : undefined}
            data-cta="hero-founder"
            className="group mt-6 flex max-w-[34rem] items-center gap-3 rounded-xl border-t pt-5 text-start"
          >
            {founder.photo ? (
              <img src={founder.photo} alt="" width={44} height={44} className="size-11 shrink-0 rounded-full object-cover ring-2 ring-card" />
            ) : null}
            <span className="min-w-0 text-meta">
              <span className="block font-semibold text-foreground">
                {founder.name} · <span className="font-normal text-muted-foreground">{H.founder.role}</span>
              </span>
              <span className="mt-0.5 flex items-start gap-1.5 text-muted-foreground">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>
                  {H.founder.note} <span className="font-semibold text-primary underline-offset-4 group-hover:underline">{H.founder.cta}</span>
                </span>
              </span>
            </span>
          </a>
        ) : null}
      </div>

      <LiveStatement options={options} quickPicks={quickPicks} />
    </div>
  )
}
