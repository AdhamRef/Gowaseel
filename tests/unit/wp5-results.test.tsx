import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { ResultCard, displayPhone, leadContact, mapsHref, segmentOf, telHref, whatsappHref } from "@/components/dashboard-app/result-card"
import type { ResultRow } from "@/components/dashboard-app/shared"

/** WP5 results: one-tap contact links (+20 normalization) and the mobile statement card. */

const row = (over: Partial<ResultRow> = {}): ResultRow => ({
  resultId: "r1",
  businessUid: "b1",
  name: "مطعم النيل",
  category: "مطاعم",
  area: "المعادي، القاهرة",
  address: null,
  phones: ["01012345678"],
  website: null,
  emails: [],
  socialLinks: [],
  fields: { phone: "AVAILABLE", website: "MISSING", email: "MISSING", address: "MISSING" },
  visibility: "UNLOCKED",
  source: "بيانات أعمال عامة",
  fromCache: false,
  isDemo: false,
  lastCheckedAt: "2026-12-18T10:00:00.000Z",
  freshness: "RECENTLY_CHECKED",
  coverageScore: 60,
  status: "DELIVERED",
  deliveredAt: "2026-12-18T10:00:00.000Z",
  prospectStatus: "NEW",
  insight: null,
  jobId: "j1",
  ...over,
})

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"))

describe("contact links", () => {
  it.each([
    ["01012345678", "+201012345678"],
    ["+201012345678", "+201012345678"],
    ["00201012345678", "+201012345678"],
    ["201012345678", "+201012345678"],
    ["٠١٠١٢٣٤٥٦٧٨", "+201012345678"],
    ["010 1234 5678", "+201012345678"],
    ["+20 15 5874 1895", "+201558741895"],
  ])("Egyptian mobile %s → tel:%s and wa.me/%s", (raw, e164) => {
    expect(telHref(raw)).toBe(`tel:${e164}`)
    expect(whatsappHref(raw)).toBe(`https://wa.me/${e164.slice(1)}`)
  })

  it("mobiles display in one national format; landlines as delivered", () => {
    for (const raw of ["01012345678", "+201012345678", "00201012345678", "٠١٠١٢٣٤٥٦٧٨"]) expect(displayPhone(raw)).toBe("010 1234 5678")
    expect(displayPhone("0223456789")).toBe("0223456789")
  })

  it("landlines get a call link but no WhatsApp", () => {
    expect(telHref("0223456789")).toBe("tel:0223456789")
    expect(whatsappHref("0223456789")).toBeNull()
    expect(telHref("19019")).toBe("tel:19019")
  })

  it("empty or junk numbers give no links", () => {
    expect(telHref("")).toBeNull()
    expect(telHref("abc")).toBeNull()
    expect(whatsappHref(null)).toBeNull()
  })

  it("WhatsApp carries the first message when there is one", () => {
    expect(whatsappHref("01012345678", "أهلًا يا فندم")).toBe(`https://wa.me/201012345678?text=${encodeURIComponent("أهلًا يا فندم")}`)
  })

  it("maps search uses the name and the address (or area)", () => {
    expect(mapsHref({ name: "مطعم النيل", area: "المعادي", address: null })).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("مطعم النيل، المعادي")}`)
    expect(mapsHref({ name: "X", area: "A", address: "9 شارع 9" })).toContain(encodeURIComponent("9 شارع 9"))
  })

  it("prefers the number WhatsApp can reach; preview rows are locked", () => {
    const c = leadContact(row({ phones: ["0223456789", "+20 11 2345 6789"] }))
    expect(c.phone).toBe("+20 11 2345 6789")
    expect(c.whatsapp).toBe("https://wa.me/201123456789")
    const locked = leadContact(row({ visibility: "PREVIEW", fields: { phone: "HIDDEN", website: "MISSING", email: "MISSING", address: "MISSING" }, phones: ["010 •••• ••78"] }))
    expect(locked.locked).toBe(true)
    expect(locked.tel).toBeNull()
    expect(locked.whatsapp).toBeNull()
  })

  it("status segments: SAVED reads as «جديد», NOT_INTERESTED lights none", () => {
    expect(segmentOf("SAVED")).toBe("NEW")
    expect(segmentOf("CONTACTED")).toBe("CONTACTED")
    expect(segmentOf("INTERESTED")).toBe("INTERESTED")
    expect(segmentOf("NOT_INTERESTED")).toBeNull()
  })
})

describe("ResultCard", () => {
  it("renders name, type · area, source, LTR phone, 3 actions and the status control", () => {
    const html = renderToStaticMarkup(<ResultCard row={row()} index={3} />)
    const t = text(html)
    expect(t).toContain("مطعم النيل")
    expect(t).toContain("مطاعم · المعادي، القاهرة")
    expect(t).toContain("بيانات أعمال عامة")
    expect(html).toMatch(/<bdi dir="ltr"[^>]*>010 1234 5678<\/bdi>/)
    const links = hrefs(html)
    expect(links).toContain("tel:+201012345678")
    expect(links).toContain("https://wa.me/201012345678")
    expect(links.some((h) => h.startsWith("https://www.google.com/maps/search/"))).toBe(true)
    for (const label of ["اتصل", "واتساب", "خريطة", "جديد", "اتواصلت", "مهتم"]) expect(t).toContain(label)
    // Each action is at least 44px (h-12 = 48px).
    expect((html.match(/inline-flex h-12 min-w-0 flex-1/g) ?? []).length).toBe(3)
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>جديد/)
  })

  it("preview rows: no contact links, an honest locked note, no status control", () => {
    const html = renderToStaticMarkup(
      <ResultCard row={row({ visibility: "PREVIEW", phones: ["010 •••• ••78"], fields: { phone: "HIDDEN", website: "MISSING", email: "MISSING", address: "MISSING" } })} onUnlock={() => {}} />,
    )
    expect(hrefs(html).filter((h) => h.startsWith("tel:") || h.includes("wa.me"))).toHaveLength(0)
    expect(text(html)).toContain("بيانات التواصل مخفية في المعاينة")
    expect(html).not.toContain('role="radiogroup"')
  })

  it("demo rows never offer a real call or WhatsApp", () => {
    const html = renderToStaticMarkup(<ResultCard row={row({ isDemo: true })} />)
    expect(hrefs(html).filter((h) => h.startsWith("tel:") || h.includes("wa.me"))).toHaveLength(0)
    expect(text(html)).toContain("تجريبي")
  })

  it("landline: call works, WhatsApp is disabled", () => {
    const html = renderToStaticMarkup(<ResultCard row={row({ phones: ["0223456789"] })} />)
    expect(hrefs(html)).toContain("tel:0223456789")
    expect(hrefs(html).some((h) => h.includes("wa.me"))).toBe(false)
    expect(html).toMatch(/aria-disabled="true" title="الرقم مش موبايل"/)
  })
})
