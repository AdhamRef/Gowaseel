"use client"

import { useEffect, useLayoutEffect, useState } from "react"

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

/**
 * Counts up to `to` once after hydration (decorative; the server HTML already
 * holds the final number, so no-JS and reduced-motion visitors see it as is).
 */
export function CountUp({ to, delay = 700, duration = 1800 }: { to: number; delay?: number; duration?: number }) {
  const [n, setN] = useState(to)
  useIsoLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    setN(0)
    let raf = 0
    let start: number | undefined
    const step = (ts: number) => {
      start ??= ts
      const p = Math.min(1, (ts - start) / duration)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    const t = window.setTimeout(() => (raf = requestAnimationFrame(step)), delay)
    return () => {
      window.clearTimeout(t)
      cancelAnimationFrame(raf)
    }
  }, [to, delay, duration])
  return <span className="tabular-nums">{n.toLocaleString("en-US")}</span>
}
