import { describe, expect, it } from "vitest"
import { nameSimilarity, nameTokens, normalizeArabic, normalizeName, toWesternDigits } from "@/server/normalize/arabic"
import { maskPhone, normalizeEgyptPhone } from "@/server/normalize/phone"
import { normalizeDomain, normalizeEmail, normalizeUrl } from "@/server/normalize/url"
import { mapProviderCategories, resolveCategory } from "@/server/taxonomy/categories"
import { resolveGeoFromText } from "@/server/taxonomy/geo"

describe("Egyptian Arabic normalization", () => {
  it("unifies alef/hamza/ya/ta-marbuta variants", () => {
    expect(normalizeArabic("أحمد")).toBe(normalizeArabic("احمد"))
    expect(normalizeArabic("إسكندرية")).toBe(normalizeArabic("اسكندريه"))
    expect(normalizeArabic("مستشفى")).toBe("مستشفي")
    expect(normalizeArabic("مؤسسة")).toBe("موسسه")
  })
  it("strips diacritics and tatweel", () => {
    expect(normalizeArabic("مَطْعَم")).toBe("مطعم")
    expect(normalizeArabic("مطـــعم")).toBe("مطعم")
  })
  it("converts Arabic-Indic digits", () => {
    expect(toWesternDigits("0123456789")).toBe("0123456789")
  })
  it("normalizes names for matching", () => {
    expect(normalizeName("  مطعم   النخيل!! ")).toBe("مطعم النخيل")
    expect(normalizeName("Cafe ABC")).toBe("cafe abc")
  })
  it("ignores generic business words and the definite article in tokens", () => {
    expect(nameTokens("شركة النخيل للتجارة")).toEqual(["نخيل"])
  })
  it("scores similar Arabic name variants highly", () => {
    expect(nameSimilarity("مطعم الأمل", "مطعم الامل")).toBe(1)
    expect(nameSimilarity("مطعم الأمل", "صيدلية النور")).toBe(0)
  })
})

describe("Egypt phone normalization", () => {
  it("normalizes local mobile formats to E.164", () => {
    expect(normalizeEgyptPhone("01001234567")?.e164).toBe("+201001234567")
    expect(normalizeEgyptPhone("010 0123 4567")?.e164).toBe("+201001234567")
    expect(normalizeEgyptPhone("+20 100 123 4567")?.e164).toBe("+201001234567")
    expect(normalizeEgyptPhone("00201001234567")?.e164).toBe("+201001234567")
    expect(normalizeEgyptPhone("01001234567")?.e164).toBe("+201001234567")
  })
  it("classifies mobile vs landline", () => {
    expect(normalizeEgyptPhone("01001234567")?.kind).toBe("MOBILE")
    expect(normalizeEgyptPhone("0223456789")?.kind).toBe("FIXED_LINE")
  })
  it("keeps 5-digit hotlines as short codes", () => {
    expect(normalizeEgyptPhone("19123")).toEqual({ e164: "EG-HOTLINE:19123", kind: "SHORT_CODE" })
  })
  it("rejects garbage", () => {
    expect(normalizeEgyptPhone("123")).toBeNull()
    expect(normalizeEgyptPhone("not a phone")).toBeNull()
    expect(normalizeEgyptPhone("")).toBeNull()
  })
  it("masks phones for previews", () => {
    const m = maskPhone("+201001234567")
    expect(m).toContain("67")
    expect(m).not.toContain("1001234")
  })
})

describe("URL / domain / email cleanup", () => {
  it("normalizes urls and strips tracking", () => {
    expect(normalizeUrl("Example.com/?utm_source=x")).toBe("https://example.com")
    expect(normalizeUrl("http://shop.example.com/page#x")).toBe("http://shop.example.com/page")
  })
  it("rejects dangerous schemes", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull()
    expect(normalizeUrl("data:text/html,x")).toBeNull()
  })
  it("does not treat social hosts as the business domain", () => {
    expect(normalizeDomain("https://www.facebook.com/somepage")).toBeNull()
    expect(normalizeDomain("https://www.acme-eg.com/about")).toBe("acme-eg.com")
  })
  it("validates emails", () => {
    expect(normalizeEmail("mailto:Info@Acme.com")).toBe("info@acme.com")
    expect(normalizeEmail("nope")).toBeNull()
  })
})

describe("category + geo mapping", () => {
  it("maps Arabic and English synonyms to category keys", () => {
    expect(resolveCategory("مطاعم")).toBe("restaurants")
    expect(resolveCategory("restaurant")).toBe("restaurants")
    expect(resolveCategory("شركة برمجة")).toBe("software-companies")
    expect(resolveCategory("عقارات")).toBe("real-estate")
    expect(resolveCategory("مصنع")).toBe("factories")
    expect(resolveCategory("something unrelated xyz")).toBeNull()
  })
  it("prefers the most specific category", () => {
    expect(resolveCategory("عيادة اسنان")).toBe("dental-clinics")
  })
  it("maps provider category strings", () => {
    expect(mapProviderCategories(["real_estate_agency"])).toBe("real-estate")
  })
  it("resolves districts, cities and governorates from addresses", () => {
    expect(resolveGeoFromText("12 شارع عباس العقاد، مدينة نصر، القاهرة")).toEqual({ governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city" })
    expect(resolveGeoFromText("Sheikh Zayed, Giza")).toEqual({ governorateKey: "giza", cityKey: "sheikh-zayed", districtKey: null })
    expect(resolveGeoFromText("سموحة - الاسكندريه")).toEqual({ governorateKey: "alexandria", cityKey: "alexandria-city", districtKey: "smouha" })
    expect(resolveGeoFromText("Somewhere in Paris")).toEqual({ governorateKey: null, cityKey: null, districtKey: null })
  })
})
