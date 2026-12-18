import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CLIENT_EVENTS, FUNNEL_EVENTS, SERVER_EVENTS, parseConsent, sanitizeProps, serializeConsent, utmFromAttribution } from "@/server/analytics/events"
import { assignVariants, parseVariants, serializeVariants } from "@/lib/experiments"
import { buildPayload, claimOnce, track } from "@/lib/client/track"
import { buildPurchasePayload, hashEmail, sendMetaPurchase } from "@/server/analytics/meta"
import { parseFunnelQuery } from "@/server/analytics/query"

describe("event vocabulary", () => {
  it("has the 15 spec events + 8 audience-plan events + faq_opened; money/account/campaign events are server-only", () => {
    expect(FUNNEL_EVENTS).toHaveLength(24)
    for (const e of ["registration_completed", "payment_started", "payment_proof_submitted", "payment_approved", "first_campaign_completed", "first_export_completed", "repeat_purchase_completed", "campaign_generation_started"] as const) {
      expect(SERVER_EVENTS.has(e), e).toBe(true)
      expect(CLIENT_EVENTS.has(e), e).toBe(false)
    }
    expect(CLIENT_EVENTS.size + SERVER_EVENTS.size).toBe(24)
    expect(CLIENT_EVENTS.has("faq_opened")).toBe(true)
  })
})

describe("props never carry personal data", () => {
  it("keeps allow-listed short values and drops the rest", () => {
    expect(
      sanitizeProps({
        step: 2, industry: "marketing-agencies", packageKeys: ["starter", "a@b.com", "growth"], placement: "hero",
        email: "x@y.com", phone: "01012345678", name: "شركة النور", label: "تواصل 01012345678", note: "a".repeat(200), nested: { a: 1 },
      }),
    ).toEqual({ step: 2, industry: "marketing-agencies", packageKeys: ["starter", "growth"], placement: "hero" })
    expect(sanitizeProps({ label: "someone@example.com" })).toEqual({})
    expect(sanitizeProps({ label: "+201012345678" })).toEqual({})
    expect(sanitizeProps({ label: "<script>" })).toEqual({})
    expect(sanitizeProps(null)).toEqual({})
    expect(sanitizeProps(["x"])).toEqual({})
  })
})

describe("consent + attribution helpers", () => {
  it("round-trips consent and rejects junk", () => {
    expect(parseConsent(serializeConsent({ analytics: true, marketing: false }))).toEqual({ analytics: true, marketing: false })
    expect(parseConsent("a1m1")).toEqual({ analytics: true, marketing: true })
    expect(parseConsent("yes")).toBeNull()
    expect(parseConsent(undefined)).toBeNull()
  })
  it("first-touch source with click-id and referrer fallbacks", () => {
    expect(utmFromAttribution({ first: { params: { utm_source: "facebook", utm_campaign: "agencies" } } })).toEqual({ source: "facebook", medium: null, campaign: "agencies" })
    expect(utmFromAttribution({ first: { params: { fbclid: "x" } } })?.source).toBe("facebook")
    expect(utmFromAttribution({ first: { params: {}, referrer: "google.com" } })?.source).toBe("google.com")
    expect(utmFromAttribution({ first: { params: {}, referrer: null } })?.source).toBe("direct")
    expect(utmFromAttribution(null)).toBeNull()
  })
})

describe("A/B experiments", () => {
  it("parses only known experiments and arms", () => {
    expect(parseVariants("headline:B|ctaCopy:A")).toEqual({ headline: "B", ctaCopy: "A" })
    expect(parseVariants("headline:Z|evil:A|ctaCopy:B")).toEqual({ ctaCopy: "B" })
    // Retired Oct–Nov 2026 tests (hero/cta) are ignored, so those visitors get fresh arms.
    expect(parseVariants("hero:B|cta:A")).toEqual({})
    expect(parseVariants(undefined)).toEqual({})
  })
  it("keeps existing assignments and fills missing ones", () => {
    expect(assignVariants({ headline: "B", ctaCopy: "A", color: "B" })).toEqual({ variants: { headline: "B", ctaCopy: "A", color: "B" }, changed: false })
    const r = assignVariants({ headline: "B" }, () => 0.99)
    expect(r).toEqual({ variants: { headline: "B", ctaCopy: "B", color: "B" }, changed: true })
    expect(serializeVariants(r.variants)).toBe("headline:B|ctaCopy:B|color:B")
    expect(assignVariants({}, () => 0).variants).toEqual({ headline: "A", ctaCopy: "A", color: "A" })
    // Visitors from before the colour test keep their arms and only get the new one.
    expect(assignVariants({ headline: "A", ctaCopy: "B" }, () => 0).variants).toEqual({ headline: "A", ctaCopy: "B", color: "A" })
  })
  it("assignment is roughly uniform", () => {
    let b = 0
    for (let i = 0; i < 4000; i++) if (assignVariants({}).variants.headline === "B") b++
    expect(b).toBeGreaterThan(1700)
    expect(b).toBeLessThan(2300)
  })
})

describe("browser tracker", () => {
  let cookies: Record<string, string>
  const beacon = vi.fn(() => true)
  const fbq = vi.fn()
  const store = new Map<string, string>()

  beforeEach(() => {
    cookies = {}
    store.clear()
    beacon.mockClear()
    fbq.mockClear()
    const doc = {}
    Object.defineProperty(doc, "cookie", {
      get: () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "),
      set: (v: string) => {
        const [pair, ...attrs] = v.split("; ")
        const [k, val] = pair.split("=")
        if (attrs.some((a) => a === "Max-Age=0")) delete cookies[k]
        else cookies[k] = val
      },
    })
    vi.stubGlobal("document", doc)
    vi.stubGlobal("window", {
      location: { pathname: "/start", protocol: "https:" },
      sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      dispatchEvent: () => true,
      fbq,
    })
    vi.stubGlobal("navigator", { sendBeacon: beacon })
  })
  afterEach(() => vi.unstubAllGlobals())

  it("sends nothing without analytics consent (and no anonymous id is created)", () => {
    expect(track("onboarding_started")).toBe(false)
    expect(beacon).not.toHaveBeenCalled()
    expect(cookies.gw_aid).toBeUndefined()
  })

  it("with analytics consent: one sanitized event per action (once-key)", async () => {
    cookies.gw_consent = "a1m0"
    expect(track("onboarding_step_completed", { step: 1, email: "x@y.com" }, { once: "step:0" })).toBe(true)
    expect(track("onboarding_step_completed", { step: 1 }, { once: "step:0" })).toBe(false)
    expect(beacon).toHaveBeenCalledTimes(1)
    const blob = (beacon.mock.calls[0] as unknown as [string, Blob])[1]
    const body = JSON.parse(await blob.text())
    expect(body.events).toEqual([{ name: "onboarding_step_completed", path: "/start", props: { step: 1 } }])
    expect(body.anonymousId).toMatch(/^[a-f0-9]{32}$/)
    expect(cookies.gw_aid).toBe(body.anonymousId)
    expect(fbq).not.toHaveBeenCalled()
  })

  it("Meta Pixel fires only with marketing consent", () => {
    cookies.gw_consent = "a0m0"
    track("campaign_configured", { industry: "marketing-agencies" })
    expect(fbq).not.toHaveBeenCalled()
    cookies.gw_consent = "a0m1"
    track("campaign_configured", { industry: "marketing-agencies" })
    expect(fbq).toHaveBeenCalledWith("track", "Lead", { industry: "marketing-agencies" }, undefined)
    expect(beacon).not.toHaveBeenCalled()
  })

  it("pure helpers", () => {
    expect(buildPayload("preview_viewed", { count: 50, phone: "0100000000" }, { anonymousId: "abcdefgh", sessionId: null }, "/start/preview")).toEqual({
      anonymousId: "abcdefgh", sessionId: null, events: [{ name: "preview_viewed", path: "/start/preview", props: { count: 50 } }],
    })
    const m = new Map<string, string>()
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    expect(claimOnce(s, "x")).toBe(true)
    expect(claimOnce(s, "x")).toBe(false)
    expect(claimOnce(null, "x")).toBe(true)
  })
})

describe("Meta Conversions API", () => {
  const order = { id: "o1", amountMinor: 59900, currency: "EGP", approvedAt: new Date("2026-10-22T10:00:00Z") }
  afterEach(() => {
    delete process.env.META_PIXEL_ID
    delete process.env.META_CAPI_TOKEN
  })

  it("Purchase payload: hashed email only, shared event id", () => {
    const p = buildPurchasePayload({ orderId: "o1", email: " Buyer@Example.com ", valueMinor: 59900, currency: "EGP", approvedAt: order.approvedAt, fbp: "fb.1.1700000000000.123", sourceUrl: "https://x/dashboard/billing/o1" })
    const json = JSON.stringify(p)
    expect(json).not.toContain("buyer@example.com")
    expect(json).not.toContain("Buyer@Example.com")
    expect(p.data[0]).toMatchObject({ event_name: "Purchase", event_id: "purchase_o1", custom_data: { value: 599, currency: "EGP" }, user_data: { em: [hashEmail("buyer@example.com")], fbp: "fb.1.1700000000000.123" } })
    expect(hashEmail("buyer@example.com")).toMatch(/^[a-f0-9]{64}$/)
  })

  it("is sent only when configured AND the order carries marketing consent", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 200 }))
    expect(await sendMetaPurchase({ ...order, attribution: { consent: { marketing: true } } }, "a@b.c", f as unknown as typeof fetch)).toBe(false)
    process.env.META_PIXEL_ID = "123"
    process.env.META_CAPI_TOKEN = "tok"
    expect(await sendMetaPurchase({ ...order, attribution: { consent: { marketing: false } } }, "a@b.c", f as unknown as typeof fetch)).toBe(false)
    expect(await sendMetaPurchase({ ...order, attribution: null }, "a@b.c", f as unknown as typeof fetch)).toBe(false)
    expect(f).not.toHaveBeenCalled()
    expect(await sendMetaPurchase({ ...order, attribution: { consent: { marketing: true } } }, "a@b.c", f as unknown as typeof fetch)).toBe(true)
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain("/123/events")
    expect(String(init.body)).not.toContain("a@b.c")
  })
})

describe("funnel query", () => {
  it("defaults to the last 30 days inclusive and validates filters", () => {
    const q = parseFunnelQuery(new URLSearchParams(""), new Date("2026-10-22T15:00:00Z"))
    expect(q.from.toISOString()).toBe("2026-09-23T00:00:00.000Z")
    expect(q.to.toISOString()).toBe("2026-10-23T00:00:00.000Z")
    const f = parseFunnelQuery(new URLSearchParams("from=2026-10-01&to=2026-10-02&source=facebook&exp=headline:B"))
    expect(f).toMatchObject({ source: "facebook", experiment: { key: "headline", variant: "B" } })
    expect(f.to.toISOString()).toBe("2026-10-03T00:00:00.000Z")
    expect(parseFunnelQuery(new URLSearchParams("exp=evil:A")).experiment).toBeNull()
  })
})
