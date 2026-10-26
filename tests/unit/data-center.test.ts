import { describe, expect, it } from "vitest"
import { categoryFamily, clampToScope, dcPageSchema, filterWhere, grantRemaining, grantState, scopeWhere, sortOrder, takenCampaignName } from "@/server/datacenter/filters"
import { CATEGORIES } from "@/server/taxonomy/categories"

const g = (over: Partial<Parameters<typeof grantState>[0]> = {}) => ({
  categoryKeys: [], governorateKeys: [], leadLimit: null, leadsTaken: 0, expiresAt: null, revokedAt: null, ...over,
})

describe("data center grants", () => {
  it("reports the grant state in priority order: revoked > expired > exhausted > active", () => {
    const now = new Date("2026-10-26T10:00:00Z")
    expect(grantState(g(), now)).toBe("ACTIVE")
    expect(grantState(g({ leadLimit: 10, leadsTaken: 10 }), now)).toBe("EXHAUSTED")
    expect(grantState(g({ expiresAt: new Date("2026-10-25T00:00:00Z"), leadLimit: 10, leadsTaken: 10 }), now)).toBe("EXPIRED")
    expect(grantState(g({ revokedAt: now, expiresAt: new Date("2026-10-25T00:00:00Z") }), now)).toBe("REVOKED")
    expect(grantState(g({ expiresAt: new Date("2026-11-25T00:00:00Z") }), now)).toBe("ACTIVE")
  })

  it("computes what is left (null = unlimited, never negative)", () => {
    expect(grantRemaining(g())).toBeNull()
    expect(grantRemaining(g({ leadLimit: 100, leadsTaken: 30 }))).toBe(70)
    expect(grantRemaining(g({ leadLimit: 5, leadsTaken: 9 }))).toBe(0)
  })

  it("scopes to the chosen types (with their sub-types) and governorates; empty = everything", () => {
    expect(scopeWhere(g())).toEqual([])
    const parent = CATEGORIES.find((c) => CATEGORIES.some((x) => x.parent === c.key))!
    const where = scopeWhere(g({ categoryKeys: [parent.key], governorateKeys: ["giza"] }))
    const keys = (where[0].categoryKey as { in: string[] }).in
    expect(keys).toContain(parent.key)
    expect(keys.length).toBeGreaterThan(1)
    expect(keys).toEqual(categoryFamily(parent.key))
    expect(where[1]).toEqual({ governorateKey: { in: ["giza"] } })
  })

  it("drops customer filters outside the grant and never lets them filter by source/status", () => {
    const grant = g({ categoryKeys: ["restaurants"], governorateKeys: ["giza"] })
    const out = clampToScope({ categoryKey: "pharmacies", governorateKey: "cairo", cityKey: "nasr_city", source: "outscraper", status: "SUPPRESSED" }, grant)
    expect(out.categoryKey).toBeUndefined()
    expect(out.governorateKey).toBeUndefined()
    expect(out.cityKey).toBeUndefined()
    expect(out.source).toBeUndefined()
    expect(out.status).toBeUndefined()
    expect(clampToScope({ categoryKey: "restaurants", governorateKey: "giza" }, grant)).toMatchObject({ categoryKey: "restaurants", governorateKey: "giza" })
  })
})

describe("data center filters", () => {
  it("builds one condition per filter and ignores admin-only filters for customers", () => {
    const f = dcPageSchema.parse({ q: "كشري", categoryKey: "restaurants", governorateKey: "giza", hasPhone: "true", hasWebsite: "false", minRating: "4", source: "outscraper", status: "CLOSED" })
    expect(filterWhere(f)).toHaveLength(6)
    expect(filterWhere(f, { admin: true })).toHaveLength(8)
    expect(filterWhere(f)).toContainEqual({ phones: { isEmpty: false } })
    expect(filterWhere(f)).toContainEqual({ sourceRating: { gte: 4 } })
  })

  it("a group filter covers every type in the group; a type wins over its group", () => {
    const groupOnly = filterWhere({ group: "food" })
    const keys = (groupOnly[0].categoryKey as { in: string[] }).in
    expect(keys).toContain("restaurants")
    expect(keys.every((k) => CATEGORIES.find((c) => c.key === k)?.group === "food")).toBe(true)
    expect(filterWhere({ group: "food", categoryKey: "pharmacies" })).toEqual([{ categoryKey: { in: categoryFamily("pharmacies") } }])
  })

  it("rejects unsafe keys and caps paging", () => {
    expect(() => dcPageSchema.parse({ governorateKey: "giza; drop" })).toThrow()
    expect(() => dcPageSchema.parse({ pageSize: 1000 })).toThrow()
    expect(dcPageSchema.parse({}).sort).toBe("newest")
  })

  it("sorts with a stable tie-breaker", () => {
    for (const s of ["newest", "rating", "reviews", "name"] as const) {
      const order = sortOrder(s)
      expect(Object.keys(order[order.length - 1])).toEqual(["id"])
    }
  })

  it("names taken campaigns after their type and area", () => {
    expect(takenCampaignName(["restaurants"], ["الجيزة"])).toBe("مركز البيانات · مطاعم · الجيزة")
    expect(takenCampaignName(["restaurants", "cafes", null], ["الجيزة", "القاهرة"])).toBe("مركز البيانات · أنواع مختلفة · أكتر من محافظة")
    expect(takenCampaignName([], [])).toBe("مركز البيانات · شركات · مصر")
  })
})
