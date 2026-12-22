import { describe, expect, it } from "vitest"
import { adminUnpaidFollowUpMessage, buyerProofMessage, egpText, maskEgyptMobile, normalizeEgyptMobile, waMeLink } from "@/lib/whatsapp"
import { ageLevel, parseAdminEmails } from "@/server/payments/alerts"
import { reminderStageFor } from "@/server/payments/admin-queue"
import { coverageBand, expandCategoryKeys, maskAnyPhone, maskBusinessName } from "@/server/plans/coverage"
import { deriveDashboardState, planReadyState, type StateInput } from "@/server/dashboard/state"
import { CLIENT_EVENTS, ESSENTIAL_CLIENT_EVENTS, FUNNEL_EVENTS, SERVER_EVENTS, registrationEventId, sanitizeProps } from "@/server/analytics/events"
import { FUNNEL_STEPS, KPI_PAIRS } from "@/server/analytics/report"
import { META_EVENT_MAP, buildRegistrationPayload } from "@/server/analytics/meta"
import { buildEssentialPayload } from "@/lib/client/track"
import { supportConfigSchema, DEFAULT_SUPPORT_CONFIG } from "@/server/config/defaults"

describe("WhatsApp helpers", () => {
  it("normalizes Egyptian mobiles only", () => {
    for (const raw of ["01012345678", "+20 10 1234 5678", "00201012345678", "201012345678", "٠١٠١٢٣٤٥٦٧٨", "010-1234-5678"]) {
      expect(normalizeEgyptMobile(raw), raw).toBe("+201012345678")
    }
    expect(normalizeEgyptMobile("01512345678")).toBe("+201512345678")
    for (const raw of ["0223456789", "19999", "+14155550123", "0101234567", "", null, "abc"]) expect(normalizeEgyptMobile(raw), String(raw)).toBeNull()
  })
  it("builds wa.me links with encoded Arabic text and hides invalid numbers", () => {
    const link = waMeLink("+20 155 874 1895", buyerProofMessage({ reference: "GW-ABC", amountMinor: 79900 }))!
    expect(link.startsWith("https://wa.me/201558741895?text=")).toBe(true)
    const text = decodeURIComponent(link.split("text=")[1])
    expect(text).toContain("GW-ABC")
    expect(text).toContain("799 جنيه")
    expect(waMeLink("")).toBeNull()
    expect(waMeLink(null, "x")).toBeNull()
    expect(waMeLink("+201000000000")).toBe("https://wa.me/201000000000")
    expect(adminUnpaidFollowUpMessage({ reference: "GW-1", amountMinor: 39900, name: "سارة أحمد" })).toContain("أهلًا سارة")
    expect(egpText(149900)).toBe("1,499 جنيه")
  })
  it("masks phones without ever returning the full number", () => {
    expect(maskEgyptMobile("+201012345682")).toBe("010 •••• ••82")
    expect(maskEgyptMobile("01012345682")).toBe("010 •••• ••82")
    expect(maskAnyPhone("EG-HOTLINE:19999")).not.toContain("19999")
    expect(maskAnyPhone(null)).toBeNull()
  })
})

describe("coverage helpers", () => {
  it("bands round down and never overstate", () => {
    expect(coverageBand(0)).toMatchObject({ level: "none", min: 0 })
    expect(coverageBand(12)).toMatchObject({ level: "low", min: 12 })
    expect(coverageBand(50)).toMatchObject({ level: "medium", min: 50 })
    expect(coverageBand(299)).toMatchObject({ level: "medium", min: 250 })
    expect(coverageBand(1234)).toMatchObject({ level: "high", min: 1000 })
    expect(coverageBand(980)).toMatchObject({ level: "high", min: 900 })
    for (const n of [1, 49, 51, 377, 9999, 123456]) expect(coverageBand(n).min).toBeLessThanOrEqual(n)
  })
  it("masks names partially", () => {
    expect(maskBusinessName("مطعم النيل الأزرق")).toMatch(/•••$/)
    expect(maskBusinessName("مطعم النيل الأزرق")).not.toContain("الأزرق")
    expect(maskBusinessName("AB")).toBe("A•••")
    expect(maskBusinessName("")).toBe("•••")
  })
  it("includes sub-types of a parent type", () => {
    const keys = expandCategoryKeys(["restaurants", "not-real"])
    expect(keys).toContain("restaurants")
    expect(keys).toContain("grills")
    expect(keys).not.toContain("not-real")
  })
})

describe("admin queue helpers", () => {
  it("parses ADMIN_EMAILS + settings, de-duplicated", () => {
    expect(parseAdminEmails("A@x.com, b@y.com;bad  c@z.io", ["a@x.com", "d@w.org"])).toEqual(["a@x.com", "b@y.com", "c@z.io", "d@w.org"])
    expect(parseAdminEmails(undefined)).toEqual([])
  })
  it("ages: warn at half the window, late after it (120 min default)", () => {
    expect(ageLevel(10, null)).toBe("ok")
    expect(ageLevel(60, null)).toBe("warn")
    expect(ageLevel(120, null)).toBe("late")
    expect(ageLevel(20, 30)).toBe("warn")
    expect(ageLevel(31, 30)).toBe("late")
  })
  it("reminder stages", () => {
    expect(reminderStageFor(60)).toBeNull()
    expect(reminderStageFor(121)).toBe("2h")
    expect(reminderStageFor(24 * 60 + 1)).toBe("24h")
  })
  it("support settings start empty and reject a garbage WhatsApp number", () => {
    expect(supportConfigSchema.parse(DEFAULT_SUPPORT_CONFIG)).toEqual({ businessWhatsapp: "", supportHoursAr: "", reviewWindowMinutes: null, alertEmails: [], alertWhatsapp: "" })
    expect(supportConfigSchema.safeParse({ ...DEFAULT_SUPPORT_CONFIG, businessWhatsapp: "call me" }).success).toBe(false)
  })
})

describe("dashboard planReady state", () => {
  const plan = { id: "a".repeat(24), status: "READY" as const, label: "مطاعم · الجيزة", types: ["مطاعم"], area: "الجيزة", categoryKeys: ["restaurants"], governorateKey: "giza", cityKey: null, packageKey: "growth", packageName: "Growth", priceMinor: 79900 }
  const base: StateInput = {
    now: new Date(), wallet: { available: 0, ai: 0, research: 0, trialRemaining: 0 }, creditsPerRecord: 1, openOrder: null, resume: null,
    campaigns: [], latestStats: null, packages: [], newCampaignHref: "/dashboard/campaigns/new",
  }
  it("a saved unpaid plan wins over newUser and pendingPayment; resume still wins", () => {
    expect(deriveDashboardState({ ...base, savedPlan: { plan, order: null } })).toMatchObject({ kind: "planReady", href: `/start/continue?plan=${plan.id}&package=growth` })
    const order = { id: "b".repeat(24), reference: "GW-X", status: "PENDING_REVIEW", amountMinor: 79900 }
    expect(deriveDashboardState({ ...base, openOrder: order, savedPlan: { plan, order } })).toMatchObject({ kind: "planReady", order, href: `/dashboard/billing/${order.id}` })
    expect(deriveDashboardState({ ...base, resume: { label: "x", path: "/y" }, savedPlan: { plan, order: null } }).kind).toBe("resume")
    expect(deriveDashboardState(base).kind).toBe("newUser")
    expect(planReadyState({ ...plan, packageKey: null }, null).href).toBe(`/start/continue?plan=${plan.id}`)
  })
})

describe("tracking (Phase 1)", () => {
  it("new server events; essential events are client events; admin funnel steps are valid and drop preview_viewed", () => {
    expect(SERVER_EVENTS.has("lead_status_changed")).toBe(true)
    expect(SERVER_EVENTS.has("whatsapp_opted_in")).toBe(true)
    for (const e of ESSENTIAL_CLIENT_EVENTS) expect(CLIENT_EVENTS.has(e)).toBe(true)
    expect(FUNNEL_STEPS).not.toContain("preview_viewed")
    for (const s of ["strategy_viewed", "package_selected", "lead_status_changed"]) expect(FUNNEL_STEPS).toContain(s)
    for (const s of FUNNEL_STEPS) expect(FUNNEL_EVENTS).toContain(s)
    expect(KPI_PAIRS.map((k) => k.key)).toContain("strategyToRegistration")
    expect(KPI_PAIRS.map((k) => k.key)).not.toContain("previewToRegistration")
  })
  it("Meta CompleteRegistration mapping + payload share the browser event id and only a hashed email", () => {
    expect(META_EVENT_MAP.registration_completed).toBe("CompleteRegistration")
    const p = buildRegistrationPayload({ userId: "u1", email: "A@B.com", at: new Date(0), sourceUrl: "https://x/start/continue" })
    expect(p.data[0]).toMatchObject({ event_name: "CompleteRegistration", event_id: registrationEventId("u1"), action_source: "website" })
    expect(JSON.stringify(p)).not.toContain("A@B.com")
  })
  it("essential payloads carry no identifiers; new props are allowed, PII still dropped", () => {
    const b = buildEssentialPayload("landing_page_view", { placement: "home", email: "x@y.com" }, "/")
    expect(b).toEqual({ events: [{ name: "landing_page_view", path: "/", props: { placement: "home" } }] })
    expect(sanitizeProps({ status: "CONTACTED", first: true, minutesFromProof: 42, phone: "01012345678" })).toEqual({ status: "CONTACTED", first: true, minutesFromProof: 42 })
  })
})

describe("event props: record ids are kept even when they contain long digit runs", () => {
  it("orderId/jobId ObjectIds survive the PII filter; other long digit runs don't", () => {
    expect(sanitizeProps({ orderId: "6b2949a66d34dcabd1464990", jobId: "1234567aaaaaaaaaaaaaaaaa" })).toEqual({ orderId: "6b2949a66d34dcabd1464990", jobId: "1234567aaaaaaaaaaaaaaaaa" })
    expect(sanitizeProps({ orderId: "01012345678", label: "6b2949a66d34dcabd1464990" })).toEqual({})
  })
})
