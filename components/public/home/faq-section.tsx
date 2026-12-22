import Link from "next/link"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { FAQ, HOME, type FaqItem } from "@/content/copy"
import { PayMarks } from "@/components/brand/pay-marks"
import { BUSINESS, digitsOnly } from "@/content/business"
import { cn } from "@/components/public/cn"
import { FaqList } from "@/components/public/landing/faq-list"
import { SECONDARY_CTA } from "./ui"

/**
 * Objection-handling FAQ (spec §7.10) for /pricing: heading + a real contact on the
 * start side (WhatsApp only when a real number is set), the accordion on the end.
 * #faq is never reveal-animated.
 */
export function FaqSection({ items = FAQ, title = HOME.faqHeadline }: { items?: FaqItem[]; title?: string }) {
  const wa = BUSINESS.whatsapp ? `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}` : null
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 bg-canvas py-16 md:py-24">
      <div className="container-page grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <h2 id="faq-title" className="font-display text-h1 font-bold text-foreground">
            {title}
          </h2>
          <p className="text-lead text-muted-foreground">{HOME.faqAside.body}</p>
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(SECONDARY_CTA, "h-11 px-5 text-sm")}>
              <MessageCircle className="size-4 text-success" aria-hidden /> {HOME.faqAside.whatsapp}
            </a>
          ) : (
            <Link href="/contact" className={cn(SECONDARY_CTA, "h-11 px-5 text-sm")}>
              {HOME.faqAside.cta} <ArrowLeft className="size-4" aria-hidden />
            </Link>
          )}
          <div className="flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
            <PayMarks size="sm" /> <span>ومراجعة يدوية قبل التفعيل.</span>
          </div>
        </div>
        <div className="lg:col-span-7">
          <FaqList items={items.map((f) => ({ id: f.id, q: f.q, a: f.a }))} initial={5} placement="pricing" />
        </div>
      </div>
    </section>
  )
}
