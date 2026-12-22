import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { clientsOf, egp, groupWallet, ledgerLabel, perClientMinor, pickPackages, planAlreadyPaid, planLine, reviewWindowLabel, trackerStates, walletDigits } from "@/components/billing/logic"
import { proofFileError } from "@/components/billing/proof-dropzone"
import { PAYMENT } from "@/content/copy"

const catalog = [
  { key: "basic", priceMinor: 39900, credits: 300 },
  { key: "growth", priceMinor: 79900, credits: 1000 },
  { key: "scale", priceMinor: 149900, credits: 2000 },
]

describe("WP4 package pre-selection", () => {
  it("uses the visitor's pick, then the plan's package", () => {
    expect(pickPackages(catalog, { requested: "basic", planKey: "scale" }).selectedKey).toBe("basic")
    expect(pickPackages(catalog, { planKey: "basic" }).selectedKey).toBe("basic")
  })
  it("never defaults to the most expensive package", () => {
    expect(pickPackages(catalog, {}).selectedKey).toBe("growth")
    expect(pickPackages(catalog, { highlightedKey: "growth" })).toEqual({ selectedKey: "growth", recommendedKey: "growth" })
    expect(pickPackages(catalog, { requested: "nope", planKey: "gone" }).selectedKey).not.toBe("scale")
  })
  it("a campaign shortfall fit wins the recommendation", () => {
    expect(pickPackages(catalog, { fitKey: "scale", highlightedKey: "growth" })).toEqual({ selectedKey: "scale", recommendedKey: "scale" })
  })
  it("never recommends another package over the visitor's own choice", () => {
    expect(pickPackages(catalog, { planKey: "basic", highlightedKey: "growth" })).toEqual({ selectedKey: "basic", recommendedKey: null })
    expect(pickPackages(catalog, { requested: "growth", highlightedKey: "growth" }).recommendedKey).toBe("growth")
  })
  it("handles empty and single catalogs", () => {
    expect(pickPackages([], {})).toEqual({ selectedKey: null, recommendedKey: null })
    expect(pickPackages([catalog[2]], {}).selectedKey).toBe("scale")
  })
})

describe("WP4 money formatting", () => {
  it("speaks in clients and pounds", () => {
    expect(clientsOf(catalog[1], 1)).toBe(1000)
    expect(clientsOf(catalog[1], 2)).toBe(500)
    expect(perClientMinor(catalog[0], 1)).toBe(133)
    expect(egp(79900)).toBe("799 جنيه")
    expect(egp(133)).toBe("1.33 جنيه")
  })
  it("groups the wallet for reading, copies digits only", () => {
    expect(groupWallet("01012345678")).toBe("010 1234 5678")
    expect(groupWallet("+201012345678")).toBe("010 1234 5678")
    expect(groupWallet("010•••••678")).toBe("010•••••678")
    expect(walletDigits("010 1234 5678")).toBe("01012345678")
  })
  it("states a review window only when the owner set one", () => {
    expect(reviewWindowLabel(null)).toBeNull()
    expect(reviewWindowLabel(0)).toBeNull()
    expect(reviewWindowLabel(45)).toBe("45 دقيقة")
    expect(reviewWindowLabel(120)).toBe("ساعتين")
    expect(reviewWindowLabel(180)).toBe("3 ساعات")
  })
})

describe("WP4 tracker and plan line", () => {
  it("maps order status to the three transfer steps", () => {
    expect(trackerStates("AWAITING_TRANSFER")).toEqual(["current", "todo", "todo"])
    expect(trackerStates("NEEDS_INFO")).toEqual(["done", "current", "todo"])
    expect(trackerStates("REJECTED")).toEqual(["done", "current", "todo"])
    expect(trackerStates("PENDING_REVIEW")).toEqual(["done", "done", "current"])
    expect(trackerStates("APPROVED")).toEqual(["done", "done", "done"])
  })
  it("builds «مطاعم وكافيهات · الجيزة»", () => {
    expect(planLine({ categories: [{ label: "مطاعم" }, { label: "كافيهات" }], area: "الجيزة" })).toBe("مطاعم وكافيهات · الجيزة")
    expect(planLine({ categories: [], area: "" })).toBeNull()
    expect(planLine(null)).toBeNull()
  })
})

describe("WP4 proof upload checks", () => {
  it("rejects missing, wrong type and oversized files", () => {
    expect(proofFileError(null)).toBe(PAYMENT.dropzone.errors.missing)
    expect(proofFileError({ type: "application/pdf", size: 10 })).toBe(PAYMENT.dropzone.errors.type)
    expect(proofFileError({ type: "image/png", size: 16_000_000 })).toBe(PAYMENT.dropzone.errors.size)
    expect(proofFileError({ type: "image/png", size: 1000 })).toBeNull()
  })
})

describe("WP4 copy and files stay on-brief", () => {
  const ROOT = path.resolve(__dirname, "../..")
  const files = [
    "app/dashboard/credits/page.tsx",
    "components/dashboard-app/order-detail.tsx",
    "components/dashboard-app/shortfall-panel.tsx",
    "components/billing/checkout.tsx",
    "components/billing/package-picker.tsx",
    "components/billing/proof-dropzone.tsx",
    "components/billing/founder-card.tsx",
    "components/billing/copy-field.tsx",
    "components/billing/waiting-tracker.tsx",
  ].map((f) => ({ f, s: readFileSync(path.join(ROOT, f), "utf8") }))
  const arabic = (s: string) => s.split("\n").filter((l) => /[؀-ۿ]/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n")
  it("uses one vocabulary: no «كريدت», «شركة مؤهلة», «اشتري», AI Prospecting", () => {
    for (const { f, s } of files) expect(arabic(s), f).not.toMatch(/كريدت|مؤهل|اشتري|AI Prospecting|بيانات فقط/)
    expect(JSON.stringify(PAYMENT.checkout) + JSON.stringify(PAYMENT.balance)).not.toMatch(/كريدت|مؤهل|اشتري/)
  })
  it("passes the design-system grep bans", () => {
    const bans = [/bg-\[#|text-\[#|border-\[#/, /\bmk-|bg-cta|text-cta|ring-cta|border-cta|\bmint\b|-mint|theme-light|theme-dark/, /text-\[0\.|text-\[1[0-3]px\]|tracking-\[-|tracking-tight/, /\b(ml|mr|pl|pr)-\d|\b(left|right)-\d|text-(left|right)\b/, /text-(emerald|amber|rose|red|orange|violet|teal|blue)-(1|2|3|4)00/, /\bdark:/]
    for (const { f, s } of files) for (const re of bans) expect(s, `${f} ${re}`).not.toMatch(re)
  })
  it("the pay CTA names the amount and the outcome", () => {
    expect(PAYMENT.checkout.cta("799 جنيه")).toBe("حوّل 799 جنيه وابدأ حملتك")
  })
})

describe("paid plans and ledger rows", () => {
  it("only plans that were already paid drop out of checkout", () => {
    for (const s of ["PAID", "GENERATING", "COMPLETED"]) expect(planAlreadyPaid(s)).toBe(true)
    for (const s of ["DRAFT", "READY", "PAYMENT_PENDING", "FAILED", undefined]) expect(planAlreadyPaid(s)).toBe(false)
  })
  it("says which balance moved; old rows without a unit are clients", () => {
    const rows = ["LEAD", "AI_INSIGHT", "DEEP_RESEARCH"].map((u) => ledgerLabel("PURCHASE", u))
    expect(new Set(rows).size).toBe(3)
    expect(ledgerLabel("PURCHASE", null)).toBe(rows[0])
  })
})

describe("top-ups never promise a campaign", () => {
  it("no top-up line says something starts by itself", () => {
    expect(JSON.stringify(PAYMENT.topUp)).not.toMatch(/لوحدها|لوحده|ونشغّل|وحملتك تبدأ/)
  })
  it("every payment tracker says whether a saved plan will start", () => {
    for (const f of ["components/billing/checkout.tsx", "components/dashboard-app/order-detail.tsx"]) {
      const uses = readFileSync(path.join(__dirname, "../..", f), "utf8").match(/<PaymentTracker [^>]*/g) ?? []
      expect(uses.length, f).toBeGreaterThan(0)
      for (const u of uses) expect(u, f).toContain("autoStart={!!")
    }
  })
})
