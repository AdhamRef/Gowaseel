import { describe, expect, it } from "vitest"
import * as COPY from "@/content/copy"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { ERROR_CODE_AR } from "@/lib/client/format"

/** Collect every customer-facing string in the deck (functions called with sample args). */
function strings(v: unknown, out: string[] = [], key = ""): string[] {
  if (key === "avoid") return out // glossary "don't say" lists are allowed to contain banned words
  if (typeof v === "string") out.push(v)
  else if (typeof v === "function") {
    const r = (v as (...a: unknown[]) => unknown)("مطاعم", "الجيزة", "تسويق", 50)
    strings(r, out)
  } else if (Array.isArray(v)) v.forEach((x) => strings(x, out))
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) strings(x, out, k)
  return out
}

const ALL = strings(COPY)

describe("copy deck — honest claims (Appendix C)", () => {
  it.each([
    ["wrong brand spelling", /جواسل/],
    ["'lead' jargon", /ليد|\bLeads?\b/],
    ["delivery-time promise", /\d+\s*ساع[ةه]/],
    ["guarantees", /مضمون|نضمن|ضمان/],
    ["'confirmed data' claims", /بيانات مؤكدة|متأكد(?:ين)? منها/],
    ["fake urgency", /لفترة محدودة|آخر فرصة|العرض ينتهي|أول \d+ مشترك/],
  ])("contains no %s", (_label, re) => {
    expect(ALL.filter((s) => re.test(s))).toEqual([])
  })

  it("is non-trivial", () => {
    expect(ALL.length).toBeGreaterThan(150)
  })
})

describe("industries", () => {
  it("have unique slugs and valid taxonomy targets", () => {
    const slugs = COPY.INDUSTRIES.map((i) => i.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const i of COPY.INDUSTRIES) {
      const e = i.example
      expect(!!e.targetCategoryKey || !!e.targetKeywords, i.slug).toBe(true)
      if (e.targetCategoryKey) expect(CATEGORIES.some((c) => c.key === e.targetCategoryKey), i.slug).toBe(true)
      expect(GOVERNORATES.some((g) => g.key === e.governorateKey), i.slug).toBe(true)
    }
  })

  it("has the four initial ad landing pages", () => {
    expect(COPY.LANDING_INDUSTRIES.map((i) => i.slug)).toEqual(["marketing-agencies", "cctv-security", "software-companies", "b2b-suppliers"])
  })
})

describe("errors", () => {
  it("cover every job error code the app already shows", () => {
    for (const code of Object.keys(ERROR_CODE_AR)) expect(COPY.ERRORS[code], code).toBeTruthy()
  })
  it("fall back safely", () => {
    expect(COPY.errorText("NOPE")).toBe(COPY.ERRORS.INTERNAL)
    expect(COPY.errorText(null, "x")).toBe("x")
  })
})

describe("A/B variants", () => {
  it("define control (A) and challenger (C) for the hero, each with its own CTA", () => {
    expect(Object.keys(COPY.HERO_VARIANTS)).toEqual(["A", "C"])
    for (const v of Object.values(COPY.HERO_VARIANTS)) {
      expect(v.headline).toBe(`${v.lead} ${v.accent}`)
      // CTAs promise getting clients, never buying (owner, Dec 21 2026).
      expect(v.cta).not.toMatch(/اشتري|ادفع|باقة/)
    }
  })
})

describe("landing capability numbers", () => {
  it("«+150 نوع نشاط · 27 محافظة» stay true to the taxonomy", async () => {
    const { CATEGORIES } = await import("@/server/taxonomy/categories")
    const { GOVERNORATES } = await import("@/server/taxonomy/geo")
    expect(CATEGORIES.length).toBeGreaterThanOrEqual(150)
    expect(GOVERNORATES.length).toBe(27)
  })
})
