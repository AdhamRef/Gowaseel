import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/server/db"
import { createSearchJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { createExport, getExportDownload } from "@/server/exports/build"
import { getObject, verifyLocalToken } from "@/server/storage"
import { addListItems, createList, getListWithItems } from "@/server/lists"
import { getCourseOverview, getLessonForUser, setLessonProgress, DEFAULT_COURSE_SLUG } from "@/server/course/service"
import { runRetentionSweep } from "@/server/retention"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

// Route-level auth: control the session NextAuth returns.
const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }))
vi.mock("next-auth", async (orig) => ({ ...(await orig<typeof import("next-auth")>()), getServerSession: vi.fn(async () => session.current) }))

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
  session.current = null
})

async function jobWithResults(userId: string, items = [biz(), biz({ name: "=HYPERLINK(\"http://evil\")" })]) {
  behaviors.mock.pages = [items]
  const job = await createSearchJob(userId, { ...Q, requestedCount: items.length }, key())
  await processSearchJob(job.id, { workerId: "t", sleep: async () => {} })
  return job
}

describe("exports", () => {
  it("export contains only the owner's unlocked rows, escapes formulas, and is owner-only", async () => {
    const a = await createUser({ credits: 10 })
    const b = await createUser({ credits: 10 })
    const job = await jobWithResults(a.id)
    const exp = await createExport(a.id, { jobId: job.id }, "CSV")
    expect(exp.rowCount).toBe(2)
    const csv = (await getObject(exp.storageKey!)).toString("utf8")
    expect(csv).toContain("'=HYPERLINK")
    expect(csv).not.toMatch(/(^|,)=HYPERLINK/m)
    await expect(createExport(b.id, { jobId: job.id }, "CSV")).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(getExportDownload(b.id, exp.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    const { url } = await getExportDownload(a.id, exp.id)
    expect(verifyLocalToken(new URL(url).searchParams)?.key).toBe(exp.storageKey)
    const tampered = new URL(url)
    tampered.searchParams.set("k", "exports/other.csv")
    expect(verifyLocalToken(tampered.searchParams)).toBeNull()
  })

  it("excludes records whose source forbids export and expires files", async () => {
    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { permittedUses: ["DISPLAY"] } })
    const a = await createUser({ credits: 10 })
    const job = await jobWithResults(a.id)
    const exp = await createExport(a.id, { jobId: job.id }, "XLSX")
    expect(exp).toMatchObject({ rowCount: 0, excludedCount: 2 })
    await prisma.exportJob.update({ where: { id: exp.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    await expect(getExportDownload(a.id, exp.id)).rejects.toMatchObject({ code: "EXPIRED" })
    await runRetentionSweep()
    expect((await prisma.exportJob.findUniqueOrThrow({ where: { id: exp.id } })).status).toBe("EXPIRED")
  })
})

describe("lists", () => {
  it("cannot add or read another user's results/lists", async () => {
    const a = await createUser({ credits: 10 })
    const b = await createUser({ credits: 10 })
    const job = await jobWithResults(a.id)
    const results = await prisma.searchResult.findMany({ where: { searchJobId: job.id } })
    const listB = await createList(b.id, { name: "B" })
    expect(await addListItems(b.id, listB.id, { resultIds: results.map((r) => r.id) })).toEqual({ added: 0, ignored: 2 })
    const listA = await createList(a.id, { name: "A" })
    await addListItems(a.id, listA.id, { resultIds: results.map((r) => r.id) })
    await expect(getListWithItems(b.id, listA.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    expect((await getListWithItems(a.id, listA.id)).total).toBe(2)
  })
})

describe("course access", () => {
  it("free preview is public; paid lessons need enrollment; unpublished never leak", async () => {
    const u = await createUser()
    const ov = await getCourseOverview(DEFAULT_COURSE_SLUG, u.id)
    const lessons = ov.modules.flatMap((m) => m.lessons)
    const preview = lessons.find((l) => l.isFreePreview)!
    const unpublished = lessons.find((l) => !l.published)!
    expect((await getLessonForUser(null, preview.id)).lesson.body).toContain("تموضع")
    await expect(getLessonForUser(u.id, unpublished.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(setLessonProgress(u.id, preview.id, { completed: true })).rejects.toMatchObject({ code: "FORBIDDEN" })
    await prisma.lesson.update({ where: { id: preview.id }, data: { isFreePreview: false } })
    await expect(getLessonForUser(u.id, preview.id)).rejects.toMatchObject({ code: "FORBIDDEN" })
    await prisma.courseEnrollment.create({ data: { userId: u.id, courseId: ov.course.id, source: "ADMIN_GRANT" } })
    expect((await setLessonProgress(u.id, preview.id, { completed: true })).completedAt).toBeTruthy()
  })
})

describe("API route authorization", () => {
  const req = (url: string, init?: RequestInit) => new NextRequest(new URL(url, "http://localhost:3000"), init as never)
  const params = <T,>(p: T) => ({ params: Promise.resolve(p) })

  it("401 when signed out, 404 on someone else's job, 403 for non-admins on admin APIs", async () => {
    const a = await createUser({ credits: 10 })
    const b = await createUser({ credits: 10 })
    const job = await jobWithResults(a.id)
    const jobRoute = await import("@/app/api/search/jobs/[id]/route")
    expect((await jobRoute.GET(req(`/api/search/jobs/${job.id}`), params({ id: job.id }))).status).toBe(401)
    session.current = { user: { id: b.id } }
    expect((await jobRoute.GET(req(`/api/search/jobs/${job.id}`), params({ id: job.id }))).status).toBe(404)
    session.current = { user: { id: a.id } }
    const ok = await jobRoute.GET(req(`/api/search/jobs/${job.id}`), params({ id: job.id }))
    expect(ok.status).toBe(200)
    expect(JSON.stringify(await ok.json())).not.toContain("costModel") // no vendor costs to customers

    const adminRoute = await import("@/app/api/admin/providers/route")
    session.current = { user: { id: a.id } }
    expect((await adminRoute.GET(req("/api/admin/providers"), params({}))).status).toBe(403)
    const admin = await createUser({ role: "ADMIN" })
    session.current = { user: { id: admin.id } }
    expect((await adminRoute.GET(req("/api/admin/providers"), params({}))).status).toBe(200)
  })

  it("a client-supplied role in the session is ignored (role read from DB)", async () => {
    const u = await createUser()
    session.current = { user: { id: u.id, role: "ADMIN" } as never }
    const adminRoute = await import("@/app/api/admin/payments/route")
    expect((await adminRoute.GET(req("/api/admin/payments"), params({}))).status).toBe(403)
  })

  it("job creation requires an Idempotency-Key", async () => {
    const u = await createUser({ credits: 10 })
    session.current = { user: { id: u.id } }
    const jobs = await import("@/app/api/search/jobs/route")
    const res = await jobs.POST(req("/api/search/jobs", { method: "POST", body: JSON.stringify({ ...Q, requestedCount: 1 }) }), params({}))
    expect(res.status).toBe(400)
  })
})

describe("optional fields that were never set (MongoDB null vs unset)", () => {
  const req = (url: string) => new NextRequest(new URL(url, "http://localhost:3000"))

  it("counts and marks unread notifications created without readAt", async () => {
    const u = await createUser()
    const { notifyUser } = await import("@/server/notify")
    await notifyUser({ userId: u.id, type: "T", title: "t", body: "b" })
    session.current = { user: { id: u.id } }
    const me = await import("@/app/api/me/route")
    expect((await (await me.GET(req("/api/me"), { params: Promise.resolve({}) })).json()).unreadNotifications).toBe(1)
  })

  it("retention deletes screenshots of settled orders past retention", async () => {
    const u = await createUser()
    const order = await prisma.paymentOrder.create({
      data: {
        reference: "GW-RETENTION1", userId: u.id, kind: "CREDITS", itemSnapshot: {}, amountMinor: 100, destinationNumberSnapshot: "x", recipientNameSnapshot: "x",
        instructionsSnapshot: "x", status: "APPROVED", idempotencyKey: `r-${u.id}`, fulfillmentIdempotencyKey: `f-${u.id}`, expiresAt: new Date(),
      },
    })
    await prisma.manualPaymentSubmission.create({
      data: {
        orderId: order.id, userId: u.id, version: 1, expectedAmountMinor: 100, destinationNumberSnapshot: "x", screenshotStorageKey: "payment-proofs/2020/01/old.png",
        screenshotSha256: "h", screenshotMime: "image/png", screenshotBytes: 1, senderNumber: "+201001234567", submittedAt: new Date(Date.now() - 400 * 86400_000),
      },
    })
    const stats = await runRetentionSweep()
    expect(stats.screenshotsDeleted).toBe(1)
    const sub = await prisma.manualPaymentSubmission.findFirstOrThrow({ where: { orderId: order.id } })
    expect(sub.screenshotDeletedAt).toBeTruthy()
    expect(sub.senderNumber).toBeNull()
  })
})
