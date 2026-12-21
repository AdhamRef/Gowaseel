import Link from "next/link"
import { Brain, Clock, Coins, Database, Eye, MessageCircle, Phone, RefreshCcw, Send, Wallet } from "lucide-react"
import { FAQ, HOME, type FaqItem } from "@/content/copy"
import { FaqAccordion } from "./faq-accordion"
import { SECONDARY_CTA } from "./ui"

const ICONS: Record<string, React.ReactNode> = {
  intent: <Brain />,
  contacts: <Phone />,
  sending: <Send />,
  topup: <Wallet />,
  failure: <RefreshCcw />,
  expiry: <Clock />,
  sources: <Database />,
  try: <Eye />,
}

/** Objection-handling FAQ (spec §7.10) from the copy deck. */
export function FaqSection({ items = FAQ, title = HOME.faqHeadline }: { items?: FaqItem[]; title?: string }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="gw-cv scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <h2 id="faq-title" className="text-[1.75rem] font-bold leading-tight text-foreground sm:text-4xl xl:text-5xl">
            {title}
          </h2>
          <p className="text-lg leading-8 text-muted-foreground">لو عندك سؤال تاني قبل ما تبدأ، كلّمنا وهنرد عليك.</p>
          <Link href="/contact" className={`${SECONDARY_CTA} px-6 py-3 text-sm`}>
            <MessageCircle className="h-4 w-4" aria-hidden /> تواصل معانا
          </Link>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Coins className="h-4 w-4" aria-hidden /> الدفع بفودافون كاش، ومراجعة يدوية قبل التفعيل.
          </p>
        </div>
        <div className="lg:col-span-7">
          <FaqAccordion items={items.map((f) => ({ q: f.q, a: f.a, icon: ICONS[f.id] ?? <MessageCircle /> }))} />
        </div>
      </div>
    </section>
  )
}
