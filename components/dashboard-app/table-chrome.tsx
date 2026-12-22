"use client"

import type { ReactNode } from "react"
import { ChevronLeft, ChevronRight, ListFilter, Search, X } from "lucide-react"
import { focusRing } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"

export type Tri = "any" | "true" | "false"

/** Compact "search rows" input for workspace toolbars. */
export function RowSearch({ value, onChange, placeholder = "دوّر باسم العميل" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Label htmlFor="row-search" className="sr-only">
        {placeholder}
      </Label>
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
      <Input id="row-search" type="search" value={value} maxLength={80} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-11 ps-9 text-sm md:h-10" />
    </div>
  )
}

export interface TriFilter {
  key: string
  label: string
  value: Tri
  onChange: (v: Tri) => void
}

const TRI_LABEL: Record<Tri, string> = { any: "الكل", true: "موجود", false: "مش موجود" }

/** "فلتر" dropdown with one radio group per field (present / missing / any). */
export function FilterMenu({ filters }: { filters: TriFilter[] }) {
  const active = filters.filter((f) => f.value !== "any").length
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={active ? "secondary" : "outline"} size="sm" className={cn(active && "text-foreground")}>
          <ListFilter aria-hidden /> فلتر
          {active ? <span className="num rounded-full bg-primary px-1.5 text-xs font-semibold leading-5 text-primary-foreground">{formatNumber(active)}</span> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {filters.map((f, i) => (
          <div key={f.key}>
            {i > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">{f.label}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={f.value} onValueChange={(v) => f.onChange(v as Tri)}>
              {(["any", "true", "false"] as Tri[]).map((v) => (
                <DropdownMenuRadioItem key={v} value={v} onSelect={(e) => e.preventDefault()}>
                  {TRI_LABEL[v]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Removable chips for active field filters. */
export function FilterChips({ filters }: { filters: TriFilter[] }) {
  const on = filters.filter((f) => f.value !== "any")
  if (!on.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {on.map((f) => (
        <span key={f.key} className="inline-flex h-9 items-center gap-1 rounded-full border border-primary/30 bg-accent pe-1 ps-3 text-xs text-accent-foreground">
          {f.label}: <span className="font-medium">{TRI_LABEL[f.value]}</span>
          <button type="button" onClick={() => f.onChange("any")} aria-label={`شيل فلتر ${f.label}`} className={cn("flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground", focusRing)}>
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  )
}

/** Footer bar under a grid: range + prev/next. */
export function GridPager({ page, pageSize, total, onPage, extra }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; extra?: ReactNode }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-4 text-meta text-muted-foreground lg:px-5">
      <span className="num" aria-live="polite">
        {total ? (
          <>
            {formatNumber(from)}–{formatNumber(to)} من <span className="font-semibold text-foreground">{formatNumber(total)}</span> عميل
          </>
        ) : (
          "0 عميل"
        )}
        {extra}
      </span>
      {pages > 1 ? (
        <nav aria-label="التنقل بين الصفحات" className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="size-10 px-0" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="الصفحة السابقة">
            <ChevronRight aria-hidden />
          </Button>
          <span className="num">
            {formatNumber(page)} / {formatNumber(pages)}
          </span>
          <Button variant="ghost" size="sm" className="size-10 px-0" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="الصفحة التالية">
            <ChevronLeft aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  )
}

/** Shimmering grid placeholder while rows load. */
export function GridLoading({ rows = 10 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="جاري التحميل" className="divide-y divide-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-11 items-center gap-4 px-4">
          <span className="h-2 w-5 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          <span className="h-2 animate-pulse rounded-full bg-muted motion-reduce:animate-none" style={{ width: `${18 + ((i * 11) % 20)}%` }} />
          <span className="h-2 w-[12%] animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          <span className="h-2 w-[14%] animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  )
}
