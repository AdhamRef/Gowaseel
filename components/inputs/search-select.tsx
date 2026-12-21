"use client"

import { useId, useMemo, useState, type ReactNode } from "react"
import { Check, ChevronsUpDown, X, type LucideIcon } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { normalizeName } from "@/server/normalize/arabic"
import { cn } from "@/lib/utils"

/**
 * Searchable select (shadcn Popover + Command). Arabic-aware search: alef,
 * ya and ta-marbuta variants match each other, so «مستشفي» finds «مستشفى».
 */

export interface SearchOption {
  value: string
  label: string
  /** Secondary text (e.g. the English name). */
  hint?: string
  icon?: LucideIcon
  /** Extra words that should find this option (synonyms, group name…). */
  keywords?: string[]
}

export interface SearchGroup {
  key: string
  label?: string
  options: SearchOption[]
}

const ANY = "__any__"
const CUSTOM = "__custom__"

/** cmdk filter: prefix match ranks above contains; every query word must match something. */
export function matchScore(search: string, keywords: string[]): number {
  const q = normalizeName(search)
  if (!q) return 1
  const hay = keywords.map(normalizeName).filter(Boolean)
  if (hay.some((h) => h.startsWith(q) || h.split(" ").some((w) => w.startsWith(q)))) return 1
  if (hay.some((h) => h.includes(q))) return 0.7
  const words = q.split(" ").filter(Boolean)
  return words.length > 1 && words.every((w) => hay.some((h) => h.includes(w))) ? 0.4 : 0
}

export function SearchSelect({
  id,
  value,
  onChange,
  groups,
  placeholder,
  searchPlaceholder,
  emptyText,
  ariaLabel,
  anyLabel,
  disabled,
  invalid,
  custom,
  renderValue,
  triggerClassName,
  contentClassName,
  dir = "rtl",
}: {
  id?: string
  value: string | null
  onChange: (v: string | null) => void
  groups: SearchGroup[]
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  ariaLabel?: string
  /** Adds a first "any" option that maps to null (e.g. «كل المحافظة»). */
  anyLabel?: string
  disabled?: boolean
  invalid?: boolean
  /** Offer the typed text itself as a choice when nothing fits. */
  custom?: { label: (q: string) => ReactNode; onSelect: (q: string) => void; minLength?: number }
  /** Custom trigger content (return null to fall back to the option label / placeholder). */
  renderValue?: () => ReactNode | null
  triggerClassName?: string
  contentClassName?: string
  dir?: "rtl" | "ltr"
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const listId = useId()
  const byValue = useMemo(() => new Map(groups.flatMap((g) => g.options.map((o) => [o.value, o] as const))), [groups])
  const selected = value ? byValue.get(value) : undefined
  const q = search.trim()
  const exact = !!q && [...byValue.values()].some((o) => normalizeName(o.label) === normalizeName(q))
  const showCustom = !!custom && q.length >= (custom.minLength ?? 2) && !exact

  const close = () => {
    setOpen(false)
    setSearch("")
  }
  const Icon = selected?.icon
  const customValue = renderValue?.() ?? null

  return (
    <Popover open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          className={cn(
            "flex h-12 w-full items-center gap-2.5 rounded-xl border border-input bg-card px-3.5 text-start text-[0.9375rem] shadow-xs outline-none transition-[color,box-shadow]",
            "hover:border-[#3A4E80] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
            open && "border-ring ring-[3px] ring-ring/30",
            triggerClassName,
          )}
        >
          {customValue ? (
            customValue
          ) : selected ? (
            <>
              {Icon ? <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{selected.label}</span>
            </>
          ) : (
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{anyLabel && !value ? anyLabel : placeholder}</span>
          )}
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        dir={dir}
        className={cn("w-(--radix-popover-trigger-width) min-w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl p-0", contentClassName)}
      >
        <Command dir={dir} filter={(v, s, k) => (v === CUSTOM || v === ANY ? 1 : matchScore(s, k ?? []))}>
          <div className="relative">
            <CommandInput value={search} onValueChange={setSearch} placeholder={searchPlaceholder} className="h-11 text-[0.9375rem]" />
            {search ? (
              <button type="button" onClick={() => setSearch("")} aria-label="امسح البحث" className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-white/[0.06]">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <CommandList id={listId} className="max-h-[min(22rem,55vh)]">
            {!showCustom ? <CommandEmpty>{emptyText}</CommandEmpty> : null}
            {anyLabel && !q ? (
              <CommandGroup>
                <CommandItem
                  value={ANY}
                  onSelect={() => {
                    onChange(null)
                    close()
                  }}
                  className="py-2"
                >
                  <span className="flex-1">{anyLabel}</span>
                  {!value ? <Check className="ms-auto h-4 w-4" aria-hidden /> : null}
                </CommandItem>
              </CommandGroup>
            ) : null}
            {groups.map((g, gi) =>
              g.options.length ? (
                <div key={g.key}>
                  {gi > 0 && g.label ? <CommandSeparator /> : null}
                  <CommandGroup heading={g.label}>
                    {g.options.map((o) => {
                      const OIcon = o.icon
                      const on = o.value === value
                      return (
                        <CommandItem
                          key={`${g.key}:${o.value}`}
                          value={`${g.key}:${o.value}`}
                          keywords={[o.label, ...(o.hint ? [o.hint] : []), ...(o.keywords ?? [])]}
                          onSelect={() => {
                            onChange(o.value)
                            close()
                          }}
                          className="gap-2.5 py-2"
                        >
                          {OIcon ? <OIcon className="h-4 w-4" aria-hidden /> : null}
                          <span className="min-w-0 flex-1 truncate">{o.label}</span>
                          {o.hint ? (
                            <span dir="auto" className="max-w-[45%] truncate text-xs text-muted-foreground">
                              {o.hint}
                            </span>
                          ) : null}
                          {on ? <Check className="h-4 w-4 text-foreground" aria-hidden /> : null}
                        </CommandItem>
                      )
                    })}
                  </CommandGroup>
                </div>
              ) : null,
            )}
            {showCustom ? (
              <>
                <CommandSeparator />
                <CommandGroup forceMount>
                  <CommandItem
                    forceMount
                    value={CUSTOM}
                    onSelect={() => {
                      custom.onSelect(q)
                      close()
                    }}
                    className="py-2.5"
                  >
                    {custom.label(q)}
                  </CommandItem>
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
