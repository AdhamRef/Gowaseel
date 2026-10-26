import { describe, expect, it } from "vitest"
import { packagePerks, snapshotPerks } from "@/server/payments/perks"
import { clampToTier, grantSource, grantTier } from "@/server/datacenter/filters"
import { perLeadPrice, planLines, type PublicPackage } from "@/components/public/pricing/plan-features"
import { PACKAGE_SEEDS } from "@/server/seed/catalog"

const base = { credits: 1000, tagline: null, featured: null, compareAtCredits: null, offerEndsAt: null, libraryAccess: null, replacementGuarantee: null, prioritySupport: null }

describe("packagePerks", () => {
  it("old packages read as no perks", () => {
    expect(packagePerks(base)).toEqual({ tagline: null, featured: false, libraryAccess: "NONE", replacementGuarantee: false, prioritySupport: false, offer: null })
  })

  it("an offer shows only while it is real: fewer credits before, and not past its end date", () => {
    const now = new Date("2026-10-27T10:00:00Z")
    expect(packagePerks({ ...base, compareAtCredits: 500 }, now).offer).toEqual({ compareAtCredits: 500, endsAt: null })
    expect(packagePerks({ ...base, compareAtCredits: 500, offerEndsAt: new Date("2026-11-01T21:00:00Z") }, now).offer?.compareAtCredits).toBe(500)
    expect(packagePerks({ ...base, compareAtCredits: 500, offerEndsAt: new Date("2026-10-26T21:00:00Z") }, now).offer).toBeNull()
    expect(packagePerks({ ...base, compareAtCredits: 1000 }, now).offer).toBeNull()
  })

  it("order snapshots without perks (older orders) grant nothing", () => {
    expect(snapshotPerks({ packageKey: "starter" })).toEqual({ libraryAccess: "NONE", replacementGuarantee: false, prioritySupport: false })
    expect(snapshotPerks({ libraryAccess: "FULL", prioritySupport: true })).toMatchObject({ libraryAccess: "FULL", prioritySupport: true })
  })
})

const plans: PublicPackage[] = PACKAGE_SEEDS.map((s) => {
  const k = packagePerks({ ...base, ...s })
  return {
    key: s.key, name: s.name, priceMinor: s.priceMinor, credits: s.credits, aiInsights: s.aiInsights, deepResearch: s.deepResearch, exportAllowed: s.exportAllowed,
    tagline: k.tagline, featured: k.featured, libraryAccess: k.libraryAccess, replacementGuarantee: k.replacementGuarantee, prioritySupport: k.prioritySupport,
    offer: k.offer ? { compareAtCredits: k.offer.compareAtCredits, endsAt: null } : null,
  }
})

describe("plan cards", () => {
  it("the owner's three plans: 399 / 799 / 1499", () => {
    expect(plans.map((p) => [p.name, p.priceMinor / 100, p.credits])).toEqual([
      ["الباقة الأساسية", 399, 500],
      ["باقة النمو", 799, 1000],
      ["باقة التوسع", 1499, 2000],
    ])
    expect(plans.filter((p) => p.featured).map((p) => p.key)).toEqual(["growth-1000"])
  })

  it("per-company price is computed from the live price, not typed in", () => {
    expect(perLeadPrice(plans[0], 1)).toBe("٠٫٨٠")
    expect(perLeadPrice(plans[1], 1)).toBe("٠٫٨٠")
    expect(perLeadPrice(plans[2], 1)).toBe("٠٫٧٥")
  })

  it("lists perks once: higher plans say «كل مميزات …» and only what they add", () => {
    const kinds = (i: number) => planLines(plans, i, 1).map((l) => l.kind)
    expect(kinds(0)).toEqual(["leads", "ai", "research", "basic", "basic", "basic"])
    expect(kinds(1)).toEqual(["leads", "ai", "research", "inherit", "library", "replacement"])
    expect(kinds(2)).toEqual(["leads", "ai", "research", "inherit", "library", "extra", "priority"])
    expect(planLines(plans, 1, 1)[3].text).toBe("كل مميزات الباقة الأساسية")
    expect(planLines(plans, 1, 1)[0]).toMatchObject({ text: "١٬٠٠٠ شركة بدل ٥٠٠", was: "٥٠٠" })
  })

  it("library size is shown only when it is a real, meaningful number", () => {
    expect(planLines(plans, 1, 1, 40).find((l) => l.kind === "library")?.sub).not.toContain("فيها دلوقتي")
    expect(planLines(plans, 1, 1, 12500).find((l) => l.kind === "library")?.sub).toContain("فيها دلوقتي ١٢٬٥٠٠ شركة")
  })
})

describe("library tiers", () => {
  it("BASIC keeps name, type and governorate filters only", () => {
    const f = { q: "كشري", categoryKey: "restaurants", governorateKey: "giza", cityKey: "dokki", hasPhone: "true" as const, minRating: 4, sort: "rating" as const }
    expect(clampToTier(f, "BASIC")).toEqual({ q: "كشري", group: undefined, categoryKey: "restaurants", governorateKey: "giza", sort: "newest" })
    expect(clampToTier(f, "FULL")).toBe(f)
  })

  it("grants made before tiers keep full, free admin access", () => {
    expect(grantTier({})).toBe("FULL")
    expect(grantSource({})).toBe("ADMIN")
    expect(grantSource({ source: "PACKAGE" })).toBe("PACKAGE")
  })
})
