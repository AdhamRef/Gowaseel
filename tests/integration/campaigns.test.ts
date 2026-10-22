import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_AI_CONFIG } from "@/server/config/defaults"
import { createSearchJob, getOwnedJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { processAiPhase } from "@/server/ai/engine"
import { editInsightMessages, listJobResults, setProspectStatus } from "@/server/search/results"
import { createProfile, getOwnedProfile } from "@/server/profiles/service"
import { grantCredits, reconcileWallet } from "@/server/credits/wallet"
import { createExport } from "@/server/exports/build"
import { getObject } from "@/server/storage"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const noSleep = async () => {}

const CCTV = { businessName: "عين أمان", industry: "أنظمة أمان", services: ["تركيب كاميرات مراقبة"], mainOffer: "تركيب كاميرات مراقبة CCTV للمحلات" }
const AGENCY = { businessName: "بوست", industry: "تسويق رقمي", services: ["إدارة سوشيال ميديا"], mainOffer: "إدارة صفحات السوشيال ميديا للمطاعم" }

/** Mocked OpenAI Chat Completions: answers every leadRef with valid output that echoes the offer. */
function mockOpenAi(mode: "ok" | "fail" = "ok") {
  const calls: { offer: string; refs: string[] }[] = []
  const impl = (async (_url: string, init?: RequestInit) => {
    const req = JSON.parse(String(init?.body))
    const payload = JSON.parse(req.messages[1].content)
    calls.push({ offer: payload.seller.offerToPromote, refs: payload.leads.map((l: { leadRef: string }) => l.leadRef) })
    if (mode === "fail") return new Response("{}", { status: 500 })
    const leads = payload.leads.map((l: { leadRef: string; category: string | null }) => ({
      leadRef: l.leadRef,
      opportunityAngle: `النشاط ده ممكن يستفيد من ${payload.seller.offerToPromote} حسب طبيعة شغله.`,
      relevanceReason: "الأنشطة من النوع ده غالبًا بتهتم بالخدمة دي بشكل عام.",
      suggestedService: payload.seller.offerToPromote,
      conversationAngle: "ابدأ بسؤال عن الوضع الحالي عندهم.",
      whatsappMessage: `أهلاً، معاك ${payload.seller.businessName}. إحنا بنقدم ${payload.seller.offerToPromote}، تحب أبعتلك تفاصيل؟`,
      emailSubject: null,
      emailOpening: null,
      evidence: [{ claim: `التصنيف: ${l.category ?? "غير معروف"}`, sourceUrl: null, evidenceType: "OBSERVED" }],
      limitations: [],
      insufficientEvidence: false,
    }))
    return new Response(
      JSON.stringify({ model: "test-model", usage: { prompt_tokens: 1200, completion_tokens: 600 }, choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ leads }) } }] }),
      { status: 200 },
    )
  }) as unknown as typeof fetch
  return { impl, calls }
}

async function aiUser(opts: { credits?: number; ai?: number } = {}) {
  const u = await createUser({ credits: opts.credits ?? 100 })
  if (opts.ai) await grantCredits({ userId: u.id, unit: "AI_INSIGHT", amount: opts.ai, type: "PURCHASE", idempotencyKey: `seed-ai:${u.id}` })
  return u
}

const wallet = (userId: string) => prisma.wallet.findUniqueOrThrow({ where: { userId } })
const origKey = process.env.OPENAI_API_KEY

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
  process.env.OPENAI_API_KEY = "sk-test-not-real"
  const admin = await createUser({ role: "ADMIN" })
  await setConfig("ai", { ...DEFAULT_AI_CONFIG, enabled: true, batchSize: 3, retryCount: 1 }, { id: admin.id, role: "ADMIN" }, "test")
})
afterEach(() => {
  process.env.OPENAI_API_KEY = origKey
})

async function runCampaign(userId: string, profileId: string, count: number, fetchImpl: typeof fetch) {
  behaviors.mock.pages = [Array.from({ length: count }, () => biz())]
  const job = await createSearchJob(userId, { ...Q, requestedCount: count }, key(), { productMode: "AI_PROSPECTING", businessProfileId: profileId })
  await processSearchJob(job.id, { workerId: "t", sleep: noSleep })
  await processAiPhase(job.id, { fetchImpl, sleep: noSleep })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })
}

describe("AI prospecting campaign lifecycle", () => {
  it("Scenario A: delivers leads + insights, charges exactly what was delivered (batched)", async () => {
    const u = await aiUser({ credits: 100, ai: 50 })
    const p = await createProfile(u.id, CCTV)
    const ai = mockOpenAi()
    const job = await runCampaign(u.id, p.id, 7, ai.impl)

    expect(job).toMatchObject({ status: "COMPLETED", fulfilledCount: 7, actualCharged: 7, aiStatus: "COMPLETED", aiDelivered: 7, aiCharged: 7, aiReleased: 0 })
    expect(ai.calls.map((c) => c.refs.length)).toEqual([3, 3, 1]) // batches of 3
    const w = await wallet(u.id)
    expect([w.availableCredits, w.reservedCredits, w.aiAvailable, w.aiReserved]).toEqual([93, 0, 43, 0])
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
    expect(await prisma.aiUsageEvent.count({ where: { searchJobId: job.id, success: true } })).toBe(3)

    const page = await listJobResults(u.id, job.id, {})
    expect(page.items.every((r) => r.insight?.whatsappMessage.includes("كاميرات"))).toBe(true)

    // Re-running the AI phase is a no-op (settled exactly once).
    await processAiPhase(job.id, { fetchImpl: ai.impl, sleep: noSleep })
    expect(ai.calls.length).toBe(3)
    expect((await wallet(u.id)).aiAvailable).toBe(43)

    // Export carries the AI columns.
    const exp = await createExport(u.id, { jobId: job.id }, "CSV")
    const csv = (await getObject(exp.storageKey!)).toString("utf8")
    expect(csv).toContain("الفرصة المقترحة")
    expect(csv).toContain("تركيب كاميرات مراقبة CCTV للمحلات")
  })

  it("Scenario B: a marketing agency gets marketing suggestions, never the CCTV ones", async () => {
    const a = await aiUser({ credits: 50, ai: 20 })
    const b = await aiUser({ credits: 50, ai: 20 })
    const cctv = await createProfile(a.id, CCTV)
    const agency = await createProfile(b.id, AGENCY)
    const aiA = mockOpenAi()
    const aiB = mockOpenAi()
    const ja = await runCampaign(a.id, cctv.id, 3, aiA.impl)
    const jb = await runCampaign(b.id, agency.id, 3, aiB.impl)
    expect(aiB.calls.every((c) => c.offer === AGENCY.mainOffer)).toBe(true)
    const ib = await prisma.opportunityInsight.findMany({ where: { searchJobId: jb.id } })
    const ia = await prisma.opportunityInsight.findMany({ where: { searchJobId: ja.id } })
    expect(ib).toHaveLength(3)
    expect(ib.every((i) => i.businessProfileId === agency.id && i.userId === b.id && i.suggestedService === AGENCY.mainOffer && !i.fromCache)).toBe(true)
    expect(ib.some((i) => ia.some((x) => x.fingerprint === i.fingerprint))).toBe(false)
  })

  it("Scenario F: AI outage keeps scraped results and releases every AI unit", async () => {
    const u = await aiUser({ credits: 100, ai: 10 })
    const p = await createProfile(u.id, CCTV)
    const ai = mockOpenAi("fail")
    const job = await runCampaign(u.id, p.id, 5, ai.impl)
    expect(job).toMatchObject({ status: "COMPLETED", fulfilledCount: 5, actualCharged: 5, aiStatus: "FAILED", aiDelivered: 0, aiCharged: 0, aiReleased: 5 })
    expect(await prisma.searchResult.count({ where: { searchJobId: job.id } })).toBe(5)
    const w = await wallet(u.id)
    expect([w.availableCredits, w.aiAvailable, w.aiReserved]).toEqual([95, 10, 0])
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
    // Retried once then stopped — no request storm.
    expect(ai.calls.length).toBe(2)
  })

  it("Scenario D: without an AI key, AI campaigns are refused up front and Basic still works", async () => {
    delete process.env.OPENAI_API_KEY
    const u = await aiUser({ credits: 20, ai: 10 })
    const p = await createProfile(u.id, CCTV)
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 3 }, key(), { productMode: "AI_PROSPECTING", businessProfileId: p.id })).rejects.toMatchObject({ code: "AI_UNAVAILABLE" })
    behaviors.mock.pages = [[biz(), biz(), biz()]]
    const basic = await createSearchJob(u.id, { ...Q, requestedCount: 3 }, key(), { productMode: "BASIC" })
    await processSearchJob(basic.id, { workerId: "t", sleep: noSleep })
    expect(await prisma.searchJob.findUniqueOrThrow({ where: { id: basic.id } })).toMatchObject({ status: "COMPLETED", fulfilledCount: 3 })
    expect((await wallet(u.id)).aiAvailable).toBe(10)
  })

  it("Scenario I: package limits are enforced server-side (AI allowance)", async () => {
    const u = await aiUser({ credits: 100, ai: 5 })
    const p = await createProfile(u.id, CCTV)
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 6 }, key(), { productMode: "AI_PROSPECTING", businessProfileId: p.id })).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
    // All-or-nothing: no job and no lead reservation left behind.
    expect(await prisma.searchJob.count({ where: { userId: u.id } })).toBe(0)
    const w = await wallet(u.id)
    expect([w.availableCredits, w.reservedCredits, w.aiAvailable]).toEqual([100, 0, 5])
  })

  it("Scenario E: a probable duplicate from another source is not delivered twice in a campaign", async () => {
    const u = await aiUser({ credits: 20 })
    const a = biz({ name: "الأمل للإلكترونيات", phones: ["01012345678"] })
    // Same business from a second listing: no coordinates, different external id.
    const b = biz({ name: "الأمل للإلكترونيات", phones: ["01012345678"], lat: null, lng: null })
    behaviors.mock.pages = [[a, b, biz(), biz()]]
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 4 }, key())
    await processSearchJob(job.id, { workerId: "t", sleep: noSleep })
    const done = await prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })
    expect(done.fulfilledCount).toBe(3)
    expect(done.actualCharged).toBe(3)
    const names = (await listJobResults(u.id, job.id, {})).items.map((r) => r.name)
    expect(names.filter((n) => n === "الأمل للإلكترونيات")).toHaveLength(1)
    // Kept as two records + a review candidate (never auto-merged).
    expect(await prisma.businessMergeCandidate.count()).toBe(1)
  })

  it("Scenario H: a disabled provider is not used by new jobs nor by jobs queued before it was disabled", async () => {
    await installMockProvider("mock2")
    await usePrimary("mock", ["mock2"])
    const u = await aiUser({ credits: 20 })
    behaviors.mock.pages = [[biz()]]
    behaviors.mock2.pages = [[biz(), biz()]]
    const queued = await createSearchJob(u.id, { ...Q, requestedCount: 3 }, key())
    await prisma.sourceProvider.update({ where: { key: "mock2" }, data: { enabled: false } })
    await processSearchJob(queued.id, { workerId: "t", sleep: noSleep })
    expect(behaviors.mock2.calls).toBe(0)
    expect(await prisma.searchJob.findUniqueOrThrow({ where: { id: queued.id } })).toMatchObject({ fulfilledCount: 1, actualCharged: 1, releasedCredits: 2 })
    const fresh = await createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())
    expect((fresh.providerSnapshot as { chain: { key: string }[] }).chain.map((c) => c.key)).not.toContain("mock2")
  })

  it("Scenario J: another customer cannot read or modify a campaign, its leads or profile", async () => {
    const owner = await aiUser({ credits: 20, ai: 10 })
    const intruder = await aiUser({ credits: 20, ai: 10 })
    const p = await createProfile(owner.id, CCTV)
    const job = await runCampaign(owner.id, p.id, 2, mockOpenAi().impl)
    const r = await prisma.searchResult.findFirstOrThrow({ where: { searchJobId: job.id } })

    await expect(getOwnedJob(intruder.id, job.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(listJobResults(intruder.id, job.id, {})).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(setProspectStatus(intruder.id, r.id, "CONTACTED")).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(editInsightMessages(intruder.id, r.id, { whatsapp: "hijack" })).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(getOwnedProfile(intruder.id, p.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(createSearchJob(intruder.id, { ...Q, requestedCount: 1 }, key(), { productMode: "AI_PROSPECTING", businessProfileId: p.id })).rejects.toMatchObject({ code: "NOT_FOUND" })

    // The owner can.
    await setProspectStatus(owner.id, r.id, "INTERESTED")
    const edited = await editInsightMessages(owner.id, r.id, { whatsapp: "رسالتي أنا" })
    expect(edited.whatsappMessage).toBe("رسالتي أنا")
    expect((await prisma.searchResult.findUniqueOrThrow({ where: { id: r.id } })).prospectStatus).toBe("INTERESTED")
  })
})
