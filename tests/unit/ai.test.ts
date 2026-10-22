import { afterEach, describe, expect, it } from "vitest"
import { batchOutputSchema, checkGuardrails, leadInsightSchema, type LeadInsightOutput } from "@/server/ai/schema"
import { allowedUrls, buildUserMessage, insightFingerprint, type LeadInput, type ProfileInput } from "@/server/ai/prompt"
import { AiError, aiCost, callOpportunityModel } from "@/server/ai/client"
import { extractPageFacts, findContactPage } from "@/server/ai/research"
import { mockInsight } from "@/server/ai/mock"
import { DEFAULT_AI_CONFIG } from "@/server/config/defaults"
import { resolveIdentity, type IdentityCandidate } from "@/server/discovery/identity"

const cctv: ProfileInput = {
  businessName: "عين أمان", industry: "أنظمة أمان", description: null, services: ["تركيب كاميرات مراقبة"],
  offer: "تركيب كاميرات مراقبة CCTV", idealCustomers: "محلات الإلكترونيات", notes: null,
}
const agency: ProfileInput = { ...cctv, businessName: "بوست", industry: "تسويق", services: ["إدارة سوشيال ميديا"], offer: "إدارة صفحات السوشيال ميديا للمطاعم" }

const lead: LeadInput = {
  ref: "L1", name: "الأمل للإلكترونيات", category: "محلات إلكترونيات", location: "الدقي، الجيزة", address: "شارع التحرير",
  website: "https://alamal-electronics.com", socialLinks: ["https://facebook.com/alamal"], hasPhone: true, hasEmail: false,
  source: "yellowpages_eg", research: [],
}

const good: LeadInsightOutput = {
  leadRef: "L1",
  opportunityAngle: "محلات الإلكترونيات بتتعامل عادةً مع بضاعة غالية، فحلول مراقبة المخزن ونقطة البيع ممكن تكون عرض مناسب.",
  relevanceReason: "النشاط بيعرض أجهزة عالية القيمة، وده غالبًا بيخلي المراقبة مهمة للمحل.",
  suggestedService: "تركيب كاميرات مراقبة CCTV",
  conversationAngle: "اسأل هل نظام المراقبة الحالي مغطي المخزن ومنطقة البيع.",
  whatsappMessage: "أهلاً، معاك عين أمان، إحنا متخصصين في أنظمة المراقبة لمحلات الإلكترونيات. ممكن أعرف هل نظام المراقبة عندكم مغطي المخزن؟",
  emailSubject: "أنظمة مراقبة لمحلات الإلكترونيات",
  emailOpening: null,
  evidence: [
    { claim: "التصنيف: محلات إلكترونيات", sourceUrl: null, evidenceType: "OBSERVED" },
    { claim: "محلات الإلكترونيات غالبًا عندها مخزون عالي القيمة", sourceUrl: null, evidenceType: "INDUSTRY_INFERENCE" },
  ],
  limitations: [],
  insufficientEvidence: false,
}

describe("AI output schema", () => {
  it("accepts a valid batch", () => {
    expect(batchOutputSchema.safeParse({ leads: [good] }).success).toBe(true)
  })
  it("rejects missing fields, empty evidence and unknown evidence types", () => {
    const { whatsappMessage: _w, ...noMsg } = good
    expect(leadInsightSchema.safeParse(noMsg).success).toBe(false)
    expect(leadInsightSchema.safeParse({ ...good, evidence: [] }).success).toBe(false)
    expect(leadInsightSchema.safeParse({ ...good, evidence: [{ claim: "x y z", sourceUrl: null, evidenceType: "GUESS" }] }).success).toBe(false)
  })
  it("rejects over-long output", () => {
    expect(leadInsightSchema.safeParse({ ...good, whatsappMessage: "ا".repeat(800) }).success).toBe(false)
  })
})

describe("AI guardrails", () => {
  const ctx = { allowedUrls: allowedUrls(lead), researched: false }
  it("passes an honest industry-level suggestion", () => {
    expect(checkGuardrails(good, ctx).ok).toBe(true)
  })
  it.each([
    ["المحل ده عنده مشكلة سرقة ومحتاج كاميرات بشكل عاجل.", "invented problem / urgency"],
    ["الشركة عايزة تشتري نظام جديد.", "purchase intent (feminine)"],
    ["هما ناويين يتعاقدوا قريب.", "purchase intent (plural)"],
    ["العميل مهتم بشراء كاميرات.", "purchase intent (بشراء)"],
    ["الصفحة عندها 12 ألف متابع.", "social stats"],
    ["عندهم 40 موظف.", "employee count"],
    ["لاحظنا صفحتكم على فيسبوك.", "fake research"],
  ])("blocks: %s (%s)", (sentence) => {
    expect(checkGuardrails({ ...good, opportunityAngle: sentence }, ctx).ok).toBe(false)
  })
  it("drops source URLs that were never supplied", () => {
    const out = checkGuardrails({ ...good, evidence: [{ claim: "موقعهم بيعرض كاميرات", sourceUrl: "https://invented.example/page", evidenceType: "OBSERVED" }] }, ctx)
    expect(out.sanitized.evidence[0].sourceUrl).toBeNull()
    const kept = checkGuardrails({ ...good, evidence: [{ claim: "موقعهم بيعرض أجهزة", sourceUrl: "https://www.alamal-electronics.com/", evidenceType: "OBSERVED" }] }, ctx)
    expect(kept.sanitized.evidence[0].sourceUrl).toBe("https://www.alamal-electronics.com/")
  })
  it("adds a limitation when the suggestion is pure inference", () => {
    const out = checkGuardrails({ ...good, evidence: [good.evidence[1]] }, ctx)
    expect(out.sanitized.limitations.length).toBeGreaterThan(0)
  })
})

describe("insight fingerprint (customer/offer scoped cache)", () => {
  it("differs across customers, offers and models; stable otherwise", () => {
    const a = insightFingerprint("u1", "m", cctv, lead)
    expect(insightFingerprint("u1", "m", cctv, lead)).toBe(a)
    expect(insightFingerprint("u2", "m", cctv, lead)).not.toBe(a)
    expect(insightFingerprint("u1", "m", agency, lead)).not.toBe(a)
    expect(insightFingerprint("u1", "m", { ...cctv, offer: "أجهزة إنذار" }, lead)).not.toBe(a)
    expect(insightFingerprint("u1", "other", cctv, lead)).not.toBe(a)
  })
})

describe("prompt payload", () => {
  it("never sends phone numbers or emails, only availability flags", () => {
    const msg = buildUserMessage(cctv, [lead])
    expect(msg).toContain("hasPublicPhone")
    expect(msg).not.toMatch(/\+20\d{9,10}/)
    expect(JSON.parse(msg).leads[0].leadRef).toBe("L1")
  })
})

describe("OpenAI client", () => {
  const orig = process.env.OPENAI_API_KEY
  afterEach(() => {
    process.env.OPENAI_API_KEY = orig
  })
  const call = (impl: typeof fetch) => callOpportunityModel({ cfg: DEFAULT_AI_CONFIG, system: "s", user: "u", maxOutputTokens: 100, fetchImpl: impl })
  const ok = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

  it("fails fast without a key (no request made)", async () => {
    delete process.env.OPENAI_API_KEY
    let called = false
    await expect(call((async () => { called = true; return new Response("{}") }) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "NOT_CONFIGURED" })
    expect(called).toBe(false)
  })
  it("parses content and usage", async () => {
    process.env.OPENAI_API_KEY = "sk-test"
    const r = await call(ok({ model: "m1", usage: { prompt_tokens: 1000, completion_tokens: 200 }, choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ leads: [good] }) } }] }))
    expect(r.inputTokens).toBe(1000)
    expect(batchOutputSchema.safeParse(r.json).success).toBe(true)
  })
  it("maps HTTP errors to retryable / fatal kinds", async () => {
    process.env.OPENAI_API_KEY = "sk-test"
    const fail = (impl: typeof fetch) => call(impl).then(() => { throw new Error("expected failure") }, (e: AiError) => e)
    const e401 = await fail(ok({}, 401))
    expect(e401.kind).toBe("AUTH")
    expect(e401.fatal).toBe(true)
    const e429 = await fail(ok({}, 429))
    expect(e429.retryable).toBe(true)
    const trunc = await fail(ok({ choices: [{ finish_reason: "length", message: { content: "{" } }] }))
    expect(trunc.kind).toBe("BAD_OUTPUT")
  })
  it("computes cost from configured prices", () => {
    const c = aiCost({ ...DEFAULT_AI_CONFIG, inputPricePer1MUsd: 1, outputPricePer1MUsd: 4, usdToEgp: 50 }, 1_000_000, 500_000)
    expect(c.usd).toBeCloseTo(3)
    expect(c.egp).toBeCloseTo(150)
  })
})

describe("deep research extraction", () => {
  const html = `<html><head><title>Al Amal Electronics | Cameras &amp; Phones</title><meta name="description" content="بيع الموبايلات والإكسسوارات"></head>
    <body><h1>أحدث الموبايلات</h1><h2>صيانة</h2><a href="/contact-us">تواصل معانا</a><a href="https://other.com/contact">x</a></body></html>`
  it("extracts title, description and headings", () => {
    const f = extractPageFacts(html, "https://alamal.com")
    expect(f.title).toBe("Al Amal Electronics | Cameras & Phones")
    expect(f.description).toBe("بيع الموبايلات والإكسسوارات")
    expect(f.snippets).toEqual(["أحدث الموبايلات", "صيانة"])
  })
  it("only follows a same-origin contact page", () => {
    expect(findContactPage(html, "https://alamal.com")).toBe("https://alamal.com/contact-us")
    expect(findContactPage(`<a href="https://other.com/contact">contact</a>`, "https://alamal.com")).toBeNull()
  })
})

describe("mock insight (demo only)", () => {
  it("is visibly labelled as a test and passes schema", () => {
    const m = mockInsight(cctv, lead)
    expect(leadInsightSchema.safeParse(m).success).toBe(true)
    expect(m.opportunityAngle).toContain("تجريبي")
  })
})

describe("Scenario E — same business from two providers", () => {
  // Existing record from Outscraper (with coordinates); incoming from Yellow Pages (no coords/district).
  const existing: IdentityCandidate = {
    id: "os1", displayName: "الأمل للإلكترونيات", categoryKey: null, governorateKey: "giza", cityKey: "giza-city",
    districtKey: "dokki", lat: 30.04, lng: 31.21, phones: ["+201001112223"], domain: null,
  }
  it("same name + shared phone without location → review candidate (not delivered twice)", () => {
    const d = resolveIdentity({ ...existing, districtKey: null, lat: null, lng: null }, [existing])
    expect(d.action).toBe("NEW_WITH_REVIEW")
  })
  it("same brand in a different district stays a distinct branch", () => {
    const d = resolveIdentity({ ...existing, districtKey: "mohandessin", lat: null, lng: null }, [existing])
    expect(d.action).toBe("NEW")
  })
})
