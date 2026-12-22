import { describe, expect, it } from "vitest"
import { OFFER, PLANS, offerLive, planCompanies } from "@/content/plans"
import { catalog, catalogPackage } from "@/server/payments/plans"

const before = new Date(new Date(OFFER.endsAt).getTime() - 60_000)
const after = new Date(new Date(OFFER.endsAt).getTime() + 60_000)

describe("plans (content/plans.ts)", () => {
  it("are the three owner-defined plans: 399 / 799 / 1499, growth highlighted in the middle", () => {
    expect(PLANS.map((p) => [p.key, p.priceEgp])).toEqual([["basic", 399], ["growth", 799], ["scale", 1499]])
    expect(PLANS.findIndex((p) => p.highlighted)).toBe(1)
  })

  it("the offer doubles quantities only until its real end date", () => {
    const growth = PLANS[1]
    expect(offerLive(before)).toBe(OFFER.active)
    expect(planCompanies(growth, before)).toBe(OFFER.active ? 1000 : 500)
    expect(offerLive(after)).toBe(false)
    expect(planCompanies(growth, after)).toBe(500)
    expect(planCompanies(PLANS[0], before)).toBe(OFFER.active ? 300 : 200)
    expect(planCompanies(PLANS[0], after)).toBe(200)
  })

  it("every offer is a real increase over the regular quantity", () => {
    for (const p of PLANS) if (p.offerCompanies != null) expect(p.offerCompanies).toBeGreaterThan(p.regularCompanies)
  })

  it("checkout catalog: price in minor units, AI per company, 10% deep research", () => {
    const scale = catalogPackage("scale", before)!
    expect(scale).toMatchObject({ key: "scale", priceMinor: 149900, credits: 2000, aiInsights: 2000, deepResearch: 200, enabled: true, exportAllowed: true })
    expect(catalogPackage("starter")).toBeNull()
    expect(catalog(after).map((p) => p.credits)).toEqual([200, 500, 1000])
  })
})
