"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Cookie } from "lucide-react"
import { CONSENT } from "@/content/copy/consent"
import { CONSENT_EVENT, getConsent, setConsent, track } from "@/lib/client/track"
import type { Consent } from "@/server/analytics/events"
import { cn } from "@/lib/utils"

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

/** Page actions the banner must never sit on top of when it first appears. */
export const CONSENT_AVOID_SELECTOR =
  '[data-cta]:not([data-cta="sticky"]), [data-consent-avoid], [data-slot="button"], button[type="submit"]'

/** True when a visible page action sits in the bottom strip the banner would cover. */
export function coversAction(banner: HTMLElement, doc: Document = document, viewportHeight = window.innerHeight) {
  const top = viewportHeight - banner.offsetHeight
  return Array.from(doc.querySelectorAll<HTMLElement>(CONSENT_AVOID_SELECTOR)).some((el) => {
    if (banner.contains(el) || el.closest("[aria-hidden='true'], [inert]")) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.bottom > top && r.top < viewportHeight
  })
}

/* Direction B consent bar (design-system-b §5.15): 3 equal 44px buttons in one row.
   Accept-all and necessary-only share ONE style on purpose (equal prominence, no dark
   pattern; §5.15's default/outline split is not used for these two). «اختار» is the ghost one.
   Tokens only: ink on white, 16.98:1. */
const CHOICE_BTN =
  "inline-flex h-11 min-w-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-border-strong bg-card px-1 text-xs font-semibold sm:text-sm text-foreground shadow-xs transition-colors duration-[var(--dur-1)] hover:border-input hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
const GHOST_BTN =
  "inline-flex h-11 min-w-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-1 text-xs font-semibold text-primary sm:text-sm underline-offset-4 transition-colors duration-[var(--dur-1)] hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
const TEXT_LINK =
  "rounded font-semibold text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/**
 * Consent banner + consent-gated Meta Pixel + primary CTA click capture
 * (`data-cta` attributes). Mounted once in the root layout.
 *
 * The banner is a slim bottom bar (about 60px on phones; the text and the
 * category choices expand on demand). It waits to appear until it would not
 * cover a page action (hero CTA, /start «كمّل», pricing, pay buttons); while
 * visible it reserves its height at the bottom of the page and lifts the
 * landing's sticky CTA above itself (html[data-consent-open], app/globals.css).
 */
/** Longest the banner waits for a moment when it covers no page action. */
export const CONSENT_MAX_WAIT_MS = 4000

export function AnalyticsRoot({ pixelId }: { pixelId: string | null }) {
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(false)
  const [custom, setCustom] = useState(false)
  const [choice, setChoice] = useState<Consent>({ analytics: true, marketing: false })
  // The bar asks once: inside the app and admin it never re-appears once a choice exists (the
  // early return below covers it, since `open` only starts true without a stored choice).
  const bannerRef = useRef<HTMLElement>(null)

  // First appearance only once no page action sits under the bar (re-checked on scroll,
  // resize and shortly after taps, e.g. when a /start step changes).
  useEffect(() => {
    if (!open || shown) return
    let raf = 0
    let timer = 0
    const check = () => {
      raf = 0
      const el = bannerRef.current
      if (el && !coversAction(el)) setShown(true)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    const afterTap = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(schedule, 400)
    }
    schedule()
    // Safety net: never stay hidden for good. Once shown, the page reserves bottom room
    // (effect below), so every action can still be scrolled clear of the bar.
    const fallback = window.setTimeout(() => setShown(true), CONSENT_MAX_WAIT_MS)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    document.addEventListener("pointerup", afterTap, { passive: true })
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      window.clearTimeout(fallback)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      document.removeEventListener("pointerup", afterTap)
    }
  }, [open, shown])

  // Never cover the page: while the banner is visible, the page gets bottom room equal to
  // its height so every button (e.g. the funnel's «كمّل») can scroll clear of it.
  useEffect(() => {
    const el = bannerRef.current
    if (!open || !shown || !el) return
    const root = document.documentElement
    const apply = () => {
      document.body.style.paddingBottom = `${el.offsetHeight + 24}px`
      root.style.setProperty("--gw-consent-h", `${el.offsetHeight}px`)
    }
    apply()
    root.setAttribute("data-consent-open", "")
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      document.body.style.paddingBottom = ""
      root.removeAttribute("data-consent-open")
      root.style.removeProperty("--gw-consent-h")
    }
  }, [open, shown, custom])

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
      setShown(true) // asked for from the footer link: show at once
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
      aria-describedby="consent-body"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-popover pb-[env(safe-area-inset-bottom)] text-start text-popover-foreground shadow-bar transition-transform duration-[var(--dur-4)] ease-[var(--ease-out)] motion-reduce:transition-none",
        shown ? "translate-y-0" : "invisible translate-y-full",
      )}
    >
      <div className="mx-auto max-h-[70vh] max-w-6xl overflow-y-auto px-3 py-3 sm:max-h-none sm:px-6">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Cookie className="mt-0.5 hidden size-5 shrink-0 text-primary sm:block" aria-hidden />
            <div className="min-w-0">
              <h2 id="consent-title" className="text-sm font-semibold text-foreground">
                {CONSENT.title}
              </h2>
              {/* At most 2 lines: phones show the text once «اختار» is tapped; tablets and up inline. */}
              <p id="consent-body" className={cn("mt-0.5 text-meta text-muted-foreground", custom ? "block" : "hidden sm:line-clamp-2")}>
                {CONSENT.body}{" "}
                <Link href="/privacy" className={TEXT_LINK}>
                  {CONSENT.privacyLink}
                </Link>
              </p>
            </div>
          </div>
          {custom ? null : (
            <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2">
              <button type="button" onClick={() => save({ analytics: true, marketing: true })} className={CHOICE_BTN}>
                {CONSENT.acceptAll}
              </button>
              <button type="button" onClick={() => save({ analytics: false, marketing: false })} className={CHOICE_BTN}>
                {CONSENT.essentialOnly}
              </button>
              <button type="button" onClick={() => setCustom(true)} aria-expanded={false} aria-controls="consent-body" className={GHOST_BTN}>
                {CONSENT.customize}
              </button>
            </div>
          )}
        </div>
        {custom ? (
          <div className="pb-1 sm:ps-8">
            <ul className="mt-3 space-y-2">
              <li className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked disabled className="mt-1 size-5 shrink-0 accent-primary" aria-label={CONSENT.essential.title} />
                <span>
                  <strong className="text-foreground">{CONSENT.essential.title}</strong> — <span className="text-muted-foreground">{CONSENT.essential.body}</span>
                </span>
              </li>
              {(["analytics", "marketing"] as const).map((k) => (
                <li key={k}>
                  <label className="flex cursor-pointer items-start gap-2 text-sm">
                    <input type="checkbox" checked={choice[k]} onChange={(e) => setChoice((c) => ({ ...c, [k]: e.target.checked }))} className="mt-1 size-5 shrink-0 accent-primary" />
                    <span>
                      <strong className="text-foreground">{CONSENT[k].title}</strong> — <span className="text-muted-foreground">{CONSENT[k].body}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => save(choice)} className={cn(CHOICE_BTN, "border-transparent bg-primary px-5 text-primary-foreground shadow-[var(--shadow-primary)] hover:border-transparent hover:bg-primary-hover")}>
                {CONSENT.save}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
