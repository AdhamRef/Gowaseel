import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Eye, Infinity as InfinityIcon, MessageCircle, Phone, RefreshCcw, Target, Wallet } from "lucide-react"
import { FAQ, HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import type { ContactView } from "@/server/public/social-proof"
import { cn } from "@/lib/utils"
import { FaqList } from "./faq-list"
import { BTN_SECONDARY, IconTile, MkHeading, MkSection } from "./ui"

const ICONS: Record<string, ReactNode> = { intent: <Target />, contacts: <Phone />, failure: <RefreshCcw />, expiry: <InfinityIcon />, topup: <Wallet />, try: <Eye /> }

/**
 * Only the questions that change a first purchase decision, in the order a
 * buyer asks them, and only answers that hold right now (the free preview
 * needs a real source; payment needs checkout; AI-free answers while AI is
 * off). «intent» also answers who does the sending. «topup» is the only place
 * on the page that names the payment method.
 */
export function faqFor(caps: PublicCapabilities) {
  const ids = ["intent", ...(caps.trial ? ["try"] : []), "expiry", "contacts", "failure", ...(caps.checkout ? ["topup"] : [])]
  return ids
    .map((id) => FAQ.find((f) => f.id === id))
    .filter((f): f is (typeof FAQ)[number] => !!f)
    .map((f) => (!caps.ai && f.aData ? { ...f, a: f.aData } : f))
}

/**
 * FAQ (open white section): the accordion, and beside it a light "still have a
 * question?" card. It offers WhatsApp only with a real number (never a
 * placeholder); otherwise the contact page. No data-cta here: the page has one
 * journey (/start).
 */
export function Faq({ caps, contact }: { caps: PublicCapabilities; contact?: ContactView | null }) {
  const items = faqFor(caps).map((f) => ({ id: f.id, q: f.q, a: f.a, icon: ICONS[f.id] ?? <MessageCircle /> }))
  const a = HOME.faqAside
  const wa = contact && !contact.mock ? contact.whatsapp : undefined
  const btn = cn(BTN_SECONDARY, "h-11 shrink-0 px-5 text-sm lg:mt-5")
  return (
    <MkSection id="faq" labelledBy="faq-title" className="scroll-mt-24 py-20 lg:py-28">
      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-16">
        <div className="min-w-0">
          <MkHeading id="faq-title" eyebrow={HOME.faqEyebrow} title={HOME.faqHeadline} align="start" />
          <div data-reveal>
            <FaqList items={items} />
          </div>
        </div>

        <aside data-reveal style={{ ["--reveal-i" as string]: 1 }} className="overflow-hidden rounded-[1.75rem] bg-mk-canvas ring-1 ring-inset ring-mk-line">
          {/* Unsplash License, illustration only. Desktop only: phones get a compact row. */}
          <img
            src={a.photo.src}
            alt=""
            aria-hidden
            width={900}
            height={1000}
            loading="lazy"
            decoding="async"
            className="hidden aspect-[4/3] w-full object-cover object-[50%_55%] lg:block"
          />
          <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6 lg:block">
            <IconTile tone="accent">
              <MessageCircle />
            </IconTile>
            <p className="flex-1 text-lg font-extrabold text-mk-ink lg:mt-4 lg:text-xl">{a.title}</p>
            {wa ? (
              <a href={wa.href} target="_blank" rel="noopener noreferrer" className={btn}>
                <MessageCircle className="h-4 w-4 text-[#6CD3C3]" aria-hidden /> {a.whatsapp}
              </a>
            ) : (
              <Link href="/contact" className={btn}>
                {a.cta} <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            )}
            {wa && contact?.hours ? <p className="mt-2 w-full text-xs text-mk-muted">{contact.hours}</p> : null}
          </div>
          <p dir="ltr" className="hidden px-6 pb-4 text-[0.625rem] text-mk-muted lg:block">
            {a.photo.credit}
          </p>
        </aside>
      </div>
    </MkSection>
  )
}
