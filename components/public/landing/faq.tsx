import Link from "next/link"
import type { ReactNode } from "react"
import { Eye, MessageCircle, MessagesSquare, Phone, RefreshCcw, Send, Target, Wallet } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { FAQ, HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { BTN_SECONDARY, IconTile, MkSection } from "./ui"

const ICONS: Record<string, ReactNode> = { intent: <Target />, contacts: <Phone />, try: <Eye />, topup: <Wallet />, failure: <RefreshCcw />, sending: <Send /> }

/**
 * Only the questions that change a first purchase decision, and only answers
 * that hold right now (the free preview needs a real source; top-up needs checkout;
 * AI-free answers while AI is off).
 */
export function faqFor(caps: PublicCapabilities) {
  const ids = ["intent", "contacts", ...(caps.trial ? ["try"] : []), ...(caps.checkout ? ["topup"] : []), "failure", "sending"]
  return ids
    .map((id) => FAQ.find((f) => f.id === id))
    .filter((f): f is (typeof FAQ)[number] => !!f)
    .map((f) => (!caps.ai && f.aData ? { ...f, a: f.aData } : f))
}

export function Faq({ caps }: { caps: PublicCapabilities }) {
  const items = faqFor(caps)
  return (
    <MkSection id="faq" labelledBy="faq-title" tone="canvas">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="space-y-4 lg:sticky lg:top-24">
          <IconTile size="lg">
            <MessagesSquare />
          </IconTile>
          <h2 id="faq-title" className="text-[1.75rem] font-extrabold leading-[1.4] text-mk-ink sm:text-4xl">
            {HOME.faqHeadline}
          </h2>
          <p className="text-base leading-8 text-mk-body">لو عندك سؤال تاني قبل ما تبدأ، كلّمنا وهنرد عليك.</p>
          <Link href="/contact" className={cn(BTN_SECONDARY, "h-11 px-5 text-sm")}>
            تواصل معانا
          </Link>
        </div>
        <Accordion type="single" collapsible defaultValue={items[0]?.id} className="rounded-mk-card border border-mk-line bg-white px-5 shadow-mk-card sm:px-6">
          {items.map((f) => (
            <AccordionItem key={f.id} value={f.id} className="border-mk-line">
              <AccordionTrigger className="items-center gap-3 py-5 text-start text-base font-bold text-mk-ink hover:no-underline">
                <span className="flex flex-1 items-center gap-3">
                  <IconTile size="sm">{ICONS[f.id] ?? <MessageCircle />}</IconTile>
                  {f.q}
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-5 ps-11 text-[0.9375rem] leading-8 text-mk-body">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </MkSection>
  )
}
