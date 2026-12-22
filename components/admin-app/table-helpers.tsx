"use client"

import Link from "next/link"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Check, Copy, Search } from "lucide-react"
import { toast } from "sonner"
import { DataTable, cardBase, focusRing } from "@/components/kit"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * Search box that filters as you type (debounced), with no submit button.
 * `ltr` for references, emails and other Latin input.
 */
export function SearchField({ value, onSearch, label, placeholder, ltr = false, maxLength = 80, className }: { value: string; onSearch: (q: string) => void; label: string; placeholder?: string; ltr?: boolean; maxLength?: number; className?: string }) {
  const id = useId()
  const [text, setText] = useState(value)
  const sent = useRef(value)
  const cb = useRef(onSearch)
  useEffect(() => {
    cb.current = onSearch
  })
  // The filter changed from outside («مسح الفلاتر»): follow it.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value
      setText(value)
    }
  }, [value])
  useEffect(() => {
    const next = text.trim()
    if (next === sent.current) return
    const t = setTimeout(() => {
      sent.current = next
      cb.current(next)
    }, 350)
    return () => clearTimeout(t)
  }, [text])
  return (
    <div dir={ltr ? "ltr" : undefined} className={cn("relative w-full sm:w-72", className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
      <Input id={id} type="search" enterKeyHint="search" value={text} maxLength={maxLength} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="ps-10" />
    </div>
  )
}

/** A value the owner compares or pastes elsewhere: tap anywhere on it to copy. */
export function CopyValue({ value, label, className }: { value: string; label: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      aria-label={`انسخ ${label}: ${value}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setDone(true)
          setTimeout(() => setDone(false), 1600)
        } catch {
          toast.error("المتصفح منع النسخ. انسخه بإيدك.")
        }
      }}
      className={cn("inline-flex min-h-11 max-w-full items-center gap-2 rounded-md text-start font-semibold text-foreground hover:text-primary md:min-h-8", focusRing, className)}
    >
      <span dir="ltr" className="num min-w-0 break-all">{value}</span>
      {done ? <Check className="size-4 shrink-0 text-success" aria-hidden /> : <Copy className="size-4 shrink-0 text-subtle-foreground" aria-hidden />}
      <span role="status" className="sr-only">{done ? "اتنسخ" : ""}</span>
    </button>
  )
}

export interface Column<T> {
  head: string
  cell: (row: T) => ReactNode
  /** Numbers sit on the end edge. */
  end?: boolean
  /** In the phone card: `title` leads it, `aside` sits beside the title, `hide` stays desktop only. */
  card?: "title" | "aside" | "hide"
  className?: string
}

/** One column list drives both the table (768px and up) and the phone cards, so no page scrolls sideways. */
export function RecordTable<T>({ caption, columns, rows, rowKey, rowClassName, dense = true }: { caption: string; columns: Column<T>[]; rows: readonly T[]; rowKey: (row: T) => string; rowClassName?: (row: T) => string | undefined; dense?: boolean }) {
  const title = columns.filter((c) => c.card === "title")
  const aside = columns.filter((c) => c.card === "aside")
  const rest = columns.filter((c) => !c.card)
  return (
    <DataTable
      dense={dense}
      caption={caption}
      head={columns.map((c) => (c.end ? <span key={c.head} className="block text-end">{c.head}</span> : c.head))}
      rows={rows}
      renderCard={(r) => (
        <article key={rowKey(r)} className={cn(cardBase, "p-4 shadow-none", rowClassName?.(r))}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 text-sm font-semibold text-foreground">{title.map((c) => <div key={c.head}>{c.cell(r)}</div>)}</div>
            {aside.length ? <div className="flex shrink-0 flex-col items-end gap-1.5">{aside.map((c) => <div key={c.head}>{c.cell(r)}</div>)}</div> : null}
          </div>
          {rest.length ? (
            <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
              {rest.map((c) => (
                <div key={c.head} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-meta text-muted-foreground">{c.head}</dt>
                  <dd className="min-w-0 break-words text-end">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </article>
      )}
    >
      {rows.map((r) => (
        <tr key={rowKey(r)} className={rowClassName?.(r)}>
          {columns.map((c) => (
            <td key={c.head} className={cn(c.end && "text-end", c.className)}>
              {c.cell(r)}
            </td>
          ))}
        </tr>
      ))}
    </DataTable>
  )
}

/** Record link with a full-height touch target on phones. */
export function RowLink({ href, children, ltr = false }: { href: string; children: ReactNode; ltr?: boolean }) {
  return (
    <Link href={href} dir={ltr ? "ltr" : undefined} className={cn("inline-flex min-h-11 items-center rounded-sm font-semibold text-primary hover:text-primary-hover hover:underline md:min-h-0", ltr && "num whitespace-nowrap", focusRing)}>
      {children}
    </Link>
  )
}
