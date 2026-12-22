"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Bookmark, Pencil } from "lucide-react"
import { Guilloche } from "@/components/brand/guilloche"
import { AUTH } from "@/content/copy"
import { PLANS, planCompanies } from "@/content/plans"
import { isDraftComplete, loadDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { draftLabels as baseLabels } from "@/lib/public/illustration"
import { getCategory } from "@/server/taxonomy/categories"
import { maskRef } from "@/lib/mask"
import { cn } from "@/lib/utils"

/** Every chosen type (not only the first), joined the Arabic way. */
function draftLabels(d: CampaignDraft) {
  const base = baseLabels(d)
  const names = (d.categoryKeys ?? []).map((k) => getCategory(k)?.ar).filter((x): x is string => !!x)
  return { ...base, target: names.length > 1 ? names.join("، ") : base.target }
}

const num = (n: number) => new Intl.NumberFormat("en-US").format(n)
const P = AUTH.panel

/** The plan saved on /start, shown on sign-up / sign-in so the visitor knows nothing is lost. */
export function useCampaignDraft() {
  const [draft, setDraft] = useState<CampaignDraft | null>(null)
  useEffect(() => {
    const d = loadDraft()
    setDraft(d && isDraftComplete(d) ? d : null)
  }, [])
  return draft
}

/** `?package=` inside the callback (/start/continue?plan=…&package=growth) → that package, if real. */
function packageFrom(callbackUrl: string | null | undefined) {
  if (!callbackUrl) return null
  const q = callbackUrl.split("?")[1]
  const key = q ? new URLSearchParams(q).get("package") : null
  return PLANS.find((p) => p.key === key) ?? null
}

/** Phones (below lg): one compact line above the form. Desktop shows the statement panel instead. */
export function DraftSummary({ draft, mode }: { draft: CampaignDraft; mode: "signup" | "signin" }) {
  const { target, area } = draftLabels(draft)
  return (
    <section aria-label={AUTH.draftEyebrow} className="mb-6 rounded-lg bg-accent px-4 py-3 lg:hidden">
      <p className="flex items-center gap-1.5 text-meta font-semibold text-accent-foreground">
        <Bookmark className="size-4" aria-hidden /> {AUTH.draftEyebrow}
      </p>
      <p className="mt-1 text-sm font-semibold text-foreground">{mode === "signup" ? AUTH.draftLine(target, area) : AUTH.draftSigninLine(target, area)}</p>
      <Link href="/start" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-meta font-semibold text-primary underline-offset-4 hover:underline">
        <Pencil className="size-3.5" aria-hidden /> {AUTH.draftEdit}
      </Link>
    </section>
  )
}

/** One statement line: label ······ value (dotted leader). */
function Line({ label, value, strong = false }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <li className="flex items-baseline px-5 py-3 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span aria-hidden className="leader" />
      <span className={cn("min-w-0 max-w-[60%] truncate text-end", strong ? "font-semibold text-foreground" : "text-foreground")}>{value}</span>
    </li>
  )
}

/**
 * Desktop side panel: "your saved plan" as a statement (Direction B motif 2):
 * guilloche header, masked reference, label ····· value lines, and the package
 * the visitor picked on the plan reveal (from the callback). No draft → the
 * plain key facts of the offer and a way back to /start.
 */
export function SavedPlanPanel({ callbackUrl = null }: { callbackUrl?: string | null }) {
  const draft = useCampaignDraft()
  const pkg = useMemo(() => packageFrom(callbackUrl), [callbackUrl])

  if (!draft) {
    return (
      <Panel title={P.emptyTitle} meta={P.emptyMeta}>
        <ul className="divide-y">
          {P.empty.map((l) => (
            <Line key={l.label} label={l.label} value={l.value} strong />
          ))}
        </ul>
        <footer className="border-t border-dashed border-border-strong bg-canvas px-5 py-3">
          <Link href="/start" className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary">
            {P.emptyCta}
            <ArrowLeft className="size-4 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </footer>
      </Panel>
    )
  }

  const { target, area } = draftLabels(draft)
  return (
    <Panel title={P.title} meta={P.meta} reference={draft.planId ? maskRef(draft.planId) : undefined}>
      <ul className="divide-y">
        <Line label={P.types} value={target} strong />
        <Line label={P.area} value={area} strong />
        {draft.offer.trim() ? <Line label={P.offer} value={draft.offer.trim()} /> : null}
        {pkg ? <Line label={P.package} value={<bdi className="num">{`${num(planCompanies(pkg))} عميل · ${num(pkg.priceEgp)} جنيه`}</bdi>} strong /> : <Line label={P.after} value={P.afterValue} />}
      </ul>
      <footer className="flex items-center justify-between gap-3 border-t border-dashed border-border-strong bg-canvas px-5 py-3">
        <p className="text-meta text-muted-foreground">{P.note}</p>
        <Link href={draft.planId ? `/start?plan=${draft.planId}` : "/start"} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-meta font-semibold text-primary underline-offset-4 hover:underline">
          <Pencil className="size-3.5" aria-hidden /> {AUTH.draftEdit}
        </Link>
      </footer>
    </Panel>
  )
}

function Panel({ title, meta, reference, children }: { title: string; meta: string; reference?: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-card">
      <header className="relative isolate overflow-hidden border-b bg-canvas px-5 py-4">
        <Guilloche variant="wave" className="absolute inset-0 -z-10 size-full text-primary/[0.09]" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-foreground">{title}</h2>
            <p className="mt-0.5 text-meta text-muted-foreground">{meta}</p>
          </div>
          {reference ? (
            <bdi dir="ltr" className="num shrink-0 pt-0.5 text-xs font-medium text-subtle-foreground">
              {reference}
            </bdi>
          ) : null}
        </div>
      </header>
      {children}
    </section>
  )
}
