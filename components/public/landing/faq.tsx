import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Eye, Infinity as InfinityIcon, MessageCircle, Phone, RefreshCcw, Target, Wallet } from "lucide-react"
import { FAQ, HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { FaqList } from "./faq-list"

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

export function Faq({ caps }: { caps: PublicCapabilities }) {
  const items = faqFor(caps).map((f) => ({ id: f.id, q: f.q, a: f.a, icon: ICONS[f.id] ?? <MessageCircle /> }))
  const a = HOME.faqAside
  return (
    <section id="faq" aria-labelledby="faq-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-mk-canvas px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-start gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-16">
        <div>
          <h2 data-reveal id="faq-title" className="mb-8 text-[1.875rem] font-extrabold leading-[1.35] text-mk-ink sm:text-[2.5rem]">
            {HOME.faqHeadline}
          </h2>
          <div data-reveal>
            <FaqList items={items} />
          </div>
        </div>

        {/* Contact card over a photo (Unsplash License) */}
        <aside data-reveal style={{ ["--reveal-i" as string]: 1 }} className="relative isolate overflow-hidden rounded-[2rem] bg-mk-ink lg:sticky lg:top-28">
          <img src={a.photo.src} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 -z-20 hidden h-full w-full object-cover lg:block" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1a3c] via-[#0b1a3c]/70 to-[#0b1a3c]/10" />
          <div className="flex min-h-[11rem] flex-col justify-end p-7 lg:min-h-[26rem]">
            <span aria-hidden className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur">
              <MessageCircle className="h-5 w-5" />
            </span>
            <p className="text-2xl font-extrabold text-white">{a.title}</p>
            <Link
              href="/contact"
              className="mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-mk-ink transition-colors hover:bg-white/90"
            >
              {a.cta} <ArrowLeft className="h-4 w-4" aria-hidden />
            </Link>
            <span dir="ltr" className="mt-5 hidden text-[0.625rem] text-white/45 lg:block">
              {a.photo.credit}
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
