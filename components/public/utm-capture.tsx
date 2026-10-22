"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { captureAttribution } from "@/lib/public/utm"
import { track } from "@/lib/client/track"

/** Records first/last-touch campaign attribution and the landing_page_view funnel event. */
export function UtmCapture() {
  const pathname = usePathname()
  useEffect(() => {
    captureAttribution()
    const industry = /^\/for\/([a-z0-9-]+)/.exec(pathname ?? "")?.[1]
    track("landing_page_view", { placement: pathname === "/" ? "home" : industry ? "industry" : "page", ...(industry ? { industry } : {}) }, { once: `lpv:${pathname}` })
  }, [pathname])
  return null
}
