import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { maskEmail, maskName, maskPhone, maskRef } from "@/lib/mask"
import { EXPERIMENTS, parseVariants } from "@/lib/experiments"
import { PayMarks, enabledPayMethods } from "@/components/brand/pay-marks"
import { Guilloche } from "@/components/brand/guilloche"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { JOB_STATUS, ORDER_STATUS, TONE_SOFT, statusTone, waitTone } from "@/components/kit/status"
import { StatementLine } from "@/components/kit/statement"
import { Tracker } from "@/components/kit/tracker"
import { Receipt, ReceiptRow, ReceiptTotal } from "@/components/kit/receipt"
import { BarChart } from "@/components/kit/chart"
import { nativeSelectClass } from "@/components/ui/field"

/** WP1 (design-system-b.md §7): tokens, fonts, primitives, brand pieces. */
const ROOT = path.resolve(__dirname, "../..")
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8")

describe("lib/mask", () => {
  it("masks phones as 010 •••• ••82 (first 3, last 2)", () => {
    expect(maskPhone("01012345482")).toBe("010 •••• ••82")
    expect(maskPhone("+20 101 234 5482")).toBe("010 •••• ••82")
    expect(maskPhone("")).toBe("")
  })
  it("masks the identifying words of a business name", () => {
    expect(maskName("عيادة د. محمد للأسنان")).toBe("عيادة د. م•••• للأسنان")
    expect(maskName("مطعم الشامي")).toBe("مطعم الش••••")
    expect(maskName("  ")).toBe("")
  })
  it("masks references and emails", () => {
    expect(maskRef(48214821)).toBe("#GMX-•••4821")
    expect(maskEmail("ahmed@gmail.com")).toBe("a•••@gmail.com")
  })
})

describe("tokens + root layout", () => {
  const css = read("app/globals.css")
  const layout = read("app/layout.tsx")

  it("is light everywhere: no dark class, no theme-light/theme-dark override layers, white browser bar", () => {
    expect(layout).not.toMatch(/className=\{`dark|"dark /)
    expect(layout).toMatch(/themeColor: "#FFFFFF"/)
    expect(css).toMatch(/:root \{\s*color-scheme: light;/)
    expect(css).not.toMatch(/\.theme-light\s*[,{]/)
    expect(css).toMatch(/@custom-variant dark \(&:where\(\.dark, \.dark \*\)\)/)
  })

  it("the legacy shim is gone: no old colour names, dark islands or decorative loops", () => {
    expect(css).not.toMatch(/--(color-)?(cta|focus|link|mint|cream|brand|mk|gw-(navy|plum|magenta|coral))\b/)
    expect(css).not.toMatch(/\.theme-(dark|light)|\.mk-|gw-(float|sonar|breathe|drift|twinkle|kenburns)|--color-(emerald|amber|rose|red|orange|violet|blue)-\d/)
  })

  it("Direction B palette and the one action colour", () => {
    expect(css).toMatch(/--primary: #1748C4;/)
    expect(css).toMatch(/--foreground: #0A1B3D;/)
    expect(css).toMatch(/--input: #8291AA;/)
  })

  it("retires the green button experiment everywhere", () => {
    expect(css).not.toMatch(/data-cta="B"/)
    expect(layout).not.toMatch(/CTA_COLOR|data-cta|dataset\.cta/)
    expect(Object.keys(EXPERIMENTS)).toEqual(["heroV4"])
    expect(parseVariants("heroV4:A|color:B")).toEqual({ heroV4: "A" })
  })

  it("never shrinks the root font size and neutralises Arabic tracking", () => {
    expect(css).not.toMatch(/font-size: 95\.625%|font-size: 100\.9375%/)
    expect(css).toMatch(/--tracking-tight: 0em;/)
    expect(css).toMatch(/--text-xs: 0\.875rem;/)
  })

  it("loads Noto Sans Arabic, Noto Kufi Arabic and Inter (numbers) via next/font; no Alexandria or Plex", () => {
    expect(layout).toMatch(/Noto_Sans_Arabic/)
    expect(layout).toMatch(/Noto_Kufi_Arabic/)
    expect(layout).toMatch(/Inter\(/)
    expect(layout).not.toMatch(/Alexandria|IBM_Plex/)
    expect(css).toMatch(/--font-num: var\(--font-latin\)/)
  })

  it("prints every revealed section and has the reveal safety net", () => {
    expect(css).toMatch(/\.gw-reveal-done \[data-reveal\]/)
  })
})

describe("primitives", () => {
  it("button: tokens only, Direction B variants, no legacy aliases", () => {
    const src = read("components/ui/button.tsx")
    expect(src).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(buttonVariants()).toMatch(/\bbg-primary\b/)
    expect(src).not.toMatch(/^\s+(navy|accent|soft):/m)
    expect(buttonVariants({ variant: "success" })).toContain("bg-success")
  })

  it("badge: tone recipes from §2.3", () => {
    expect(renderToStaticMarkup(<Badge tone="warning">x</Badge>)).toContain("bg-warning-soft")
    expect(renderToStaticMarkup(<Badge tone="danger">x</Badge>)).toContain("bg-destructive-soft")
    expect(renderToStaticMarkup(<Badge>x</Badge>)).toContain("bg-muted")
  })

  it("no hard-coded dark colours left in components/ui", () => {
    for (const f of ["dialog.tsx", "alert-dialog.tsx", "drawer.tsx", "sheet.tsx", "checkbox.tsx", "switch.tsx", "radio-group.tsx"]) {
      const src = read(`components/ui/${f}`)
      expect(src, f).not.toMatch(/#050506|#3A4E80|gw-magenta|bg-cta|mk-edge/)
    }
  })
})

describe("status mapping (one place)", () => {
  it("maps orders, jobs and leads to §2.3 tones", () => {
    expect(ORDER_STATUS.PENDING_REVIEW.tone).toBe("warning")
    expect(ORDER_STATUS.APPROVED.tone).toBe("success")
    expect(ORDER_STATUS.REJECTED.tone).toBe("danger")
    expect(JOB_STATUS.RUNNING.tone).toBe("live")
    expect(statusTone("مهتم")).toBe("success")
    expect(statusTone("whatever")).toBe("neutral")
    expect(TONE_SOFT.live).toContain("bg-teal-soft")
  })
  it("wait-age chips: neutral < 30m, warning 30–120m, danger > 120m", () => {
    expect(waitTone(10)).toBe("neutral")
    expect(waitTone(45)).toBe("warning")
    expect(waitTone(121)).toBe("danger")
  })
})

describe("brand pieces", () => {
  it("PayMarks shows Vodafone Cash only by default; InstaPay stays off until confirmed", () => {
    expect(enabledPayMethods()).toEqual(["vodafone-cash"])
    expect(enabledPayMethods(["vodafone-cash", "instapay"])).toEqual(["vodafone-cash"])
    expect(enabledPayMethods(["instapay"], { "vodafone-cash": true, instapay: true })).toEqual(["instapay"])
    const html = renderToStaticMarkup(<PayMarks methods={["vodafone-cash", "instapay"]} />)
    expect(html).toContain("فودافون كاش")
    expect(html).not.toMatch(/إنستاباي|InstaPay/)
    expect(html).not.toMatch(/<img|<svg/) // neutral text chips, never an imitated logo
  })

  it("guilloche is decorative, static and small", () => {
    const html = renderToStaticMarkup(<Guilloche />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toMatch(/<animate/)
    expect(html.length).toBeLessThan(12_000)
  })
})

describe("kit: statement, tracker, receipt", () => {
  it("a masked statement line never contains the full phone or name", () => {
    const html = renderToStaticMarkup(<StatementLine name="عيادة د. محمد للأسنان" phone="01012345482" masked locked source="مصدر عام" date="18 ديسمبر" />)
    expect(html).not.toContain("01012345482")
    expect(html).not.toContain("محمد")
    expect(html).toContain("010 •••• ••82")
    expect(html).toContain('dir="ltr"')
    expect(html).toContain("هيتفتح بعد الدفع")
  })

  it("tracker marks the current step and says each state", () => {
    const html = renderToStaticMarkup(
      <Tracker
        steps={[
          { label: "حوّل", state: "done" },
          { label: "ارفع الإيصال", state: "current" },
          { label: "بنراجع", state: "todo" },
        ]}
      />,
    )
    expect(html).toContain('aria-current="step"')
    expect(html).toMatch(/تم: [\s\S]*جاري: [\s\S]*لسه: /)
  })

  it("receipt renders leaders and a tabular total", () => {
    const html = renderToStaticMarkup(
      <Receipt title="إيصال" featured tag="الأنسب">
        <ReceiptRow label="عدد العملاء" value="800" />
        <ReceiptTotal label="الإجمالي" value="799 ج.م" />
      </Receipt>,
    )
    expect(html).toContain("leader")
    expect(html).toContain("text-price")
    expect(html).toContain("security-stripe")
  })
})

describe("kit fixes (WP7)", () => {
  it("BarChart: 30 bars can shrink, most labels hide, the newest stays, and the table sits in a hidden box", () => {
    const data = Array.from({ length: 30 }, (_, i) => ({ label: String(i + 1), value: i }))
    const html = renderToStaticMarkup(<BarChart caption="كل يوم" data={data} />)
    expect(html.match(/flex h-full min-w-0 flex-1/g)).toHaveLength(30)
    expect(html.match(/max-sm:invisible/g)!.length).toBeGreaterThan(15)
    expect(html).toMatch(/<div class="sr-only"><table>/)
    const last = html.slice(html.lastIndexOf('aria-label="30:'), html.indexOf("<table>"))
    expect(last).not.toMatch(/invisible/)
    expect(renderToStaticMarkup(<BarChart caption="أسبوع" data={data.slice(0, 7)} />)).not.toMatch(/invisible/)
  })

  it("native select: the chevron is a real CSS utility, never a url inside a class name", () => {
    expect(nativeSelectClass("md")).toMatch(/\bnative-select\b/)
    expect(nativeSelectClass("md")).not.toMatch(/url\(/)
    expect(read("app/globals.css")).toMatch(/@utility native-select \{\s*appearance: none;\s*background-image: url/)
  })

  it("the total of a receipt is a valid description-list group", () => {
    const html = renderToStaticMarkup(<Receipt title="إيصال"><ReceiptTotal label="الإجمالي" value="799" note="مرة واحدة" /></Receipt>)
    expect(html).toMatch(/<dl[^>]*><div[^>]*><dt[\s\S]*<\/dt><dd[\s\S]*<\/dd><dd[\s\S]*<\/dd><\/div><\/dl>/)
  })
})

describe("consent bar (§5.15)", () => {
  const src = read("components/analytics/analytics-root.tsx")
  it("3 buttons in one row on phones, 44px, tokens only", () => {
    expect(src).toMatch(/grid shrink-0 grid-cols-3/)
    expect(src).toMatch(/GHOST_BTN =\s*"[^"]*\bh-11\b/)
    expect(src).toMatch(/className=\{GHOST_BTN\}>\s*\{CONSENT\.customize\}/)
    expect(src).not.toMatch(/text-link-ink|ring-focus|bg-foreground/)
  })
})
