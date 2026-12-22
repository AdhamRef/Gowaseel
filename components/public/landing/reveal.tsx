"use client"

import { useEffect } from "react"

/** Sections whose content never animates in: prices, objections and the final CTA are always painted. */
export const NO_REVEAL_SCOPES = ["#pricing", "#faq", "#final"] as const
/** Even if IntersectionObserver never fires (full-page screenshots, ad/payment reviewers, crawlers), everything shows after this. */
export const REVEAL_FALLBACK_MS = 1500

/**
 * Landing motion, client side.
 * Scroll reveal: marks <html> with .gw-reveal-on (so content is never hidden
 *    without JS), then flags each [data-reveal] element with data-shown once it
 *    enters the viewport (threshold 0, so jumping to an #anchor never leaves
 *    content invisible). Stagger with style={{"--reveal-i": n}}.
 *    Safety nets: no reveal at all with prefers-reduced-motion; pricing, FAQ and
 *    the final CTA are shown at once; after REVEAL_FALLBACK_MS (and before
 *    printing) every element is shown and the reveal switches itself off.
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"))
    let io: IntersectionObserver | null = null
    let fallback = 0
    let off = 0

    const showAll = () => {
      io?.disconnect()
      io = null
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"))) el.dataset.shown = ""
      // CSS safety net (globals.css `.gw-reveal-done`): anything mounted later is visible too.
      root.classList.add("gw-reveal-done")
      // Let the last fades finish, then drop the hiding rule so later-added content can never stay hidden.
      window.clearTimeout(off)
      off = window.setTimeout(() => root.classList.remove("gw-reveal-on"), 600)
    }

    if (!reduced && typeof IntersectionObserver !== "undefined" && els.length) {
      const vh = window.innerHeight
      const noReveal = NO_REVEAL_SCOPES.join(",")
      for (const el of els) {
        // Anything already on screen, or in a never-animated section, shows immediately.
        if (el.getBoundingClientRect().top < vh || el.closest(noReveal)) el.dataset.shown = ""
      }
      root.classList.add("gw-reveal-on")
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue
            ;(e.target as HTMLElement).dataset.shown = ""
            io?.unobserve(e.target)
          }
        },
        { rootMargin: "0px 0px -6% 0px", threshold: 0 },
      )
      for (const el of els) if (!("shown" in el.dataset)) io.observe(el)
      fallback = window.setTimeout(showAll, REVEAL_FALLBACK_MS)
      window.addEventListener("beforeprint", showAll)
    }

    return () => {
      io?.disconnect()
      window.clearTimeout(fallback)
      window.clearTimeout(off)
      window.removeEventListener("beforeprint", showAll)
      root.classList.remove("gw-reveal-on", "gw-reveal-done")
    }
  }, [])
  return null
}
