"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"

/**
 * Phones only: the primary action stays one thumb away once the hero has
 * scrolled past (#hero-sentinel), and steps aside when the final call to
 * action (#final) is on screen. Once past the hero the header's small CTA hides
 * (html[data-sticky-cta], see app/globals.css): the sticky bar or the final CTA
 * always carries the action, so there is one at a time.
 */
export function StickyCta({ ctaLabel, ctaHref = "/start" }: { ctaLabel: string; ctaHref?: string }) {
  const [show, setShow] = useState(false)
  const [past, setPast] = useState(false)

  useEffect(() => {
    const sentinel = document.getElementById("hero-sentinel")
    const final = document.getElementById("final")
    if (!sentinel) return
    let raf = 0
    const update = () => {
      raf = 0
      const beyond = sentinel.getBoundingClientRect().top < 0
      const finalVisible = !!final && final.getBoundingClientRect().top < window.innerHeight
      setPast(beyond)
      setShow(beyond && !finalVisible)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (past) root.setAttribute("data-sticky-cta", "")
    else root.removeAttribute("data-sticky-cta")
    return () => root.removeAttribute("data-sticky-cta")
  }, [past])

  return (
    <div
      aria-hidden={!show}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-mk-line bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_30px_-18px_rgba(16,24,39,0.35)] backdrop-blur transition-transform duration-300 motion-reduce:transition-none md:hidden",
        show ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
    >
      <Link
        href={ctaHref}
        data-cta="sticky"
        tabIndex={show ? undefined : -1}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-cta text-base font-bold text-white transition-colors hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60"
      >
        {ctaLabel}
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </Link>
      <p className="mt-1.5 text-center text-[0.6875rem] text-mk-muted">{HOME.sticky.micro}</p>
    </div>
  )
}
