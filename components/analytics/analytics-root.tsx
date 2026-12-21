"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Cookie } from "lucide-react"
import { CONSENT } from "@/content/copy/consent"
import { CONSENT_EVENT, getConsent, setConsent, track } from "@/lib/client/track"
import type { Consent } from "@/server/analytics/events"

export const OPEN_CONSENT_EVENT = "gw:open-consent"

/** Reopen the consent panel (footer link). */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))
}

/**
 * Meta Pixel base code — injected ONLY after marketing consent and only when
 * the owner configured META_PIXEL_ID (passed from the server layout).
 */
function loadPixel(pixelId: string) {
  if (typeof window === "undefined" || window.fbq) return
  const w = window as unknown as Record<string, unknown>
  const queue: unknown[] = []
  const fbq = function (...args: unknown[]) {
    const self = fbq as unknown as { callMethod?: (...a: unknown[]) => void; queue: unknown[] }
    if (self.callMethod) self.callMethod(...args)
    else self.queue.push(args)
  } as unknown as Record<string, unknown>
  fbq.queue = queue
  fbq.loaded = true
  fbq.version = "2.0"
  fbq.push = fbq
  w.fbq = fbq
  w._fbq = fbq
  const s = document.createElement("script")
  s.async = true
  s.src = "https://connect.facebook.net/en_US/fbevents.js"
  document.head.appendChild(s)
  window.fbq!("init", pixelId)
  window.fbq!("track", "PageView")
}

/**
 * Consent banner + consent-gated Meta Pixel + primary CTA click capture
 * (`data-cta` attributes). Mounted once in the root layout.
 */
export function AnalyticsRoot({ pixelId }: { pixelId: string | null }) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [choice, setChoice] = useState<Consent>({ analytics: true, marketing: false })
  const bannerRef = useRef<HTMLElement>(null)

  // Never cover the page: while the banner is open, the page gets bottom room equal to
  // its height so every button (e.g. the funnel's «كمّل») can scroll clear of it.
  useEffect(() => {
    const el = bannerRef.current
    if (!open || !el) return
    const apply = () => (document.body.style.paddingBottom = `${el.offsetHeight + 24}px`)
    apply()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      document.body.style.paddingBottom = ""
    }
  }, [open, custom])

  const apply = useCallback(
    (c: Consent) => {
      if (c.marketing && pixelId) loadPixel(pixelId)
    },
    [pixelId],
  )

  useEffect(() => {
    const c = getConsent()
    if (c) {
      setChoice(c)
      apply(c)
    } else setOpen(true)
    const onConsent = (e: Event) => apply((e as CustomEvent<Consent>).detail)
    const onOpen = () => {
      setChoice(getConsent() ?? { analytics: true, marketing: false })
      setCustom(true)
      setOpen(true)
    }
    window.addEventListener(CONSENT_EVENT, onConsent)
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen)
    return () => {
      window.removeEventListener(CONSENT_EVENT, onConsent)
      window.removeEventListener(OPEN_CONSENT_EVENT, onOpen)
    }
  }, [apply])

  // primary_cta_click: any element marked data-cta="<placement>".
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-cta]")
      if (!el || el === document.documentElement) return
      track("primary_cta_click", { placement: el.getAttribute("data-cta") ?? "unknown", label: (el.getAttribute("data-cta-label") ?? el.textContent ?? "").trim().slice(0, 60) })
    }
    document.addEventListener("click", onClick, { capture: true })
    return () => document.removeEventListener("click", onClick, { capture: true })
  }, [])

  const save = (c: Consent) => {
    setConsent(c)
    setChoice(c)
    setOpen(false)
    setCustom(false)
  }

  if (!open) return null
  return (
    <section
      ref={bannerRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-border bg-card p-3.5 text-start shadow-[0_24px_60px_-20px_rgba(13,17,100,0.35)] sm:inset-x-6 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Cookie className="mt-0.5 hidden h-5 w-5 shrink-0 text-[#7ECFC8] sm:block" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="consent-title" className="text-[0.9375rem] font-bold text-foreground sm:text-base">
            {CONSENT.title}
          </h2>
          <p className="mt-1 text-[0.8125rem] leading-[1.35rem] text-muted-foreground sm:text-sm sm:leading-6">
            {CONSENT.body}{" "}
            <Link href="/privacy" className="font-semibold text-[#7ECFC8] underline-offset-2 hover:underline">
              {CONSENT.privacyLink}
            </Link>
          </p>
          {custom ? (
            <ul className="mt-3 space-y-2">
              <li className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked disabled className="mt-1 h-4 w-4" aria-label={CONSENT.essential.title} />
                <span>
                  <strong className="text-foreground">{CONSENT.essential.title}</strong> — <span className="text-muted-foreground">{CONSENT.essential.body}</span>
                </span>
              </li>
              {(["analytics", "marketing"] as const).map((k) => (
                <li key={k}>
                  <label className="flex cursor-pointer items-start gap-2 text-sm">
                    <input type="checkbox" checked={choice[k]} onChange={(e) => setChoice((c) => ({ ...c, [k]: e.target.checked }))} className="mt-1 h-4 w-4 accent-[#16D3CA]" />
                    <span>
                      <strong className="text-foreground">{CONSENT[k].title}</strong> — <span className="text-muted-foreground">{CONSENT[k].body}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2">
            {custom ? (
              <button type="button" onClick={() => save(choice)} className="rounded-xl bg-popover px-3 py-2 text-[0.8125rem] font-bold sm:px-4 sm:text-sm text-white hover:bg-popover">
                {CONSENT.save}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => save({ analytics: true, marketing: true })} className="rounded-xl bg-popover px-3 py-2 text-[0.8125rem] font-bold sm:px-4 sm:text-sm text-white hover:bg-popover">
                  {CONSENT.acceptAll}
                </button>
                <button type="button" onClick={() => save({ analytics: false, marketing: false })} className="rounded-xl border border-border bg-card px-3 py-2 text-[0.8125rem] font-bold sm:px-4 sm:text-sm text-foreground hover:bg-muted">
                  {CONSENT.essentialOnly}
                </button>
                <button type="button" onClick={() => setCustom(true)} className="rounded-xl px-2 py-2 text-[0.8125rem] font-semibold text-muted-foreground sm:px-3 sm:text-sm underline-offset-2 hover:underline">
                  {CONSENT.customize}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
