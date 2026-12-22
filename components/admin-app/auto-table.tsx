"use client"

import { Children, Fragment, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react"
import { DataTable as KitDataTable, cardBase } from "@/components/kit"
import { cn } from "@/lib/utils"

type CellProps = { children?: ReactNode; colSpan?: number }
type RowProps = { children?: ReactNode }

/** Flattens fragments and arrays, dropping null and false. */
function flatten(nodes: ReactNode): ReactElement[] {
  return Children.toArray(nodes).flatMap((n) => (!isValidElement(n) ? [] : n.type === Fragment ? flatten((n.props as RowProps).children) : [n]))
}

/**
 * Drop-in for the kit DataTable in the denser consoles: the same `<tr><td>`
 * markup also becomes a card per row on phones (first cell leads, every other
 * cell keeps its column name), so no admin table scrolls sideways at 375px.
 * Rows must be plain `<tr>`/`<td>` elements, not components.
 */
export function DataTable({ head, children, caption, ...rest }: Omit<ComponentProps<typeof KitDataTable>, "rows" | "renderCard">) {
  const rows = flatten(children)
  return (
    <KitDataTable
      dense
      {...rest}
      caption={caption}
      head={head}
      rows={rows}
      renderCard={(r) => {
        const cells = flatten((r.props as RowProps).children).map((c) => c.props as CellProps)
        const [first, ...others] = cells
        return (
          <article className={cn(cardBase, "p-4 text-sm shadow-none")}>
            <div className="min-w-0 break-words font-semibold text-foreground">{first?.children}</div>
            {others.length ? (
              <dl className="mt-3 space-y-2.5 border-t border-border pt-3">
                {others.map((c, i) =>
                  head[i + 1] ? (
                    <div key={i} className="flex items-baseline justify-between gap-4">
                      <dt className="shrink-0 text-meta text-muted-foreground [&_*]:text-start">{head[i + 1]}</dt>
                      <dd className="min-w-0 break-words text-end">{c.children}</dd>
                    </div>
                  ) : (
                    <dd key={i} className="flex justify-end">{c.children}</dd>
                  ),
                )}
              </dl>
            ) : null}
          </article>
        )
      }}
    >
      {children}
    </KitDataTable>
  )
}
