"use client"

import { useEffect } from "react"

/**
 * Scroll reveal for the landing page. Marks <html> with .gw-reveal-on (so
 * content is never hidden without JS), then flags each [data-reveal] element
 * with data-shown once it scrolls into view. Stagger with style={{"--reveal-i": n}}.
 * The CSS (app/globals.css) is off for prefers-reduced-motion.
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"))
    if (typeof IntersectionObserver === "undefined" || !els.length) return
    // Anything already on screen shows immediately (no flash of hidden content).
    const vh = window.innerHeight
    for (const el of els) if (el.getBoundingClientRect().top < vh) el.dataset.shown = ""
    root.classList.add("gw-reveal-on")
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          ;(e.target as HTMLElement).dataset.shown = ""
          io.unobserve(e.target)
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    )
    for (const el of els) if (!("shown" in el.dataset)) io.observe(el)
    return () => {
      io.disconnect()
      root.classList.remove("gw-reveal-on")
    }
  }, [])
  return null
}
