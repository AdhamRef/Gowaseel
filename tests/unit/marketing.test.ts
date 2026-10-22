import { describe, expect, it } from "vitest"
import { mergeAttribution, parseAttribution, parseUtm, referrerHost, serializeAttribution } from "@/lib/public/utm"
import { builderUrl, continueUrl, makeDraft, normalizeDraft, DRAFT_TTL_DAYS } from "@/lib/client/campaign-draft"
import { buildIllustration } from "@/lib/public/illustration"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { INDUSTRIES } from "@/content/copy"

describe("UTM attribution", () => {
  it("parses only marketing params and sanitises values", () => {
    expect(parseUtm("?utm_source=facebook&utm_campaign=agencies<script>&foo=bar")).toEqual({ utm_source: "facebook", utm_campaign: "agenciesscript" })
    expect(parseUtm("?foo=bar")).toBeNull()
  })
  it("keeps first touch, updates last touch only on meaningful visits", () => {
    const t0 = new Date("2026-10-01T00:00:00Z")
    const a = mergeAttribution(null, { params: { utm_source: "facebook" }, landing: "/for/marketing-agencies", referrer: null, at: t0 })!
    expect(a.first.params.utm_source).toBe("facebook")
    // Internal navigation: unchanged.
    expect(mergeAttribution(a, { params: null, landing: "/pricing", referrer: null, at: new Date() })).toBe(a)
    // New campaign: last touch changes, first stays.
    const b = mergeAttribution(a, { params: { utm_source: "google" }, landing: "/", referrer: null, at: new Date("2026-10-05T00:00:00Z") })!
    expect(b.first.params.utm_source).toBe("facebook")
    expect(b.last.params.utm_source).toBe("google")
    expect(parseAttribution(serializeAttribution(b))).toEqual(b)
    expect(parseAttribution("garbage")).toBeNull()
  })
  it("ignores same-site referrers", () => {
    expect(referrerHost("https://gowasel.com/pricing", "gowasel.com")).toBeNull()
    expect(referrerHost("https://l.facebook.com/x", "gowasel.com")).toBe("l.facebook.com")
  })
})

describe("campaign draft hand-off", () => {
  const d = makeDraft({ industry: "marketing-agencies", offer: "إدارة صفحات", categoryKey: "restaurants", keywords: null, governorateKey: "giza", cityKey: null, source: "home" })
  it("round-trips and expires", () => {
    expect(normalizeDraft(JSON.parse(JSON.stringify(d)))).toEqual(d)
    const old = new Date(Date.parse(d.updatedAt) + (DRAFT_TTL_DAYS + 1) * 86400_000)
    expect(normalizeDraft(d, old)).toBeNull()
    expect(normalizeDraft({ ...d, v: 99 })).toBeNull()
  })
  it("builds a builder URL the server prefill understands (offer preserved)", () => {
    const url = builderUrl(d)
    const sp = Object.fromEntries(new URL(url, "http://x").searchParams)
    const p = parseCampaignPrefill(sp)
    expect(p).toMatchObject({ intent: "BUSINESS", mode: "AI_PROSPECTING", offer: "إدارة صفحات", categoryKey: "restaurants", governorateKey: "giza", requirePhone: true, prefilled: true })
  })
  it("sends signed-out visitors through signup, then /start/continue applies the draft", () => {
    expect(continueUrl(d, true)).toBe("/start/continue")
    expect(continueUrl(d, false)).toBe("/auth/signup?callbackUrl=%2Fstart%2Fcontinue")
  })
  it("prefill collapses whitespace but keeps letters", () => {
    expect(parseCampaignPrefill({ offer: "  SEO   services  " }).offer).toBe("SEO services")
  })
})

describe("illustrative example", () => {
  it("uses the exact industry example when answers match", () => {
    const i = INDUSTRIES[0]
    const e = buildIllustration({ offer: i.example.offer, categoryKey: i.example.targetCategoryKey, keywords: i.example.targetKeywords, governorateKey: i.example.governorateKey })
    expect(e.opener).toBe(i.example.opener)
    expect(e.industry?.slug).toBe(i.slug)
  })
  it("builds an honest generic example from any answers", () => {
    const e = buildIllustration({ offer: "صيانة تكييفات", categoryKey: "hotels", keywords: null, governorateKey: "red-sea" })
    expect(e.company).toContain("فنادق")
    expect(e.opener).toContain("صيانة تكييفات")
    expect(e.relevance).toContain("استنتاج عام")
    // No invented numbers (counts, phones, ratings).
    expect([e.company, e.relevance, e.opportunity, e.opener].join(" ")).not.toMatch(/[0-9٠-٩]/)
  })
  it("falls back to keywords for the target", () => {
    expect(buildIllustration({ offer: "x", categoryKey: null, keywords: "محلات إلكترونيات", governorateKey: null }).targetLabel).toBe("محلات إلكترونيات")
  })
})
