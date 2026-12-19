import { beforeEach, describe, expect, it, vi } from "vitest"

// Pure unit tests: the database and storage are fakes.
const db = vi.hoisted(() => ({
  paymentOrder: { findFirst: vi.fn() },
  searchJob: { findFirst: vi.fn() },
  customerReview: { findUnique: vi.fn(), create: vi.fn() },
}))
const store = vi.hoisted(() => ({ putObject: vi.fn(async () => {}), deleteObject: vi.fn(async () => {}), randomKey: vi.fn((p: string, ext: string) => `${p}/k.${ext}`) }))

vi.mock("@/server/db", () => ({ prisma: db, isUniqueViolation: (e: unknown) => (e as { code?: string })?.code === "P2002" }))
vi.mock("@/server/storage", () => store)
vi.mock("@/server/logger", () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }))

const input = { rating: 5, quote: "جملة كفاية", name: "اسم", title: null, company: null, consent: true }
const audio = { buffer: Buffer.from("a"), type: "audio/webm;codecs=opus" }

beforeEach(() => {
  vi.clearAllMocks()
  db.paymentOrder.findFirst.mockResolvedValue({ id: "order" })
  db.searchJob.findFirst.mockResolvedValue({ id: "job" })
  db.customerReview.findUnique.mockResolvedValue(null)
  db.customerReview.create.mockImplementation(async ({ data }: { data: object }) => ({ id: "r1", ...data }))
})

/** Only real buyers can review, so the «اشترى باقة» badge is always true. */
describe("review eligibility (server/reviews/service.ts)", () => {
  it("needs an approved package purchase, not only free credits", async () => {
    const { eligibleJob } = await import("@/server/reviews/service")
    db.paymentOrder.findFirst.mockResolvedValue(null)
    expect(await eligibleJob("u")).toBeNull()
    expect(db.paymentOrder.findFirst.mock.calls[0][0].where).toMatchObject({ userId: "u", status: "APPROVED", kind: "CREDITS" })
  })

  it("needs a delivered campaign that is not a demo run", async () => {
    const { eligibleJob } = await import("@/server/reviews/service")
    expect(await eligibleJob("u")).toEqual({ id: "job" })
    expect(db.searchJob.findFirst.mock.calls[0][0].where).toMatchObject({ userId: "u", mode: "PAID", isDemo: false, fulfilledCount: { gt: 0 } })
    db.searchJob.findFirst.mockResolvedValue(null)
    expect(await eligibleJob("u")).toBeNull()
  })
})

describe("submitting a review", () => {
  it("checks every file before storing any of them", async () => {
    const { submitReview } = await import("@/server/reviews/service")
    await expect(submitReview("u", input, { audio, photo: { buffer: Buffer.from("p"), type: "image/gif" } })).rejects.toMatchObject({ code: "INVALID_FILE" })
    expect(store.putObject).not.toHaveBeenCalled()
    expect(db.customerReview.create).not.toHaveBeenCalled()
  })

  it("answers a double submit with a clear conflict and removes the stored files", async () => {
    const { submitReview } = await import("@/server/reviews/service")
    db.customerReview.create.mockRejectedValue({ code: "P2002" })
    await expect(submitReview("u", input, { audio })).rejects.toMatchObject({ code: "CONFLICT" })
    expect(store.putObject).toHaveBeenCalledWith("reviews/k.webm", audio.buffer, "audio/webm")
    expect(store.deleteObject).toHaveBeenCalledWith("reviews/k.webm")
  })

  it("keeps a review without consent private", async () => {
    const { submitReview } = await import("@/server/reviews/service")
    const r = await submitReview("u", { ...input, consent: false }, {})
    expect(r).toMatchObject({ status: "PRIVATE", consentPublish: false, consentAt: null, jobId: "job" })
  })
})

describe("review media on the landing page", () => {
  it("uses a stable link that re-checks approval, never an expiring signed URL", async () => {
    const { reviewMediaUrl } = await import("@/server/reviews/public")
    expect(reviewMediaUrl("0123456789abcdef01234567", "audio")).toBe("/api/reviews?media=0123456789abcdef01234567&kind=audio")
  })
})
