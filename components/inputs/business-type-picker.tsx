"use client"

import { useMemo } from "react"
import { PencilLine, Plus, Sparkles, X } from "lucide-react"
import { CATEGORIES, CATEGORY_GROUPS, getCategory, getCategoryGroup } from "@/server/taxonomy/categories"
import { categoryIcon } from "@/lib/ui/category-icons"
import { formatNumber } from "@/lib/client/format"
import { SearchSelect, type SearchGroup } from "./search-select"
import type { FieldSize } from "@/components/ui/field"

/**
 * Business-type picker: one searchable list of every type, grouped by field
 * (food, health, retail…), like choosing a page category on Facebook.
 * Types the customer is likely to want come first; anything not listed can
 * be typed in as-is.
 */

export const TYPE_COUNT = CATEGORIES.length
export const GROUP_COUNT = CATEGORY_GROUPS.length

function useTypeGroups(suggested: string[], exclude: string[] = []) {
  return useMemo<SearchGroup[]>(() => {
    const skip = new Set(exclude)
    const opt = (key: string) => {
      const c = getCategory(key)!
      const g = getCategoryGroup(c.group)
      return { value: c.key, label: c.ar, hint: c.en, icon: categoryIcon(c.key), keywords: [...c.synonyms, ...c.keywords, c.providerTerms.ar, g?.ar ?? "", g?.en ?? ""] }
    }
    const pinned = suggested.filter((k) => getCategory(k) && !skip.has(k))
    return [
      ...(pinned.length ? [{ key: "suggested", label: "مقترح ليك", options: pinned.map(opt) }] : []),
      ...CATEGORY_GROUPS.map((g) => ({ key: g.key, label: g.ar, options: CATEGORIES.filter((c) => c.group === g.key && !skip.has(c.key)).map((c) => opt(c.key)) })),
    ]
  }, [suggested, exclude])
}

const customLabel = (q: string) => (
  <span className="flex items-center gap-2">
    <PencilLine className="h-4 w-4" aria-hidden />
    <span>
      استخدم «<span className="font-semibold">{q}</span>» كنوع نشاط
    </span>
  </span>
)

/** Single choice: a listed type, or the customer's own words. */
export function BusinessTypePicker({
  id,
  categoryKey,
  customText,
  onChange,
  suggested = [],
  invalid,
  triggerClassName,
  size = "lg",
}: {
  id?: string
  categoryKey: string | null
  /** The customer's own words when no listed type fits. */
  customText: string
  onChange: (v: { categoryKey: string | null; customText: string }) => void
  suggested?: string[]
  invalid?: boolean
  triggerClassName?: string
  size?: FieldSize
}) {
  const groups = useTypeGroups(suggested)
  const cat = getCategory(categoryKey)
  const group = getCategoryGroup(cat?.group)
  const Icon = categoryIcon(cat?.key)
  return (
    <SearchSelect
      id={id}
      value={cat?.key ?? null}
      onChange={(v) => onChange({ categoryKey: v, customText: "" })}
      groups={groups}
      placeholder="دوّر على نوع النشاط…"
      searchPlaceholder="اكتب نوع النشاط بالعربي أو بالإنجليزي"
      emptyText="مفيش نوع بالاسم ده — اكتبه بكلامك."
      invalid={invalid}
      size={size}
        triggerClassName={triggerClassName}
      custom={{ label: customLabel, onSelect: (q) => onChange({ categoryKey: null, customText: q.slice(0, 120) }) }}
      renderValue={() =>
        cat ? (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-foreground">{cat.ar}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {group?.ar} · {cat.en}
              </span>
            </span>
          </>
        ) : customText.trim() ? (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <PencilLine className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-foreground">{customText}</span>
              <span className="block truncate text-xs text-muted-foreground">نوع مكتوب بكلامك</span>
            </span>
          </>
        ) : null
      }
    />
  )
}

/**
 * Several types for one campaign (plus, optionally, the customer's own
 * words): chips for what's chosen, and the same searchable list to add more.
 */
export function BusinessTypesPicker({
  id,
  categoryKeys,
  customText,
  onChange,
  suggested = [],
  max = 5,
  triggerClassName,
  size = "lg",
  invalid,
}: {
  id?: string
  invalid?: boolean
  categoryKeys: string[]
  customText: string
  onChange: (v: { categoryKeys: string[]; customText: string }) => void
  suggested?: string[]
  max?: number
  triggerClassName?: string
  size?: FieldSize
}) {
  const groups = useTypeGroups(suggested, categoryKeys)
  const own = customText.trim()
  const count = categoryKeys.length + (own ? 1 : 0)
  const full = count >= max
  const hint = full ? `وصلت للحد (${formatNumber(max)} أنواع)` : count ? "ضيف نوع نشاط تاني…" : "دوّر على نوع النشاط…"
  return (
    <div className="space-y-2.5">
      {count ? (
        <ul className="flex flex-wrap gap-2" aria-label="أنواع النشاط اللي اخترتها">
          {categoryKeys.map((k) => {
            const c = getCategory(k)
            const Icon = categoryIcon(k)
            return (
              <li key={k} className="inline-flex h-11 items-center gap-2 rounded-lg border border-primary/25 bg-accent ps-2 pe-0.5 text-sm font-semibold text-foreground">
                <span className="flex size-7 items-center justify-center rounded-md bg-card text-primary">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                {c?.ar ?? k}
                <button type="button" onClick={() => onChange({ categoryKeys: categoryKeys.filter((x) => x !== k), customText })} aria-label={`شيل ${c?.ar ?? k}`} className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground">
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            )
          })}
          {own ? (
            <li className="inline-flex h-11 items-center gap-2 rounded-lg border border-border-strong bg-card ps-2 pe-0.5 text-sm font-semibold text-foreground">
              <span className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <PencilLine className="h-3.5 w-3.5" aria-hidden />
              </span>
              {own}
              <span className="text-xs font-normal text-muted-foreground">بكلامك</span>
              <button type="button" onClick={() => onChange({ categoryKeys, customText: "" })} aria-label={`شيل ${own}`} className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
      <SearchSelect
        id={id}
        value={null}
        onChange={(v) => v && !categoryKeys.includes(v) && !full && onChange({ categoryKeys: [...categoryKeys, v], customText })}
        groups={groups}
        disabled={full}
        invalid={invalid}
        placeholder={hint}
        searchPlaceholder="اكتب نوع النشاط بالعربي أو بالإنجليزي"
        emptyText="مفيش نوع بالاسم ده — اكتبه بكلامك."
        size={size}
        triggerClassName={triggerClassName}
        custom={own ? undefined : { label: customLabel, onSelect: (q) => onChange({ categoryKeys, customText: q.slice(0, 120) }) }}
        renderValue={() => (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
              {count ? <Plus className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{hint}</span>
          </>
        )}
      />
    </div>
  )
}

/** Several types (business profile targets): chips + the same searchable list to add more. */
export function BusinessTypeMultiPicker({
  id,
  value,
  onChange,
  max = 10,
  suggested = [],
}: {
  id?: string
  value: string[]
  onChange: (v: string[]) => void
  max?: number
  suggested?: string[]
}) {
  const groups = useTypeGroups(suggested, value)
  const full = value.length >= max
  return (
    <div className="space-y-2.5">
      {value.length ? (
        <ul className="flex flex-wrap gap-2" aria-label="الأنواع اللي اخترتها">
          {value.map((k) => {
            const c = getCategory(k)
            const Icon = categoryIcon(k)
            return (
              <li key={k} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card ps-3 pe-1 text-sm font-semibold text-foreground">
                <Icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                {c?.ar ?? k}
                <button type="button" onClick={() => onChange(value.filter((x) => x !== k))} aria-label={`شيل ${c?.ar ?? k}`} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      <SearchSelect
        id={id}
        value={null}
        onChange={(v) => v && !value.includes(v) && onChange([...value, v].slice(0, max))}
        groups={groups}
        disabled={full}
        placeholder={full ? `وصلت للحد (${formatNumber(max)})` : value.length ? "ضيف نوع تاني…" : "دوّر واختار أنواع الشركات اللي بتستهدفها"}
        searchPlaceholder="اكتب نوع النشاط بالعربي أو بالإنجليزي"
        emptyText="مفيش نوع بالاسم ده."
        renderValue={() => (
          <>
            {value.length ? <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> : <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{full ? `وصلت للحد (${formatNumber(max)})` : value.length ? "ضيف نوع تاني…" : "دوّر واختار أنواع الشركات اللي بتستهدفها"}</span>
          </>
        )}
      />
    </div>
  )
}
