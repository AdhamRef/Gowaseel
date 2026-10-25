import { describe, expect, it } from "vitest"
import { isDisposableEmail, trialEmailKey } from "@/server/search/trial"
import { fitLimitToRequests, pageRequests, requestsRemaining, trialShareOf } from "@/server/providers/freeTier"
import { yellowPagesProvider } from "@/server/providers/adapters/yellowPages"
import { clientIp } from "@/server/http"

describe("free-preview mailbox rules", () => {
  it("one mailbox → one key (case, +tags, Gmail dots and googlemail)", () => {
    expect(trialEmailKey("Sara.Ahmed+leads@GoogleMail.com")).toBe("saraahmed@gmail.com")
    expect(trialEmailKey("sara.ahmed@gmail.com")).toBe("saraahmed@gmail.com")
    // Dots matter outside Gmail.
    expect(trialEmailKey("sara.ahmed+x@company.eg")).toBe("sara.ahmed@company.eg")
  })
  it("flags disposable domains (and their subdomains)", () => {
    expect(isDisposableEmail("x@mailinator.com")).toBe(true)
    expect(isDisposableEmail("x@inbox.yopmail.com")).toBe(true)
    expect(isDisposableEmail("x@gmail.com")).toBe(false)
  })
})

describe("free-quota request accounting", () => {
  it("Yellow Pages pages cost a request per listing plus overhead", () => {
    expect(pageRequests(yellowPagesProvider, 20)).toBe(22)
    expect(fitLimitToRequests(yellowPagesProvider, 20, 12)).toBe(10)
    expect(fitLimitToRequests(yellowPagesProvider, 20, 2)).toBe(0)
  })
  it("free previews only get a share of the allowance", () => {
    const q = { unit: "requests" as const, perDay: 3000 }
    expect(trialShareOf(q)).toEqual({ unit: "requests", perDay: 1500 })
    expect(requestsRemaining(trialShareOf(q), { today: 1490, month: 1490 })).toBe(10)
    expect(requestsRemaining({ unit: "records", perDay: 10 }, { today: 0, month: 0 })).toBeNull()
  })
})

describe("clientIp", () => {
  const req = (headers: Record<string, string>) => new Request("http://x", { headers })
  it("uses the entry our proxy appended, not the client-supplied first one", () => {
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 41.33.1.2" }))).toBe("41.33.1.2")
    expect(clientIp(req({ "x-forwarded-for": "41.33.1.2" }))).toBe("41.33.1.2")
    expect(clientIp(req({ "x-real-ip": "41.33.1.9" }))).toBe("41.33.1.9")
    expect(clientIp(req({}))).toBeNull()
  })
})
