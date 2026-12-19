"use client"

import { useEffect, useState } from "react"

/**
 * One word at a time, sliding up every 2.2s («عملاء من: مطاعم → عيادات …»).
 * Screen readers get the whole list once; reduced motion keeps the first word.
 */
export function Rotator({ words, className }: { words: readonly string[]; className?: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const t = window.setInterval(() => setI((x) => (x + 1) % words.length), 2200)
    return () => window.clearInterval(t)
  }, [words.length])
  return (
    <span className={className}>
      <span className="sr-only">{words.join("، ")}</span>
      <span aria-hidden key={i} className="gw-word-in inline-block">
        {words[i]}
      </span>
    </span>
  )
}
