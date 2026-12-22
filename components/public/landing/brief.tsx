"use client"

import Link from "next/link"
import { useId, useMemo, useSyncExternalStore } from "react"
import { ArrowLeft, MapPin, Target } from "lucide-react"
import { HOME } from "@/content/copy"
import { SearchSelect, type SearchGroup } from "@/components/inputs/search-select"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/components/public/cn"

const P = HOME.hero.picker

/** Options for the brief bar, built on the server from the taxonomy (hero.tsx). */
export interface PickerOptions {
  groups: { key?: string; label: string; options: { key: string; ar: string; one: string; kw: string[] }[] }[]
  govs: { key: string; ar: string; places: string[]; kw: string[] }[]
}

/**
 * One brief per page (type + governorate), shared by the hero, the final band
 * and the phone sticky bar, so a pick made in the hero pre-fills the others.
 * A tiny module store (no context provider needed across server sections).
 */
type Brief = { type: string; gov: string }
const EMPTY: Brief = { type: "", gov: "" }
let brief: Brief = EMPTY
let options: PickerOptions | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function setBrief(next: Partial<Brief>) {
  brief = { ...brief, ...next }
  emit()
}
/** The hero registers the taxonomy once; the final band reuses it (keeps the page HTML small). */
export function registerOptions(o: PickerOptions) {
  if (options === o) return
  options = o
  emit()
}

export function useBrief(): Brief {
  return useSyncExternalStore(subscribe, () => brief, () => EMPTY)
}
export function useBriefOptions(fallback?: PickerOptions | null): PickerOptions | null {
  return useSyncExternalStore(subscribe, () => options ?? fallback ?? null, () => fallback ?? null)
}

/** /start keeps its own query (industry pages) and gains the picked type/area. Unknown keys are dropped there. */
export function withPick(base: string, category: string, gov: string): string {
  if (!category && !gov) return base
  const [path, query = ""] = base.split("?")
  const q = new URLSearchParams(query)
  if (category) q.set("category", category)
  if (gov) q.set("gov", gov)
  return `${path}?${q.toString()}`
}

/**
 * The brief bar: optional type + governorate (searchable, 56px fields) and the
 * ONE primary action carrying the picks into /start (?category=&gov=, validated
 * there). Nothing is submitted. `dataCta` keeps the analytics placement names
 * (hero / hero-picker / final).
 */
export function BriefBar({
  ctaLabel,
  ctaHref,
  dataCta,
  pickedCta,
  options: own,
  className,
  fieldClassName,
}: {
  ctaLabel: string
  ctaHref: string
  /** `data-cta` when nothing is picked. */
  dataCta: string
  /** `data-cta` once a type or area is picked (defaults to `dataCta`). */
  pickedCta?: string
  options?: PickerOptions | null
  className?: string
  fieldClassName?: string
}) {
  const uid = useId()
  const { type, gov } = useBrief()
  const opts = useBriefOptions(own)
  const typeGroups = useMemo<SearchGroup[]>(
    () => (opts?.groups ?? []).map((grp, i) => ({ key: `g${i}`, label: grp.label, options: grp.options.map((o) => ({ value: o.key, label: o.ar, keywords: [grp.label, ...o.kw] })) })),
    [opts],
  )
  const govGroups = useMemo<SearchGroup[]>(() => [{ key: "govs", options: (opts?.govs ?? []).map((o) => ({ value: o.key, label: o.ar, keywords: o.kw })) }], [opts])
  const picked = !!(type || gov)
  return (
    <div className={className}>
      <div className="grid grid-cols-2 gap-2">
        <SearchSelect
          id={`${uid}-type`}
          ariaLabel={P.type}
          value={type || null}
          onChange={(v) => setBrief({ type: v ?? "" })}
          groups={typeGroups}
          icon={Target}
          size="xl"
          placeholder={P.type}
          searchPlaceholder={P.searchType}
          emptyText={P.emptyType}
          triggerClassName={fieldClassName}
          contentClassName="min-w-[min(22rem,calc(100vw-2rem))]"
        />
        <SearchSelect
          id={`${uid}-gov`}
          ariaLabel={P.gov}
          value={gov || null}
          onChange={(v) => setBrief({ gov: v ?? "" })}
          groups={govGroups}
          icon={MapPin}
          size="xl"
          placeholder={P.gov}
          searchPlaceholder={P.searchGov}
          emptyText={P.emptyGov}
          triggerClassName={fieldClassName}
        />
      </div>
      <Link
        href={withPick(ctaHref, type, gov)}
        data-cta={picked ? (pickedCta ?? dataCta) : dataCta}
        className={cn(buttonVariants({ size: "xl", block: true }), "group mt-2")}
      >
        {ctaLabel}
        <ArrowLeft className="size-5 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
      </Link>
    </div>
  )
}
