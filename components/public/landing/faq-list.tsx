"use client"

import type { ReactNode } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { track } from "@/lib/client/track"

export interface FaqListItem {
  id: string
  q: string
  a: string
  icon: ReactNode
}

/** Landing FAQ accordion; records which purchase question was opened (`faq_opened`, id only, once per question). */
export function FaqList({ items }: { items: FaqListItem[] }) {
  return (
    <Accordion
      type="single"
      collapsible
      onValueChange={(id) => {
        if (id) track("faq_opened", { label: id, placement: "home" }, { once: `faq_opened:${id}` })
      }}
      className="rounded-mk-card border border-mk-line bg-white px-5 shadow-mk-card sm:px-6"
    >
      {items.map((f) => (
        <AccordionItem key={f.id} value={f.id} className="border-mk-line">
          <AccordionTrigger className="items-center gap-3 py-5 text-start text-base font-bold text-mk-ink hover:no-underline">
            <span className="flex flex-1 items-center gap-3">
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-mk-plum/10 text-mk-plum ring-1 ring-inset ring-mk-plum/15 [&_svg]:h-4 [&_svg]:w-4"
              >
                {f.icon}
              </span>
              {f.q}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-5 ps-11 text-[0.9375rem] leading-8 text-mk-body">{f.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
