import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_AI_CONFIG, DEFAULT_AUDIENCE_CONFIG } from "@/server/config/defaults"
import { applyClarification, claimPlans, createPlan, generatePlan, getPlan, hashAnonToken, newAnonToken, type PlanViewer } from "@/server/plans/service"
import { createUser, resetDb, seed } from "./helpers"

/** Stub of the model endpoint: counts calls, returns whatever `reply` builds. */
function stubModel(reply: (body: { messages: { content: string }[] }) => unknown) {
  const calls: unknown[] = []
  const fetchImpl = (async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body)
    calls.push(body)
    return new Response(JSON.stringify({ model: body.model, usage: { prompt_tokens: 400, completion_tokens: 200 }, choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply(body)) } }] }), { status: 200 })
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}

const GOOD = {
  categoryKeys: ["restaurants", "cafes", "not-a-real-type"],
  searchTerms: ["مطعم", "كافيه", "DROP TABLE users"],
  clarification: "none",
  presentation: {
    headline: "جهزنالك جمهور مناسب في الجيزة",
    summary: "هنركز على المطاعم والكافيهات لأن خدمة إدارة السوشيال ميديا بتناسب الأنشطة اللي بتعتمد على جذب زباين جداد.",
    reasons: ["المطاعم والكافيهات بتستخدم السوشيال ميديا كتير.", "اخترنا الجيزة زي ما حددت."],
    openingMessage: "أهلًا، إحنا بنساعد المطاعم والكافيهات في إدارة صفحاتهم وإعلاناتهم. ينفع نتكلم دقيقتين؟",
  },
}

const answers = { industry: "وكالة تسويق", offer: "إدارة سوشيال ميديا وإعلانات ممولة", categoryKeys: ["restaurants"], governorateKey: "giza", objective: "best_fit" }
const anon = (): PlanViewer => ({ userId: null, anonHash: hashAnonToken(newAnonToken()), ip: `10.0.0.${Math.floor(Math.random() * 200)}` })

describe("audience plans", () => {
  let admin: { id: string; role: string }
  const savedKey = process.env.OPENAI_API_KEY

  beforeEach(async () => {
    await resetDb()
    await seed()
    const a = await createUser({ role: "ADMIN" })
    admin = { id: a.id, role: "ADMIN" }
    process.env.OPENAI_API_KEY = "test-key-not-real"
    await setConfig("ai", { ...DEFAULT_AI_CONFIG, enabled: true }, admin)
    await setConfig("audience", { ...DEFAULT_AUDIENCE_CONFIG, retryCount: 0 }, admin)
  })
  afterEach(() => {
    process.env.OPENAI_API_KEY = savedKey
  })

  it("one AI call per new plan; reopening and re-generating a READY plan never call again", async () => {
    const m = stubModel(() => GOOD)
    const v = anon()
    const draft = await createPlan(v, answers)
    expect(draft.status).toBe("DRAFT")
    expect(draft.presentation).toBeNull()

    const ready = await generatePlan(v, draft.id, { fetchImpl: m.fetchImpl })
    expect(ready.status).toBe("READY")
    expect(m.calls).toHaveLength(1)
    expect(ready.presentation?.headline).toBe(GOOD.presentation.headline)
    // Unknown category and non-taxonomy phrase never reach the stored targeting.
    expect(ready.presentation?.categories.map((c) => c.key)).toEqual(["restaurants", "cafes"])
    const row = await prisma.audiencePlan.findUniqueOrThrow({ where: { id: draft.id } })
    expect(JSON.stringify(row.config)).not.toContain("DROP TABLE")
    expect(row.source).toBe("AI")

    await generatePlan(v, draft.id, { fetchImpl: m.fetchImpl })
    await getPlan(v, draft.id)
    expect(m.calls).toHaveLength(1)

    const usage = await prisma.aiUsageEvent.findMany({ where: { feature: "AUDIENCE_PLAN" } })
    expect(usage).toHaveLength(1)
    expect(usage[0]).toMatchObject({ success: true, inputTokens: 400, outputTokens: 200, cached: false })
  })

  it("the public plan never carries the private config", async () => {
    const m = stubModel(() => GOOD)
    const v = anon()
    const p = await generatePlan(v, (await createPlan(v, answers)).id, { fetchImpl: m.fetchImpl })
    const json = JSON.stringify(p)
    expect(json).not.toContain("searchTerms")
    expect(json).not.toContain("fingerprint")
    expect(json).not.toMatch(/outscraper|google/i)
  })

  it("identical answers from another visitor reuse the shared cache (no call) but stay separately owned", async () => {
    const m = stubModel(() => GOOD)
    const a = anon()
    const b = anon()
    await generatePlan(a, (await createPlan(a, answers)).id, { fetchImpl: m.fetchImpl })
    const pb = await generatePlan(b, (await createPlan(b, answers)).id, { fetchImpl: m.fetchImpl })
    expect(m.calls).toHaveLength(1)
    expect(pb.presentation?.headline).toBe(GOOD.presentation.headline)
    expect((await prisma.audiencePlan.findUniqueOrThrow({ where: { id: pb.id } })).source).toBe("CACHE")
    const cache = await prisma.audienceConfigCache.findMany()
    expect(cache).toHaveLength(1)
    expect(JSON.stringify(cache[0])).not.toMatch(/userId|anonTokenHash/)
    // Cross-owner isolation.
    await expect(getPlan(a, pb.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("parallel requests (double click) make a single call", async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const calls: unknown[] = []
    const slow = (async (_u: string, init: { body: string }) => {
      calls.push(init.body)
      await gate
      return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(GOOD) } }], usage: {} }), { status: 200 })
    }) as unknown as typeof fetch
    const v = anon()
    const id = (await createPlan(v, answers)).id
    const first = generatePlan(v, id, { fetchImpl: slow })
    await new Promise((r) => setTimeout(r, 50))
    const second = await generatePlan(v, id, { fetchImpl: slow })
    expect(second.status).toBe("CONFIGURING")
    release()
    expect((await first).status).toBe("READY")
    expect(calls).toHaveLength(1)
  })

  it("over quota, AI off or model failure → free deterministic plan, never an error", async () => {
    await setConfig("audience", { ...DEFAULT_AUDIENCE_CONFIG, retryCount: 0, maxGenerationsPerIpPerDay: 1 }, admin)
    const m = stubModel(() => GOOD)
    const ip = "10.9.9.9"
    const v1: PlanViewer = { userId: null, anonHash: hashAnonToken(newAnonToken()), ip }
    const v2: PlanViewer = { userId: null, anonHash: hashAnonToken(newAnonToken()), ip }
    await generatePlan(v1, (await createPlan(v1, answers)).id, { fetchImpl: m.fetchImpl })
    const over = await generatePlan(v2, (await createPlan(v2, { ...answers, offer: "تصميم مواقع للمطاعم" })).id, { fetchImpl: m.fetchImpl })
    expect(m.calls).toHaveLength(1)
    expect(over.status).toBe("READY")
    expect(over.presentation?.criteria.length).toBe(3)

    const broken = stubModel(() => ({ nonsense: true }))
    const u = await createUser()
    const vu: PlanViewer = { userId: u.id, anonHash: null, ip: null }
    const fb = await generatePlan(vu, (await createPlan(vu, { ...answers, offer: "برمجة أنظمة حجز" })).id, { fetchImpl: broken.fetchImpl })
    expect(fb.status).toBe("READY")
    expect((await prisma.audiencePlan.findUniqueOrThrow({ where: { id: fb.id } })).source).toBe("FALLBACK")
    expect(await prisma.aiUsageEvent.count({ where: { feature: "AUDIENCE_PLAN", success: false } })).toBe(1)

    await setConfig("ai", { ...DEFAULT_AI_CONFIG, enabled: false }, admin)
    const off = stubModel(() => GOOD)
    const p = await generatePlan(vu, (await createPlan(vu, { ...answers, offer: "تصوير منتجات" })).id, { fetchImpl: off.fetchImpl })
    expect(off.calls).toHaveLength(0)
    expect(p.status).toBe("READY")
  })

  it("model wording that breaks the rules is replaced; its targeting is still used", async () => {
    const m = stubModel(() => ({ ...GOOD, presentation: { ...GOOD.presentation, summary: "المطاعم دي محتاجة خدماتك، ولقيناها على خرائط جوجل" } }))
    const v = anon()
    const p = await generatePlan(v, (await createPlan(v, answers)).id, { fetchImpl: m.fetchImpl })
    expect(p.presentation?.summary).not.toMatch(/محتاجة|خرائط/)
    expect(p.presentation?.categories.map((c) => c.key)).toEqual(["restaurants", "cafes"])
  })

  it("regeneration is capped; clarification is applied without another call", async () => {
    await setConfig("audience", { ...DEFAULT_AUDIENCE_CONFIG, retryCount: 0, maxRegenerationsPerPlan: 1 }, admin)
    const m = stubModel(() => ({ ...GOOD, clarification: "website_preference" }))
    const v = anon()
    const id = (await createPlan(v, answers)).id
    const p = await generatePlan(v, id, { fetchImpl: m.fetchImpl })
    expect(p.presentation?.clarification?.kind).toBe("website_preference")

    const answered = await applyClarification(v, id, "digital_growth")
    expect(answered.objective).toBe("digital_growth")
    expect(answered.presentation?.clarification).toBeNull()
    expect(answered.presentation?.criteria.join(" ")).toMatch(/موقع/)
    expect(m.calls).toHaveLength(1)

    await generatePlan(v, id, { regenerate: true, fetchImpl: m.fetchImpl })
    expect(m.calls).toHaveLength(2)
    await expect(generatePlan(v, id, { regenerate: true, fetchImpl: m.fetchImpl })).rejects.toMatchObject({ code: "LIMIT_REACHED" })
  })

  it("an anonymous plan moves to the account on login and survives logout", async () => {
    const m = stubModel(() => GOOD)
    const v = anon()
    const id = (await generatePlan(v, (await createPlan(v, answers)).id, { fetchImpl: m.fetchImpl })).id
    const u = await createUser()
    expect(await claimPlans(u.id, v.anonHash)).toBe(1)
    // Later session, no cookie: the account still owns it, and reopening is free.
    const later: PlanViewer = { userId: u.id, anonHash: null, ip: null }
    expect((await getPlan(later, id)).status).toBe("READY")
    expect(m.calls).toHaveLength(1)
    await expect(getPlan(v, id)).rejects.toMatchObject({ code: "NOT_FOUND" })
  })
})
