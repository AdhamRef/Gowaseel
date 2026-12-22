"use client"

import { useEffect, type ReactNode } from "react"
import { MessageCircle, ShieldCheck } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/components/public/cn"
import { BriefBar, registerOptions, setBrief, useBrief, type PickerOptions } from "./brief"
import { HeroFigure } from "./hero-figure"

const H = HOME.hero

/**
 * Hero layout: copy + brief bar, the showpiece that mirrors the pick (labelled
 * «مثال توضيحي»), and the founder chip. On phones the showpiece comes right after
 * the button so the product is in the first view. `intro` (H1, sub) is rendered
 * on the server and passed in, so the LCP text never waits for JS.
 */
export function HeroInteractive({
  intro,
  options,
  quickPicks = [],
  ctaLabel,
  ctaHref,
  trial,
  founder = null,
  canExport = false,
}: {
  intro: ReactNode
  options: PickerOptions
  quickPicks?: { key: string; ar: string }[]
  ctaLabel: string
  ctaHref: string
  trial?: string | null
  founder?: { name: string; photo?: string; href?: string | null } | null
  canExport?: boolean
}) {
  useEffect(() => registerOptions(options), [options])
  const { type } = useBrief()
  return (
    <div className="container-page grid grid-cols-1 items-center gap-x-14 gap-y-6 pb-12 pt-6 sm:pb-16 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-y-0 lg:pb-20 lg:pt-12">
      {/* Copy + brief bar (first in DOM → the start/right side in RTL) */}
      <div className="relative z-10 min-w-0 lg:row-start-2">
        {intro}

        <div className="mt-5 max-w-[34rem] rounded-2xl border bg-card p-2.5 shadow-card sm:p-3 lg:mt-8">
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

        <p className="mt-3 flex max-w-[34rem] items-start gap-2 text-meta text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-[1.125rem] shrink-0 text-success" strokeWidth={2} aria-hidden />
          <span>
            <span className="font-semibold text-foreground">{H.calm.lead}</span> {H.calm.rest}
          </span>
        </p>

        {trial ? <p className="mt-2 text-meta font-medium text-success-ink">{trial}</p> : null}

      </div>

      <div className="min-w-0 lg:col-start-2 lg:row-span-4 lg:row-start-1">
        <HeroFigure options={options} canExport={canExport} />
      </div>

      {founder ? (
          <a
            href={founder.href ?? "/contact"}
            target={founder.href ? "_blank" : undefined}
            rel={founder.href ? "noopener noreferrer" : undefined}
            data-cta="hero-founder"
            className="group flex max-w-[34rem] items-center gap-3 rounded-xl border-t pt-5 text-start lg:col-start-1 lg:row-start-3 lg:mt-7"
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
  )
}
