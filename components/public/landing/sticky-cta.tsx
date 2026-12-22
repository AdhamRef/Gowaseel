"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { ActionBar } from "@/components/kit/action-bar"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/components/public/cn"
import { useBrief, withPick } from "./brief"

/**
 * Phones only (kit ActionBar, `md:hidden`): the primary action stays one thumb
 * away once the hero has scrolled past (#hero-sentinel), and steps aside when the
 * final band (#final) is on screen. Once past the hero the header's small CTA
 * hides (html[data-sticky-cta], globals.css), so there is one action at a time.
 * Carries the visitor's brief pick like the hero CTA.
 */
export function StickyCta({ ctaLabel, ctaHref = "/start" }: { ctaLabel: string; ctaHref?: string }) {
  const [show, setShow] = useState(false)
  const [past, setPast] = useState(false)
  const { type, gov } = useBrief()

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

  if (!show) return null
  return (
    <ActionBar label={HOME.sticky.micro}>
      <Link href={withPick(ctaHref, type, gov)} data-cta="sticky" className={cn(buttonVariants({ size: "lg" }), "px-5")}>
        {ctaLabel}
        <ArrowLeft className="size-4" aria-hidden />
      </Link>
    </ActionBar>
  )
}
