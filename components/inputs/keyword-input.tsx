"use client"

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react"
import { Plus, RotateCcw, X } from "lucide-react"
import { normalizeName } from "@/server/normalize/arabic"
import { formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"

/**
 * Keyword chips: type and press Enter (or a comma) to add, × or Backspace to
 * remove, one tap to add a suggestion. Duplicates (Arabic-normalized) are
 * ignored. `ordered` numbers the chips (search order).
 */

/** Suggestions shown before «عرض الكل». */
const SHOWN = 10
const SPLIT = /[,،؛;\n|]+/
const clean = (s: string) => s.replace(/[|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)

export function KeywordInput({
  id,
  value,
  onChange,
  suggestions = [],
  defaults,
  max = 8,
  ordered,
  placeholder,
  ariaLabel,
  describedBy,
  dir = "rtl",
  className,
}: {
  id?: string
  value: string[]
  onChange: (v: string[]) => void
  suggestions?: string[]
  /** When given and different from the value, shows «رجّع المقترح». */
  defaults?: string[]
  max?: number
  ordered?: boolean
  placeholder?: string
  ariaLabel?: string
  describedBy?: string
  dir?: "rtl" | "ltr"
  className?: string
}) {
  const [draft, setDraft] = useState("")
  const [showAll, setShowAll] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const has = new Set(value.map(normalizeName))
  const full = value.length >= max
  const rest = suggestions.filter((s) => !has.has(normalizeName(s)))
  const visible = showAll ? rest : rest.slice(0, SHOWN)
  const changed = !!defaults && defaults.join("|") !== value.join("|")

  function add(raw: string) {
    const next = [...value]
    const seen = new Set(next.map(normalizeName))
    for (const part of raw.split(SPLIT)) {
      const t = clean(part)
      const n = normalizeName(t)
      if (t.length < 2 || seen.has(n) || next.length >= max) continue
      seen.add(n)
      next.push(t)
    }
    if (next.length !== value.length) onChange(next)
    setDraft("")
  }
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i))

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === "," || e.key === "،") && draft.trim()) {
      e.preventDefault()
      add(draft)
    } else if (e.key === "Enter") {
      e.preventDefault()
    } else if (e.key === "Backspace" && !draft && value.length) {
      remove(value.length - 1)
    }
  }
  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text")
    if (SPLIT.test(text)) {
      e.preventDefault()
      add(text)
    }
  }

  return (
    <div className={cn("space-y-2.5", className)} dir={dir}>
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-12 w-full cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-input bg-card p-1.5 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"
      >
        {value.map((k, i) => (
          <span key={`${k}-${i}`} className="inline-flex h-8 max-w-full items-center gap-1 rounded-lg bg-accent ps-2 pe-0.5 text-meta font-semibold text-accent-foreground">
            {ordered ? (
              <span aria-hidden className="flex h-4 min-w-4 items-center justify-center rounded-full bg-card px-1 text-xs font-bold text-accent-foreground">
                {formatNumber(i + 1)}
              </span>
            ) : null}
            <span dir="auto" className="truncate">
              {k}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                remove(i)
              }}
              aria-label={`شيل «${k}»`}
              className="rounded-md p-1 text-accent-foreground/70 hover:bg-card hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={draft}
          disabled={full}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => draft.trim() && add(draft)}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          maxLength={60}
          enterKeyHint="done"
          placeholder={full ? `وصلت للحد (${formatNumber(max)})` : value.length ? "ضيف كلمة واضغط Enter" : placeholder}
          className="h-8 min-w-[9rem] flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
      </div>
      {rest.length || changed ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {rest.length ? <span className="text-xs font-medium text-muted-foreground">اقتراحات:</span> : null}
          {visible.map((s) => (
            <button
              key={s}
              type="button"
              disabled={full}
              onClick={() => add(s)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-primary/30 bg-card px-2.5 text-xs font-medium text-accent-foreground transition-colors hover:border-primary/50 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <Plus className="h-3 w-3" aria-hidden />
              <span dir="auto">{s}</span>
            </button>
          ))}
          {rest.length > SHOWN ? (
            <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="inline-flex h-7 items-center rounded-full px-2 text-xs font-semibold text-accent-foreground hover:bg-muted">
              {showAll ? "أقل" : `عرض الكل (${formatNumber(rest.length)})`}
            </button>
          ) : null}
          {rest.length > 1 && !full ? (
            <button type="button" onClick={() => add(rest.join("|"))} className="inline-flex h-7 items-center gap-1 rounded-full bg-accent px-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent">
              <Plus className="h-3 w-3" aria-hidden /> ضيف الكل
            </button>
          ) : null}
          {changed ? (
            <button type="button" onClick={() => onChange(defaults!)} className="ms-auto inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              <RotateCcw className="h-3 w-3" aria-hidden /> رجّع المقترح
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
