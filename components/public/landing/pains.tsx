import { ArrowLeft, Check, Copy, HelpCircle, Phone, UserRound, X } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/components/public/cn"
import { ExampleNote, MkHeading, MkSection } from "./ui"

const S = HOME.shift

/** The old way in one look: loose sheets of copied numbers, repeated and with no source. */
function MessySheets() {
  const rows = [
    { n: "010 •••• ••41", I: Copy, t: S.sheet.dup },
    { n: "012 •••• ••08", I: HelpCircle, t: S.sheet.source },
    { n: "010 •••• ••41", I: Copy, t: S.sheet.dup },
  ]
  return (
    <div aria-hidden className="relative mx-auto h-44 max-w-[19rem] sm:h-48">
      <span className="absolute inset-0 rotate-[7deg] rounded-lg border border-border-strong bg-canvas" />
      <span className="absolute inset-0 -rotate-[5deg] rounded-lg border border-border-strong bg-card" />
      <div className="absolute inset-0 rotate-1 divide-y overflow-hidden rounded-lg border border-border-strong bg-card shadow-sm">
        <span className="block bg-muted px-4 py-2 text-xs font-semibold text-subtle-foreground">{S.sheet.title}</span>
        {rows.map((r, i) => (
          <span key={i} className="flex h-11 items-center justify-between gap-2 px-4 sm:h-12">
            <bdi dir="ltr" className="num text-sm text-subtle-foreground">
              {r.n}
            </bdi>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning-ink">
              <r.I className="size-3.5" /> {r.t}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** The same work with Gomexo: one tidy list, each client with a way to reach them. */
function TidyList() {
  return (
    <div aria-hidden className="relative mx-auto h-44 max-w-[19rem] sm:h-48">
      <span className="absolute inset-x-6 -top-2.5 h-16 rounded-xl bg-white/25" />
      <div className="absolute inset-0 divide-y overflow-hidden rounded-xl bg-card text-card-foreground shadow-xl">
        <span className="flex items-center justify-between px-4 py-2 text-xs font-bold">
          {HOME.hero.figure.neutral.title}
          <Check className="size-4 text-success" strokeWidth={3} />
        </span>
        {[41, 8, 73].map((n, i) => (
          <span key={n} className="flex h-11 items-center gap-2.5 px-4 sm:h-12">
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
              <UserRound className="size-4" strokeWidth={1.75} />
            </span>
            <span className="flex-1 text-sm font-semibold">
              {HOME.hero.figure.neutral.one} {i + 1}
            </span>
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Phone className="size-4" />
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Before / after, understood without reading: loose repeated sheets on quiet gray
 * beside one tidy list on the hero's blue stage. Three short lines under each.
 */
export function Shift() {
  const panels = [
    { key: "old", label: S.oldLabel, visual: <MessySheets />, lines: S.rows.map((r) => r.old), now: false },
    { key: "now", label: S.nowLabel, visual: <TidyList />, lines: S.rows.map((r) => r.now), now: true },
  ]
  return (
    <MkSection id="shift" labelledBy="shift-title" tone="canvas">
      <MkHeading id="shift-title" eyebrow={S.eyebrow} title={S.headline} />
      <div className="relative mx-auto mt-10 grid max-w-[64rem] gap-4 md:mt-14 md:grid-cols-[minmax(0,0.88fr)_minmax(0,1fr)] md:items-stretch md:gap-6">
        {panels.map((p, i) => (
          <div
            key={p.key}
            data-reveal
            style={{ ["--reveal-i" as string]: i }}
            className={cn("relative overflow-hidden rounded-3xl p-6 sm:p-8", p.now ? "hero-stage text-white shadow-xl" : "border bg-muted md:my-5")}
          >
            <h3 className={cn("mb-7 text-center font-display text-h3 font-bold", p.now ? "text-white" : "text-muted-foreground")}>{p.label}</h3>
            {p.visual}
            <ul className="mt-8 space-y-3.5">
              {p.lines.map((l) => (
                <li key={l} className={cn("flex items-start gap-3 text-body", p.now ? "font-semibold text-white" : "text-muted-foreground")}>
                  <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", p.now ? "bg-white text-primary" : "bg-border text-subtle-foreground")}>
                    {p.now ? <Check className="size-4" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={2.5} />}
                  </span>
                  {l}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <span aria-hidden className="absolute start-[46.8%] top-1/2 z-10 hidden size-14 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full border-4 border-canvas bg-card text-primary shadow-card md:grid">
          <ArrowLeft className="size-6" />
        </span>
      </div>
      <ExampleNote className="mt-5 text-center" />
    </MkSection>
  )
}
