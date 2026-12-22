import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { coversAction } from "@/components/analytics/analytics-root"
import { NO_REVEAL_SCOPES, REVEAL_FALLBACK_MS } from "@/components/public/landing/reveal"

/** Phase 0 (FUNNEL.md 0.2, 0.9, 0.10): consent bar, shared button, below-the-fold painting. */
const ROOT = path.resolve(__dirname, "../..")
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8")

describe("0.2 consent bar", () => {
  const src = read("components/analytics/analytics-root.tsx")

  it("never uses white-on-popover or the low-contrast mint link", () => {
    expect(src).not.toMatch(/bg-popover[^"]*text-white/)
    expect(src).not.toMatch(/#7ECFC8|#16D3CA/i)
    expect(src).not.toMatch(/#[0-9a-f]{6}\b(?![^"]*rgba)/i) // tokens only (the shadow uses rgba)
  })

  it("accept-all and necessary-only get the same style (equal prominence)", () => {
    const btn = (label: string) => src.match(new RegExp(`className=\\{(\\w+)\\}>\\s*\\{CONSENT\\.${label}\\}`))?.[1]
    expect(btn("acceptAll")).toBe("CHOICE_BTN")
    expect(btn("essentialOnly")).toBe("CHOICE_BTN")
    expect(src).toMatch(/CHOICE_BTN =\s*"[^"]*\bh-11\b/) // 44px on phones
  })

  it("keeps the consent choices unchanged", () => {
    expect(src).toContain("save({ analytics: true, marketing: true })")
    expect(src).toContain("save({ analytics: false, marketing: false })")
    expect(src).toContain("save(choice)")
  })

  const rect = (top: number, h = 44) => ({ top, bottom: top + h, width: 120, height: h })
  const fake = (rects: ReturnType<typeof rect>[], opts: { hidden?: boolean } = {}) => {
    const els = rects.map((r) => ({ getBoundingClientRect: () => r, closest: () => (opts.hidden ? {} : null) }))
    const banner = { offsetHeight: 60, contains: () => false } as unknown as HTMLElement
    const doc = { querySelectorAll: () => els } as unknown as Document
    return { banner, doc }
  }

  it("waits while a page action sits in the bottom strip, shows once it is clear", () => {
    const vh = 844
    const under = fake([rect(790)])
    expect(coversAction(under.banner, under.doc, vh)).toBe(true)
    const clear = fake([rect(500)])
    expect(coversAction(clear.banner, clear.doc, vh)).toBe(false)
    const hidden = fake([rect(790)], { hidden: true })
    expect(coversAction(hidden.banner, hidden.doc, vh)).toBe(false)
  })
})

describe("0.9 shared button + root layout", () => {
  it("button variants use theme tokens only (no hard-coded colours)", () => {
    const src = read("components/ui/button.tsx")
    expect(src).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  it("every size is at least 44px on phones/touch (Direction B: default h-11, lg h-12, xl h-14)", () => {
    for (const size of ["sm", "default", "lg", "xl", "icon", "icon-sm"] as const) {
      const c = buttonVariants({ size })
      expect(c, size).toContain("max-sm:min-h-11")
      expect(c, size).toContain("pointer-coarse:min-h-11")
    }
    expect(buttonVariants({ size: "default" })).toMatch(/\bh-11\b/)
    expect(buttonVariants({ size: "lg" })).toMatch(/\bh-12\b/)
    expect(buttonVariants({ size: "xl" })).toMatch(/\bh-14\b/)
    expect(buttonVariants({ size: "icon" })).toContain("max-sm:min-w-11")
    // A caller's taller height still wins; inline links keep their line height.
    expect(buttonVariants({ className: "h-12" })).toMatch(/\bh-12\b/)
    expect(buttonVariants({ variant: "link" })).toContain("max-sm:min-h-0")
    expect(cn(buttonVariants({ variant: "link" }))).not.toContain("max-sm:min-h-11") // what <Button> renders
  })

  it("browser bar and toasts are light", () => {
    const layout = read("app/layout.tsx")
    expect(layout).toMatch(/themeColor: "#FFFFFF"/)
    expect(layout).not.toMatch(/theme="dark"/)
  })
})

describe("0.10 below-the-fold content is always painted", () => {
  const css = read("app/globals.css")

  it("no section skips painting: content-visibility is gone", () => {
    expect(css).not.toMatch(/content-visibility/)
  })

  it("pricing, FAQ and the final CTA never fade in", () => {
    expect([...NO_REVEAL_SCOPES]).toEqual(["#pricing", "#faq", "#final"])
    expect(css).toMatch(/:is\(#pricing, #faq, #final\) \[data-reveal\] \{\s*opacity: 1 !important;/)
  })

  it("has a timeout fallback, honours reduced motion and prints everything", () => {
    expect(REVEAL_FALLBACK_MS).toBeLessThanOrEqual(2000)
    const reveal = read("components/public/landing/reveal.tsx")
    expect(reveal).toMatch(/prefers-reduced-motion: reduce/)
    expect(reveal).toMatch(/beforeprint/)
    const print = css.slice(css.indexOf("@media print"))
    expect(print).toMatch(/\[data-reveal\][\s\S]*opacity: 1 !important/)
  })
})
