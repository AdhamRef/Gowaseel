"use client"

import { useMemo } from "react"
import { AtSign, Globe, Mail, Phone, Star } from "lucide-react"
import { CATEGORIES, CATEGORY_GROUPS, getCategory, getCategoryGroup } from "@/server/taxonomy/categories"
import { GOVERNORATES, getCity, getGovernorate } from "@/server/taxonomy/geo"
import { categoryIcon, GROUP_ICON } from "@/lib/ui/category-icons"
import { formatNumber } from "@/lib/client/format"
import type { SearchGroup } from "@/components/inputs/search-select"
import { cn } from "@/lib/utils"

/** Filter state = the query string the data center APIs accept (empty = not set). */
export type DcFilters = Partial<Record<
  "q" | "group" | "categoryKey" | "governorateKey" | "cityKey" | "activity" | "hasPhone" | "hasWebsite" | "hasEmail" | "minRating" | "source" | "status" | "sort",
  string
>>

export function filtersToQuery(f: DcFilters, extra: Record<string, string | number> = {}) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v)
  for (const [k, v] of Object.entries(extra)) qs.set(k, String(v))
  return qs.toString()
}

export const SOURCE_LABELS: Record<string, string> = {
  outscraper: "خرائط جوجل (Outscraper)",
  owner_import: "استيراد مرخّص",
  yellowpages_eg: "الصفحات الصفراء (متوقف)",
  google_places: "Google Places (متوقف)",
  apify: "Apify (متوقف)",
  serpapi_maps: "SerpApi (متوقف)",
  geoapify: "Geoapify (متوقف)",
  osm_overpass: "OpenStreetMap (متوقف)",
  local_cache: "قاعدة البيانات",
}

export const STATUS_LABELS: Record<string, { label: string; tone: "success" | "neutral" | "danger" }> = {
  ACTIVE: { label: "متاحة", tone: "success" },
  CLOSED: { label: "مقفولة", tone: "neutral" },
  SUPPRESSED: { label: "محذوفة بطلب (إزالة)", tone: "danger" },
}

export function typeName(key: string | null | undefined, raw?: string[]) {
  return getCategory(key)?.ar ?? raw?.[0] ?? "غير مصنّف"
}

export function areaName(gov: string | null | undefined, city?: string | null, district?: string | null) {
  const g = getGovernorate(gov)
  const c = getCity(gov, city)
  const d = district ? c?.districts?.find((x) => x.key === district) : undefined
  return [d?.ar, c?.ar, g?.ar].filter(Boolean).join("، ") || "منطقة مش معروفة"
}

/** Type picker options: whole groups first («كل أكل ومشروبات»), then every type. Restricted to `allowed` when given. */
export function useTypeOptions(allowed?: string[]) {
  return useMemo<SearchGroup[]>(() => {
    const ok = allowed?.length ? new Set(allowed.flatMap((k) => [k, ...CATEGORIES.filter((c) => c.parent === k).map((c) => c.key)])) : null
    const cats = CATEGORIES.filter((c) => !ok || ok.has(c.key))
    const groups = CATEGORY_GROUPS.filter((g) => cats.some((c) => c.group === g.key))
    return [
      ...(ok ? [] : [{ key: "groups", label: "مجموعات كاملة", options: groups.map((g) => ({ value: `group:${g.key}`, label: `كل «${g.ar}»`, hint: g.en, icon: GROUP_ICON[g.key], keywords: [g.ar, g.en] })) }]),
      ...groups.map((g) => ({
        key: g.key,
        label: g.ar,
        options: cats.filter((c) => c.group === g.key).map((c) => ({ value: c.key, label: c.ar, hint: c.en, icon: categoryIcon(c.key), keywords: [...c.synonyms, c.providerTerms.ar, g.ar] })),
      })),
    ]
  }, [allowed])
}

export function useGovOptions(allowed?: string[]) {
  return useMemo<SearchGroup[]>(
    () => [{ key: "all", options: GOVERNORATES.filter((g) => !allowed?.length || allowed.includes(g.key)).map((g) => ({ value: g.key, label: g.ar, hint: g.en, keywords: g.aliases })) }],
    [allowed],
  )
}

export function cityOptions(gov: string | undefined): SearchGroup[] {
  return [{ key: "all", options: (getGovernorate(gov)?.cities ?? []).map((c) => ({ value: c.key, label: c.ar, hint: c.en, keywords: c.aliases })) }]
}

export function groupName(key: string) {
  if (key === "unknown") return "غير مصنّف"
  if (key === "other") return "أنواع تانية"
  return getCategoryGroup(key)?.ar ?? key
}

/** Which contact channels a record has — icons only, no values. */
export function ChannelIcons({ has, className }: { has: { phone: boolean; website: boolean; email: boolean; social: boolean }; className?: string }) {
  const items = [
    { on: has.phone, icon: Phone, label: "تليفون" },
    { on: has.website, icon: Globe, label: "موقع" },
    { on: has.email, icon: Mail, label: "إيميل" },
    { on: has.social, icon: AtSign, label: "سوشيال" },
  ]
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label={`متاح: ${items.filter((i) => i.on).map((i) => i.label).join("، ") || "مفيش وسيلة تواصل"}`}>
      {items.map(({ on, icon: Icon, label }) => (
        <span
          key={label}
          title={on ? `فيه ${label}` : `مفيش ${label}`}
          className={cn("inline-flex h-6 w-6 items-center justify-center rounded-md", on ? "bg-emerald-50 text-emerald-700" : "bg-muted/60 text-[#B4BFCE]")}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
      ))}
    </span>
  )
}

export function RatingCell({ rating, count }: { rating: number | null | undefined; count: number | null | undefined }) {
  if (rating == null) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
      <span className="font-medium">{rating.toFixed(1)}</span>
      {count != null ? <span className="text-xs text-muted-foreground">({formatNumber(count)})</span> : null}
    </span>
  )
}

export function TypeCell({ categoryKey, raw }: { categoryKey: string | null; raw?: string[] }) {
  const Icon = categoryIcon(categoryKey)
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{typeName(categoryKey, raw)}</span>
    </span>
  )
}
