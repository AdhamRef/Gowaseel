import Link from "next/link"
import type { ReactNode } from "react"
import { Eye, Infinity as InfinityIcon, MessageCircle, Phone, RefreshCcw, Target, Wallet } from "lucide-react"
import { FAQ, HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { FaqList } from "./faq-list"
import { MkSection } from "./ui"

const ICONS: Record<string, ReactNode> = { intent: <Target />, contacts: <Phone />, failure: <RefreshCcw />, expiry: <InfinityIcon />, topup: <Wallet />, try: <Eye /> }

/**
 * Only the questions that change a first purchase decision, and only answers
 * that hold right now (the free preview needs a real source; payment needs
 * checkout; AI-free answers while AI is off). «intent» also answers sending.
 */
export function faqFor(caps: PublicCapabilities) {
  const ids = ["intent", "contacts", "failure", "expiry", ...(caps.checkout ? ["topup"] : []), ...(caps.trial ? ["try"] : [])]
  return ids
    .map((id) => FAQ.find((f) => f.id === id))
    .filter((f): f is (typeof FAQ)[number] => !!f)
    .map((f) => (!caps.ai && f.aData ? { ...f, a: f.aData } : f))
}

export function Faq({ caps }: { caps: PublicCapabilities }) {
  const items = faqFor(caps).map((f) => ({ id: f.id, q: f.q, a: f.a, icon: ICONS[f.id] ?? <MessageCircle /> }))
  return (
    <MkSection id="faq" labelledBy="faq-title" tone="canvas">
      <div className="mx-auto max-w-3xl">
        <h2 data-reveal id="faq-title" className="mb-8 text-center text-[1.75rem] font-extrabold leading-[1.4] text-mk-ink sm:text-4xl">
          {HOME.faqHeadline}
        </h2>
        <div data-reveal>
          <FaqList items={items} />
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/contact" className="font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
            {HOME.faqContact}
          </Link>
        </p>
      </div>
    </MkSection>
  )
}
