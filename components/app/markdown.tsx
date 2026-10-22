import type { ReactNode } from "react"

/**
 * Minimal, XSS-safe Markdown renderer for admin-authored lesson text.
 * Produces React elements only (no dangerouslySetInnerHTML). Supports:
 * ## / ### headings, paragraphs, - and 1. lists, **bold**, `code`.
 */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith("**")) out.push(<strong key={`${keyBase}-${i++}`}>{tok.slice(2, -2)}</strong>)
    else out.push(<code key={`${keyBase}-${i++}`} className="rounded-[0.25rem] bg-muted px-1 py-0.5 text-[0.9em]">{tok.slice(1, -1)}</code>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n")
  const blocks: ReactNode[] = []
  let para: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flushPara = () => {
    if (para.length) {
      blocks.push(<p key={`p${blocks.length}`} className="my-3 leading-7">{inline(para.join(" "), `p${blocks.length}`)}</p>)
      para = []
    }
  }
  const flushList = () => {
    if (list) {
      const Tag = list.ordered ? "ol" : "ul"
      const k = `l${blocks.length}`
      blocks.push(
        <Tag key={k} className={`my-3 space-y-1 pr-5 leading-7 marker:text-muted-foreground ${list.ordered ? "list-decimal" : "list-disc"}`}>
          {list.items.map((it, idx) => <li key={idx}>{inline(it, `${k}-${idx}`)}</li>)}
        </Tag>,
      )
      list = null
    }
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    const h = line.match(/^(#{2,3})\s+(.*)$/)
    const ul = line.match(/^\s*[-*]\s+(.*)$/)
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (!line.trim()) {
      flushPara()
      flushList()
    } else if (h) {
      flushPara()
      flushList()
      const k = `h${blocks.length}`
      blocks.push(h[1].length === 2
        ? <h2 key={k} className="mb-2 mt-6 text-base font-semibold text-foreground first:mt-0">{inline(h[2], k)}</h2>
        : <h3 key={k} className="mb-1.5 mt-5 text-sm font-semibold text-foreground first:mt-0">{inline(h[2], k)}</h3>)
    } else if (ul || ol) {
      flushPara()
      const ordered = !!ol
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      list.items.push((ul ?? ol)![1])
    } else {
      flushList()
      para.push(line.trim())
    }
  }
  flushPara()
  flushList()
  return <div className="text-[0.9375rem] text-foreground/90 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_strong]:font-semibold [&_strong]:text-foreground">{blocks}</div>
}
