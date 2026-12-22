import Link from "next/link"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { FAQ, HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import type { ContactView, FounderView } from "@/server/public/social-proof"
import { cn } from "@/components/public/cn"
import { FaqList } from "./faq-list"
import { FounderSeal } from "./founder-seal"
import { BTN_SECONDARY, CARD, MkHeading, MkSection } from "./ui"

/**
 * Only the questions that change a first purchase decision, in the order a
 * buyer asks them (what it is → where the data comes from → can I try → …),
 * and only answers that hold right now (the free-preview answer needs a real
 * source; payment needs checkout; AI-free answers while AI is off). «intent»
 * also answers who does the sending. «wallet» and «topup» (the payment
 * objection and the steps) only while checkout is on.
 */
export function faqFor(caps: PublicCapabilities) {
  const ids = ["intent", "sheets", "sources", "try", "contacts", "expiry", "failure", "legal", ...(caps.checkout ? ["wallet", "topup"] : [])]
  return ids
    .map((id) => FAQ.find((f) => f.id === id))
    .filter((f): f is (typeof FAQ)[number] => !!f)
    .map((f) => (!caps.ai && f.aData ? { ...f, a: f.aData } : f))
    .map((f) => (!caps.trial && f.aNoTrial ? { ...f, a: f.aNoTrial } : f))
}

const FIRST = ["wallet", "sheets", "sources", "try", "failure"]

/**
 * FAQ as a help centre: the founder (a real person, reachable on WhatsApp) sticks
 * on the start side; the accordion on the end side. Never
 * reveal-animated (#faq is a NO_REVEAL scope). WhatsApp only with a real number.
 */
export function Faq({ caps, contact, founder }: { caps: PublicCapabilities; contact?: ContactView | null; founder?: FounderView | null }) {
  // The five that decide a first purchase come first; the rest sit behind one button.
  const rank = (id: string) => (FIRST.indexOf(id) + 1 || 99)
  const items = faqFor(caps).sort((x, y) => rank(x.id) - rank(y.id)).map((f) => ({ id: f.id, q: f.q, a: f.a, topic: f.topic ?? "data" }))
  const a = HOME.faqAside
  const wa = contact && !contact.mock ? contact.whatsapp : undefined
  return (
    <MkSection id="faq" labelledBy="faq-title" tone="canvas">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16">
        <div className="lg:sticky lg:top-24">
          <MkHeading id="faq-title" eyebrow={HOME.faqEyebrow} title={HOME.faqHeadline} align="start" reveal={false} />
          {founder ? (
            <FounderSeal f={founder} contact={contact} compact className="mt-8 max-lg:hidden" />
          ) : (
            <div className={cn(CARD, "mt-8 p-6 max-lg:hidden")}>
              <p className="font-semibold text-foreground">{a.title}</p>
              <p className="mt-1 text-meta text-muted-foreground">{a.body}</p>
              {wa ? (
                <a href={wa.href} target="_blank" rel="noopener noreferrer" className={cn(BTN_SECONDARY, "mt-4 h-11 w-full px-5 text-sm")}>
                  <MessageCircle className="size-4 text-success" aria-hidden /> {a.whatsapp}
                </a>
              ) : (
                <Link href="/contact" className={cn(BTN_SECONDARY, "mt-4 h-11 w-full px-5 text-sm")}>
                  {a.cta} <ArrowLeft className="size-4" aria-hidden />
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <FaqList items={items} initial={FIRST.length} />
          {/* Phones: the "still have a question" line comes after the answers. */}
          {founder ? <FounderSeal f={founder} contact={contact} compact className="mt-6 lg:hidden" /> : <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-muted-foreground lg:hidden">
            {a.title}
            {wa ? (
              <a href={wa.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
                <MessageCircle className="size-4 text-success" aria-hidden /> {a.whatsapp}
              </a>
            ) : (
              <Link href="/contact" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
                {a.cta} <ArrowLeft className="size-4" aria-hidden />
              </Link>
            )}
          </p>}
        </div>
      </div>
    </MkSection>
  )
}
