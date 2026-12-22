"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Activity, ArrowDownWideNarrow, Globe, Mail, Phone, Search, SlidersHorizontal, X } from "lucide-react"
import { ACTIVITY_LABEL } from "@/content/copy/quality"
import { getCategoryGroup } from "@/server/taxonomy/categories"
import { getCity, getGovernorate } from "@/server/taxonomy/geo"
import { SearchSelect } from "@/components/inputs/search-select"
import { ChoiceSelect, type ChoiceOption } from "@/components/inputs/choice-select"
import { StarRatingInput } from "@/components/inputs/rating-inputs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { STATUS_LABELS, cityOptions, typeName, useGovOptions, useTypeOptions, type DcFilters } from "./shared"

// Radix Select forbids an empty item value: "any" = not filtered.
const ANY = "any"
const TRI: ChoiceOption<"any" | "true" | "false">[] = [
  { v: ANY, label: "مش فارق" },
  { v: "true", label: "لازم يكون موجود" },
  { v: "false", label: "مش موجود بس" },
]

const SORTS: ChoiceOption<"newest" | "rating" | "reviews" | "name">[] = [
  { v: "newest", label: "الأحدث إضافة" },
  { v: "rating", label: "الأعلى تقييمًا" },
  { v: "reviews", label: "الأكتر تقييمات" },
  { v: "name", label: "بالاسم" },
]

const ACTIVITY: ChoiceOption<string>[] = [
  { v: ANY, label: "أي حالة" },
  ...Object.entries(ACTIVITY_LABEL).map(([v, a]) => ({ v, label: a.label })),
]

const trigger = "min-w-[11rem]"
const inPop = "h-10! sm:w-full"

/**
 * Data center filters (admin explorer and customer page). The customer
 * version passes `allowedTypes` / `allowedGovs` from their grant, so the
 * pickers only offer what they can see; `admin` adds source and status.
 */
export function DcFilterBar({
  value,
  onChange,
  admin = false,
  basic = false,
  allowedTypes,
  allowedGovs,
  sources = [],
  sourceLabels = {},
}: {
  value: DcFilters
  onChange: (next: DcFilters) => void
  admin?: boolean
  /** Plan library BASIC tier: name, type and governorate only (the server enforces the same). */
  basic?: boolean
  allowedTypes?: string[]
  allowedGovs?: string[]
  sources?: string[]
  /** Admin only: vendor names for the source filter. */
  sourceLabels?: Record<string, string>
}) {
  const [q, setQ] = useState(value.q ?? "")
  const typeGroups = useTypeOptions(allowedTypes)
  const govGroups = useGovOptions(allowedGovs)
  const set = (patch: DcFilters) => onChange({ ...value, ...patch })

  // Debounced free-text search.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((value.q ?? "") !== q.trim()) onChange({ ...value, q: q.trim() || undefined })
    }, 400)
    return () => clearTimeout(t)
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps

  const typeValue = value.categoryKey ?? (value.group ? `group:${value.group}` : null)
  const more = [value.hasPhone, value.hasWebsite, value.hasEmail, value.minRating, value.activity, value.source, value.status].filter(Boolean).length

  const chips: { key: string; label: string; clear: DcFilters }[] = []
  if (value.q) chips.push({ key: "q", label: `«${value.q}»`, clear: { q: undefined } })
  if (value.group) chips.push({ key: "group", label: `كل «${getCategoryGroup(value.group)?.ar ?? value.group}»`, clear: { group: undefined } })
  if (value.categoryKey) chips.push({ key: "type", label: typeName(value.categoryKey), clear: { categoryKey: undefined } })
  if (value.governorateKey) chips.push({ key: "gov", label: getGovernorate(value.governorateKey)?.ar ?? value.governorateKey, clear: { governorateKey: undefined, cityKey: undefined } })
  if (value.cityKey) chips.push({ key: "city", label: getCity(value.governorateKey, value.cityKey)?.ar ?? value.cityKey, clear: { cityKey: undefined } })
  if (value.hasPhone) chips.push({ key: "phone", label: value.hasPhone === "true" ? "فيه تليفون" : "من غير تليفون", clear: { hasPhone: undefined } })
  if (value.hasWebsite) chips.push({ key: "web", label: value.hasWebsite === "true" ? "فيه موقع" : "من غير موقع", clear: { hasWebsite: undefined } })
  if (value.hasEmail) chips.push({ key: "mail", label: value.hasEmail === "true" ? "فيه إيميل" : "من غير إيميل", clear: { hasEmail: undefined } })
  if (value.minRating) chips.push({ key: "rating", label: `${value.minRating}★ أو أكتر`, clear: { minRating: undefined } })
  if (value.activity) chips.push({ key: "act", label: ACTIVITY_LABEL[value.activity]?.label ?? value.activity, clear: { activity: undefined } })
  if (value.source) chips.push({ key: "src", label: sourceLabels[value.source] ?? value.source, clear: { source: undefined } })
  if (value.status) chips.push({ key: "st", label: STATUS_LABELS[value.status]?.label ?? value.status, clear: { status: undefined } })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر بالاسم…" aria-label="دوّر بالاسم" className="ps-9" />
        </div>
        <SearchSelect
          value={typeValue}
          onChange={(v) => set(v?.startsWith("group:") ? { group: v.slice(6), categoryKey: undefined } : { categoryKey: v ?? undefined, group: undefined })}
          groups={typeGroups}
          anyLabel="كل الأنواع"
          placeholder="كل الأنواع"
          searchPlaceholder="دوّر في أنواع النشاط…"
          emptyText="مفيش نوع بالاسم ده."
          ariaLabel="نوع النشاط"
          size="md"
          triggerClassName={trigger}
        />
        <SearchSelect
          value={value.governorateKey ?? null}
          onChange={(v) => set({ governorateKey: v ?? undefined, cityKey: undefined })}
          groups={govGroups}
          anyLabel="كل المحافظات"
          placeholder="كل المحافظات"
          searchPlaceholder="دوّر في المحافظات…"
          emptyText="مفيش محافظة بالاسم ده."
          ariaLabel="المحافظة"
          size="md"
          triggerClassName={trigger}
        />
        {value.governorateKey && !basic ? (
          <SearchSelect
            value={value.cityKey ?? null}
            onChange={(v) => set({ cityKey: v ?? undefined })}
            groups={cityOptions(value.governorateKey)}
            anyLabel="كل المدن"
            placeholder="كل المدن"
            searchPlaceholder="دوّر في المدن…"
            emptyText="مفيش مدينة بالاسم ده."
            ariaLabel="المدينة"
            size="md"
          triggerClassName={trigger}
          />
        ) : null}
        {basic ? null : (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">
              <SlidersHorizontal aria-hidden />
              فلاتر أكتر
              {more ? <span className="num inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{more}</span> : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] space-y-4 rounded-xl p-4">
            <TriField id="dc-phone" icon={<Phone />} label="تليفون" value={value.hasPhone} onChange={(v) => set({ hasPhone: v === ANY ? undefined : v })} />
            <TriField id="dc-web" icon={<Globe />} label="موقع إلكتروني" value={value.hasWebsite} onChange={(v) => set({ hasWebsite: v === ANY ? undefined : v })} />
            <TriField id="dc-mail" icon={<Mail />} label="إيميل" value={value.hasEmail} onChange={(v) => set({ hasEmail: v === ANY ? undefined : v })} />
            <div className="space-y-1.5">
              <StarRatingInput
                value={value.minRating ? Number(value.minRating) : null}
                onChange={(n) => set({ minRating: n ? String(n) : undefined })}
                label="أقل تقييم"
                anyLabel="أي تقييم"
                valueText={(n) => `${n} نجوم أو أكتر`}
                clearLabel="امسح"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-sm">
                <Activity className="h-4 w-4 text-muted-foreground" aria-hidden />
                الأدلة على إن النشاط شغال
              </Label>
              <ChoiceSelect value={value.activity ?? ANY} onChange={(v) => set({ activity: v === ANY ? undefined : v })} options={ACTIVITY} label="الأدلة على إن النشاط شغال" className={inPop} />
            </div>
            {admin ? (
              <>
                <div className="space-y-1.5">
                  <Label className="text-sm">المصدر</Label>
                  <ChoiceSelect
                    value={value.source ?? ANY}
                    onChange={(v) => set({ source: v === ANY ? undefined : v })}
                    className={inPop}
                    options={[{ v: ANY, label: "كل المصادر" }, ...sources.map((s) => ({ v: s, label: sourceLabels[s] ?? s }))]}
                    label="المصدر"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">الحالة</Label>
                  <ChoiceSelect
                    value={value.status ?? ANY}
                    onChange={(v) => set({ status: v === ANY ? undefined : v })}
                    className={inPop}
                    options={[{ v: ANY, label: "كل الحالات" }, ...Object.entries(STATUS_LABELS).map(([v, s]) => ({ v, label: s.label }))]}
                    label="الحالة"
                  />
                </div>
              </>
            ) : null}
          </PopoverContent>
        </Popover>
        )}
        <div className="ms-auto flex items-center gap-2">
          <ArrowDownWideNarrow className="size-4 text-muted-foreground" aria-hidden />
          <ChoiceSelect
            value={(value.sort as "newest") ?? "newest"}
            onChange={(v) => set({ sort: v === "newest" ? undefined : v })}
            options={basic ? SORTS.filter((o) => o.v === "newest" || o.v === "name") : SORTS}
            label="الترتيب"
            className="w-[11rem]"
          />
        </div>
      </div>
      {chips.length ? (
        <ul className="flex flex-wrap items-center gap-1.5" aria-label="الفلاتر المختارة">
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => {
                  if (c.key === "q") setQ("")
                  set(c.clear)
                }}
                className="inline-flex h-11 items-center gap-1 rounded-full border border-primary/30 bg-accent px-3 text-sm font-medium text-accent-foreground hover:bg-secondary md:h-9"
                aria-label={`شيل فلتر ${c.label}`}
              >
                {c.label}
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => {
                setQ("")
                onChange({})
              }}
              className="inline-flex h-11 items-center px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline md:h-9"
            >
              امسح الكل
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  )
}

function TriField({ id, icon, label, value, onChange }: { id: string; icon: ReactNode; label: string; value: string | undefined; onChange: (v: "any" | "true" | "false") => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-sm [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-muted-foreground">
        {icon}
        {label}
      </Label>
      <ChoiceSelect id={id} value={(value ?? ANY) as "any" | "true" | "false"} onChange={onChange} options={TRI} className={inPop} />
    </div>
  )
}
