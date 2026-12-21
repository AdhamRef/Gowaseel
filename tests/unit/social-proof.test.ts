import { existsSync } from "fs"
import path from "path"
import { describe, expect, it, vi } from "vitest"
import { PARTNERS, TESTIMONIALS } from "@/content/social-proof"
import { HOME } from "@/content/copy"

// No database in unit tests: approved in-app reviews come back empty.
vi.mock("@/server/reviews/public", async (orig) => ({ ...(await orig<typeof import("@/server/reviews/public")>()), approvedTestimonials: async () => [] }))

const pub = (p: string) => path.resolve(__dirname, "../../public", p.replace(/^\//, ""))

/** Social proof must be real, permitted and complete — never invented. */
describe("social proof (content/social-proof.ts)", () => {
  it("every partner has a permission record and an existing logo file", () => {
    for (const p of PARTNERS) {
      expect(p.consent.trim(), p.name).not.toBe("")
      expect(existsSync(pub(p.logo)), p.logo).toBe(true)
    }
  })

  it("every review has a permission record, unique id and existing files; audio comes with a transcript", () => {
    const ids = TESTIMONIALS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of TESTIMONIALS) {
      expect(t.consent.trim(), t.id).not.toBe("")
      expect(t.name.trim() && t.title.trim() && t.quote.trim(), t.id).toBeTruthy()
      if (t.photo) expect(existsSync(pub(t.photo)), t.photo).toBe(true)
      if (t.audio) {
        expect(existsSync(pub(t.audio.src)), t.audio.src).toBe(true)
        expect(t.audio.transcript.trim(), t.id).not.toBe("")
      }
    }
  })
})

describe("landing photos", () => {
  it("every section photo exists and is credited", () => {
    const photos = [HOME.shift.photo, HOME.faqAside.photo, HOME.final.photo]
    for (const p of photos) {
      expect(existsSync(pub(p.src)), p.src).toBe(true)
      expect(p.credit).toContain("Unsplash")
    }
  })
})

describe("samples (content/social-proof-mocks.ts)", () => {
  it("are OFF for normal visitors of the live site", async () => {
    const { isProofPreview } = await import("@/lib/public/proof-preview")
    expect(isProofPreview(undefined, { NODE_ENV: "production" })).toBe(false)
    expect(isProofPreview("yes", { NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false)
    expect(isProofPreview("preview", { NODE_ENV: "production" })).toBe(true)
    expect(isProofPreview(["preview"], { NODE_ENV: "production" })).toBe(true)
    expect(isProofPreview(undefined, { NODE_ENV: "development" })).toBe(true)
    expect(isProofPreview(undefined, { NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true)
  })

  it("point at existing files", async () => {
    const { MOCK_PARTNERS, MOCK_REVIEWS } = await import("@/content/social-proof-mocks")
    for (const p of MOCK_PARTNERS) expect(existsSync(pub(p.logo)), p.logo).toBe(true)
    for (const r of MOCK_REVIEWS) if (r.audio) expect(existsSync(pub(r.audio.src)), r.audio.src).toBe(true)
  })

  it("live visitors see labelled samples (no purchase badge, no audio) but never fake contact details", async () => {
    const { getSocialProof } = await import("@/server/public/social-proof")
    const live = await getSocialProof(false)
    // Only while no real entries exist (TESTIMONIALS/PARTNERS empty in this repo state).
    if (!TESTIMONIALS.length) {
      expect(live.reviews.length).toBeGreaterThan(0)
      for (const r of live.reviews) {
        expect(r.mock).toBe(true)
        expect(r.verified).toBe(false)
        expect(r.audio).toBeUndefined()
      }
    }
    if (!PARTNERS.length) expect(live.partners.every((p) => p.mock)).toBe(true)
    expect(live.contact?.mock ?? false).toBe(false)
    const preview = await getSocialProof(true)
    expect(preview.preview).toBe(true)
  })

  it("samples use roles, not invented personal names", async () => {
    const { MOCK_REVIEWS, MOCK_FOUNDER } = await import("@/content/social-proof-mocks")
    for (const r of MOCK_REVIEWS) expect(r.name).not.toMatch(/^(محمد|أحمد|مصطفى|محمود|علي|سارة|منى|اسم)/)
    expect(MOCK_FOUNDER.name).toContain("جوميكسو")
  })
})

describe("in-app reviews (server/reviews)", () => {
  const row = {
    id: "65a000000000000000000001",
    userId: "65a000000000000000000002",
    jobId: null,
    rating: 5,
    quote: "رأي حقيقي",
    name: "اسم",
    title: "مدير",
    company: null,
    photoKey: null,
    audioKey: "reviews/2026/12/a.webm",
    audioType: "audio/webm",
    transcript: "نص الرسالة",
    consentPublish: true,
    consentAt: new Date("2026-12-19T10:00:00Z"),
    status: "APPROVED",
    reviewedAt: new Date("2026-12-19T11:00:00Z"),
    reviewedById: null,
    createdAt: new Date("2026-12-19T09:00:00Z"),
  }

  it("show only approved reviews with publish consent", async () => {
    const { toReviewView } = await import("@/server/reviews/public")
    expect(toReviewView(row, { audio: "https://x/a" })).toMatchObject({ name: "اسم", rating: 5, verified: true, audio: { src: "https://x/a", transcript: "نص الرسالة" } })
    expect(toReviewView({ ...row, consentPublish: false }, {})).toBeNull()
    expect(toReviewView({ ...row, status: "PENDING" }, {})).toBeNull()
    expect(toReviewView({ ...row, status: "PRIVATE" }, {})).toBeNull()
    // A voice note without its written text is not shown (accessibility).
    expect(toReviewView({ ...row, transcript: null }, { audio: "https://x/a" })?.audio).toBeUndefined()
  })

  it("keep reviews without consent private, and need a transcript before approving audio", async () => {
    const { approvalProblem, initialStatus } = await import("@/server/reviews/service")
    expect(initialStatus(false)).toBe("PRIVATE")
    expect(initialStatus(true)).toBe("PENDING")
    expect(approvalProblem({ consentPublish: false, audioKey: null }, null)).not.toBeNull()
    expect(approvalProblem({ consentPublish: true, audioKey: "k" }, "  ")).not.toBeNull()
    expect(approvalProblem({ consentPublish: true, audioKey: "k" }, "نص")).toBeNull()
    expect(approvalProblem({ consentPublish: true, audioKey: null }, null)).toBeNull()
  })
})
