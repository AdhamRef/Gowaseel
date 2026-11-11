import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import {
  CATEGORIES, CATEGORY_GROUPS, DEFAULT_KEYWORD_COUNT, categoryRelation, defaultSearchTerms, defaultSearchTermsFor, hybridKeywords, getCategory, mapProviderCategories, resolveCategory, suggestedKeywords,
} from "@/server/taxonomy/categories"
import { canonicalTerms, canonicalizeQuery, queryHash } from "@/server/search/query"
import { outscraperProvider, outscraperQueryText, outscraperSearchTerms, parseOutscraperCursor } from "@/server/providers/adapters/outscraper"
import { assessMatch, type MatchInput } from "@/server/validation/assess"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { builderLink } from "@/server/campaigns/resume"
import { builderUrl, cleanTerms, makeDraft, normalizeDraft } from "@/lib/client/campaign-draft"
import { categoryIcon } from "@/lib/ui/category-icons"
import { QUALITY_I18N } from "@/content/copy/quality"
import { BusinessTypePicker, BusinessTypesPicker } from "@/components/inputs/business-type-picker"
import { targetLabelOf } from "@/lib/public/illustration"
import { KeywordInput } from "@/components/inputs/keyword-input"
import { ReviewCountInput, StarRatingInput } from "@/components/inputs/rating-inputs"
import { matchScore } from "@/components/inputs/search-select"
import { ChoiceSelect } from "@/components/inputs/choice-select"
import { LeadFilters } from "@/components/dashboard-app/lead-filters"
import { EXTRA_KEYWORDS } from "@/server/taxonomy/keywords"
import { CORE_CATEGORY_KEYS } from "../data/core-categories"
import type { ProviderContext, ProviderRuntimeConfig } from "@/server/providers/types"

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ")

describe("business-type catalog", () => {
  it("has many grouped types with unique keys, valid groups and parents", () => {
    expect(CATEGORIES.length).toBeGreaterThanOrEqual(150)
    expect(CATEGORY_GROUPS.length).toBeGreaterThanOrEqual(15)
    expect(new Set(CATEGORIES.map((c) => c.key)).size).toBe(CATEGORIES.length)
    const groups = new Set(CATEGORY_GROUPS.map((g) => g.key))
    for (const c of CATEGORIES) {
      expect(groups.has(c.group), c.key).toBe(true)
      if (c.parent) {
        expect(getCategory(c.parent), `${c.key} → ${c.parent}`).not.toBeNull()
        expect(getCategory(c.parent)?.parent, `${c.key}: parents are one level deep`).toBeUndefined()
      }
      expect(c.providerTerms.ar && c.providerTerms.en, c.key).toBeTruthy()
    }
    // Every group has types in it.
    for (const g of CATEGORY_GROUPS) expect(CATEGORIES.some((c) => c.group === g.key), g.key).toBe(true)
  })

  it("keeps every key stored before the catalog grew (old jobs and profiles still resolve)", () => {
    for (const k of CORE_CATEGORY_KEYS) expect(getCategory(k), k).not.toBeNull()
  })

  it("suggests search keywords for every type, the Arabic and English terms first", () => {
    for (const c of CATEGORIES) {
      const s = suggestedKeywords(c.key)
      // Enough phrases to reach the type's sub-kinds, not just its main name.
      expect(s.length, c.key).toBeGreaterThanOrEqual(8)
      expect(s[0]).toBe(c.providerTerms.ar)
      expect(s[1]).toBe(c.providerTerms.en)
      expect(new Set(s).size, c.key).toBe(s.length)
    }
    expect(defaultSearchTerms("bakeries")).toEqual(suggestedKeywords("bakeries").slice(0, DEFAULT_KEYWORD_COUNT))
    expect(defaultSearchTerms(null, "  محلات   موبايلات ")).toEqual(["محلات موبايلات"])
    expect(defaultSearchTerms(null, null)).toEqual([])
  })

  it("resolves the new types from Arabic and Google category text without stealing the old ones", () => {
    expect(resolveCategory("مخبز")).toBe("bakeries")
    expect(resolveCategory("Bakery")).toBe("bakeries")
    expect(mapProviderCategories(["Nail salon"])).toBe("nail-salons")
    expect(mapProviderCategories(["Restaurant", "Fast food restaurant"])).toBe("restaurants")
    expect(resolveCategory("عيادة اسنان")).toBe("dental-clinics")
    expect(resolveCategory("spa")).toBe("beauty-salons")
    // Everyday words in a prompt don't pick a type by themselves.
    expect(resolveCategory("عايز اتصالات مع مطاعم")).toBe("restaurants")
  })

  it("relates narrower types, siblings and unrelated types", () => {
    expect(categoryRelation("fast-food", "restaurants")).toBe("parent")
    expect(categoryRelation("restaurants", "pizza")).toBe("parent")
    expect(categoryRelation("pizza", "grills")).toBe("parent")
    expect(categoryRelation("bakeries", "restaurants")).toBe("group")
    expect(categoryRelation("banks", "restaurants")).toBeNull()
    expect(categoryRelation("restaurants", "restaurants")).toBe("same")
    expect(categoryRelation("nope", "restaurants")).toBeNull()
  })

  it("gives every type an icon (its own or its group's)", () => {
    for (const c of CATEGORIES) expect(categoryIcon(c.key), c.key).toBeTruthy()
  })
})

describe("match score with the grouped catalog", () => {
  const b = (categoryKey: string): MatchInput => ({ displayName: "x", rawCategories: [], categoryKey, categoryFromQuery: false, governorateKey: "cairo", cityKey: null, districtKey: null, geoFromQuery: false })
  const q = { categoryKey: "restaurants", governorateKey: "cairo", cityKey: null, districtKey: null, keywords: null }
  it("counts a narrower type as a match and a sibling as related", () => {
    expect(assessMatch(b("fast-food"), q)).toMatchObject({ parts: { category: 40 }, reasons: expect.arrayContaining(["CATEGORY_MATCH"]) })
    expect(assessMatch(b("bakeries"), q)).toMatchObject({ parts: { category: 25 }, reasons: expect.arrayContaining(["CATEGORY_RELATED"]) })
    expect(assessMatch(b("banks"), q)).toMatchObject({ parts: { category: 5 }, reasons: expect.arrayContaining(["CATEGORY_DIFFERENT"]) })
  })
  it("explains the new reason in both languages", () => {
    expect(QUALITY_I18N.ar.reason.CATEGORY_RELATED).toBeTruthy()
    expect(QUALITY_I18N.en.reason.CATEGORY_RELATED).toBeTruthy()
  })
})

describe("search keywords on the request", () => {
  const base = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requestedCount: 10, requirePhone: false, requireWebsite: false }

  it("trims, de-duplicates (Arabic-normalized) and caps the keywords, keeping their order", () => {
    expect(canonicalTerms([" مطعم ", "مطعم", "مشويات", "x", "restaurant"])).toEqual(["مطعم", "مشويات", "restaurant"])
    expect(canonicalTerms(["مستشفى", "مستشفي"])).toEqual(["مستشفى"])
    expect(canonicalTerms([])).toBeNull()
    expect(canonicalTerms(Array.from({ length: 20 }, (_, i) => `كلمة ${i}`))).toHaveLength(15)
  })

  it("keeps the old query hash when no keywords are sent, and changes it (by order) when they are", () => {
    const plain = canonicalizeQuery(base)
    expect(plain.searchTerms).toBeNull()
    const withTerms = canonicalizeQuery({ ...base, searchTerms: ["مطعم", "مشويات"] })
    const reordered = canonicalizeQuery({ ...base, searchTerms: ["مشويات", "مطعم"] })
    expect(queryHash(plain)).toBe(queryHash({ ...plain, searchTerms: undefined }))
    expect(queryHash(withTerms)).not.toBe(queryHash(plain))
    expect(queryHash(withTerms)).not.toBe(queryHash(reordered))
  })

  it("accepts keywords alone (no type picked) and resolves a type from them when it can", () => {
    const q = canonicalizeQuery({ ...base, categoryKey: null, searchTerms: ["مخبز بلدي"] })
    expect(q.categoryKey).toBe("bakeries")
    expect(() => canonicalizeQuery({ ...base, categoryKey: null })).toThrow()
  })
})

describe("Outscraper: one search per keyword, in order", () => {
  const query = { intent: "BUSINESS" as const, categoryKey: "restaurants", keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city", requirePhone: false, requireWebsite: false }
  const place = (i: number) => ({ name: `مطعم ${i}`, place_id: `p${i}`, phone: "+20 2 2222 0000", full_address: "مدينة نصر، القاهرة", category: "Restaurant" })
  const ctx = (sizes: number[]) => {
    const bodies: { query: string[]; skipPlaces: number }[] = []
    let n = 0
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)))
      const len = sizes[n++] ?? 0
      return new Response(JSON.stringify({ status: "Success", data: [Array.from({ length: len }, (_, i) => place(n * 100 + i))] }), { status: 200, headers: { "Content-Type": "application/json" } })
    }) as typeof fetch
    const c: ProviderContext = { config: { timeoutMs: 30000 } as ProviderRuntimeConfig, signal: new AbortController().signal, fetchImpl, getSecret: (k) => (k === "OUTSCRAPER_API_KEY" ? "k" : undefined) }
    return { c, bodies }
  }
  const input = (q: typeof query & { searchTerms?: string[] | null }, cursor: string | null) => ({ query: q, jobId: "j", userId: "u", limit: 20, cursor, isDemoJob: false })

  it("falls back to the category term without keywords (unchanged behaviour)", () => {
    expect(outscraperSearchTerms(query)).toEqual(["restaurant"])
    expect(outscraperQueryText(query)).toBe("restaurant, Nasr City, Cairo, Egypt")
  })

  it("pages a keyword until a short page, then moves to the next keyword, then stops", async () => {
    const q = { ...query, searchTerms: ["مطعم", "مشويات"] }
    const { c, bodies } = ctx([20, 5, 3])
    const p1 = await outscraperProvider.search(input(q, null), c)
    expect(p1.nextCursor).toBe("20")
    const p2 = await outscraperProvider.search(input(q, p1.nextCursor), c)
    expect(p2.nextCursor).toBe("1:0")
    const p3 = await outscraperProvider.search(input(q, p2.nextCursor), c)
    expect(p3.nextCursor).toBeNull()
    expect(bodies.map((b) => [b.query[0], b.skipPlaces])).toEqual([
      ["مطعم, Nasr City, Cairo, Egypt", 0],
      ["مطعم, Nasr City, Cairo, Egypt", 20],
      ["مشويات, Nasr City, Cairo, Egypt", 0],
    ])
  })

  it("reads old numeric cursors as the first keyword and ignores cursors past the last one", async () => {
    expect(parseOutscraperCursor("40")).toEqual({ term: 0, skip: 40 })
    expect(parseOutscraperCursor("2:20")).toEqual({ term: 2, skip: 20 })
    expect(parseOutscraperCursor(null)).toEqual({ term: 0, skip: 0 })
    const { c, bodies } = ctx([])
    const page = await outscraperProvider.search(input({ ...query, searchTerms: ["مطعم"] }, "3:0"), c)
    expect(page).toMatchObject({ items: [], nextCursor: null })
    expect(bodies).toHaveLength(0)
  })
})

describe("keywords travel through links and drafts", () => {
  it("prefill reads ?terms= (cleaned, max 8) and leaves it null when absent", () => {
    expect(parseCampaignPrefill({ category: "restaurants", gov: "cairo", terms: "مطعم| مشويات |x|مطعم" }).searchTerms).toEqual(["مطعم", "مشويات"])
    expect(parseCampaignPrefill({ category: "restaurants", gov: "cairo" }).searchTerms).toBeNull()
  })

  it("resume links and draft builder links carry them", () => {
    const link = builderLink(
      { intent: "BUSINESS", mode: "BASIC", profileId: null, offer: null, categoryKey: "restaurants", keywords: null, searchTerms: ["مطعم", "a|b"], governorateKey: "cairo", cityKey: null, districtKey: null, count: 25, requirePhone: false, requireWebsite: false, research: 0, campaignName: null },
      { step: "review" },
    )
    expect(new URL(link, "https://x").searchParams.get("terms")).toBe("مطعم|a b")
    expect(new URL(builderUrl({ offer: "x", categoryKey: "cafes", keywords: null, terms: ["كافيه", "قهوة"], governorateKey: "giza", cityKey: null }), "https://x").searchParams.get("terms")).toBe("كافيه|قهوة")
  })

  it("drafts keep cleaned keywords and older drafts load without them", () => {
    expect(cleanTerms(["  مطعم  ", "مطعم", "x", 5, "a|b"])).toEqual(["مطعم", "a b"])
    const d = makeDraft({ industry: null, offer: "كاميرات", categoryKey: "cafes", keywords: null, governorateKey: "giza", cityKey: null, source: "start", terms: ["كافيه"] })
    expect(d.terms).toEqual(["كافيه"])
    const { terms: _t, ...old } = d
    expect(normalizeDraft(old)?.terms).toBeNull()
  })
})

describe("onboarding inputs", () => {
  it("business-type picker shows the chosen type with its field, or the customer's own words", () => {
    const html = renderToStaticMarkup(<BusinessTypePicker id="t" categoryKey="bakeries" customText="" onChange={() => {}} />)
    expect(html).toMatch(/role="combobox"/)
    expect(text(html)).toContain("مخابز وأفران")
    expect(text(html)).toContain("أكل ومشروبات")
    const custom = text(renderToStaticMarkup(<BusinessTypePicker categoryKey={null} customText="محلات تحف" onChange={() => {}} />))
    expect(custom).toContain("محلات تحف")
    expect(custom).toContain("نوع مكتوب بكلامك")
    expect(text(renderToStaticMarkup(<BusinessTypePicker categoryKey={null} customText="" onChange={() => {}} />))).toContain("دوّر على نوع النشاط")
  })

  it("search matches Arabic spelling variants and English names", () => {
    expect(matchScore("مستشفي", ["مستشفيات", "hospital"])).toBeGreaterThan(0)
    expect(matchScore("hosp", ["مستشفيات", "Hospitals"])).toBe(1)
    expect(matchScore("حلويات شرقية", ["محلات حلويات", "حلويات شرقية"])).toBeGreaterThan(0)
    expect(matchScore("بنك", ["مطاعم", "restaurant"])).toBe(0)
  })

  it("keyword chips are numbered in search order, removable, with one-tap suggestions", () => {
    const html = renderToStaticMarkup(<KeywordInput value={["مطعم", "restaurant"]} onChange={() => {}} suggestions={["مطعم", "restaurant", "مشويات"]} defaults={["مطعم"]} ordered ariaLabel="كلمات" />)
    const t = text(html)
    expect(t).toMatch(/1 مطعم/)
    expect(t).toMatch(/2 restaurant/)
    expect(html).toContain('aria-label="شيل «مطعم»"')
    expect(t).toContain("اقتراحات:")
    expect(t).toContain("مشويات")
    expect(t).toContain("رجّع المقترح")
  })

  it("every type's extra keywords point at a real type", () => {
    for (const k of Object.keys(EXTRA_KEYWORDS)) expect(getCategory(k), k).not.toBeNull()
    for (const c of CATEGORIES) expect(EXTRA_KEYWORDS[c.key]?.length, c.key).toBeGreaterThan(0)
  })

  it("long suggestion lists start collapsed with «عرض الكل» and offer «ضيف الكل»", () => {
    const many = Array.from({ length: 14 }, (_, i) => `كلمة ${i}`)
    const t = text(renderToStaticMarkup(<KeywordInput value={[]} onChange={() => {}} suggestions={many} />))
    expect(t).toContain("كلمة 9")
    expect(t).not.toContain("كلمة 10")
    expect(t).toContain("عرض الكل (14)")
    expect(t).toContain("ضيف الكل")
  })

  it("multiple-choice filters are a select showing the chosen option (not a row of buttons)", () => {
    const html = renderToStaticMarkup(
      <LeadFilters value={{ minActivity: "medium" }} onChange={() => {}} support={{ statuses: "LOCAL", minRating: "LOCAL", minReviews: "LOCAL", verified: "LOCAL", includeTerms: "LOCAL", excludeTerms: "LOCAL" }} open onToggle={() => {}} />,
    )
    expect(html).toContain('aria-label="الأدلة على إن النشاط شغال"')
    expect(html).toMatch(/role="combobox"[^>]*aria-label="الأدلة على إن النشاط شغال"|aria-label="الأدلة على إن النشاط شغال"[^>]*role="combobox"/)
    expect(text(html)).toContain("متوسطة أو أقوى")
    expect(html).not.toMatch(/role="radio"/)
    const select = renderToStaticMarkup(<ChoiceSelect label="x" value="b" onChange={() => {}} options={[{ v: "a", label: "أول" }, { v: "b", label: "تاني", tag: { label: "شرط", tone: "hard" } }]} />)
    expect(text(select)).toContain("تاني")
    expect(text(select)).toContain("شرط")
  })

  it("rating is shown as stars with a readable value; review count as a stepped slider", () => {
    const stars = renderToStaticMarkup(<StarRatingInput id="r" value={4.5} onChange={() => {}} label="أقل تقييم" anyLabel="أي تقييم" clearLabel="امسح" valueText={(n) => `${n} نجوم أو أكتر`} />)
    expect(stars).toMatch(/role="slider"/)
    expect(stars).toContain('aria-valuenow="4.5"')
    expect(stars).toContain('aria-valuetext="4.5 نجوم أو أكتر"')
    expect((stars.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(10)
    const none = renderToStaticMarkup(<StarRatingInput value={null} onChange={() => {}} label="Minimum rating" anyLabel="Any rating" clearLabel="Clear" valueText={(n) => `${n}+ stars`} locale="en" />)
    expect(none).toContain('aria-valuetext="Any rating"')
    expect(none).toContain('dir="ltr"')
    const reviews = text(renderToStaticMarkup(<ReviewCountInput value={60} onChange={() => {}} label="أقل عدد تقييمات" anyLabel="أي عدد" valueText={(n) => `${n} تقييم أو أكتر`} />))
    // 60 sits between stops: the slider shows the nearest stop below it.
    expect(reviews).toContain("50 تقييم أو أكتر")
  })
})

describe("several business types in one campaign", () => {
  const base = { intent: "BUSINESS" as const, mode: "PAID" as const, governorateKey: "cairo", requestedCount: 10, requirePhone: false, requireWebsite: false }

  it("mixes every type's strongest keywords first, without repeats", () => {
    const h = hybridKeywords(["restaurants", "cafes"])
    expect(h.slice(0, 4)).toEqual(["مطعم", "كافيه", "restaurant", "cafe"])
    expect(new Set(h).size).toBe(h.length)
    // ~3 per type, at least the single-type default, own words first.
    expect(defaultSearchTermsFor(["restaurants", "cafes", "bakeries"])).toHaveLength(9)
    expect(defaultSearchTermsFor(["restaurants"])).toHaveLength(DEFAULT_KEYWORD_COUNT)
    expect(defaultSearchTermsFor(["restaurants"], "مطاعم حلال")[0]).toBe("مطاعم حلال")
    expect(defaultSearchTermsFor(["restaurants", "cafes", "bakeries", "gyms", "hotels"]).length).toBeLessThanOrEqual(15)
  })

  it("keeps all types on the query (main one first) and in the hash; one type stays as before", () => {
    const q = canonicalizeQuery({ ...base, categoryKeys: ["cafes", "restaurants", "cafes"] })
    expect(q.categoryKey).toBe("cafes")
    expect(q.categoryKeys).toEqual(["cafes", "restaurants"])
    const single = canonicalizeQuery({ ...base, categoryKey: "cafes" })
    expect(single.categoryKeys).toBeNull()
    expect(queryHash(single)).toBe(queryHash(canonicalizeQuery({ ...base, categoryKey: "cafes", categoryKeys: ["cafes"] })))
    expect(queryHash(q)).not.toBe(queryHash(single))
    expect(() => canonicalizeQuery({ ...base, categoryKeys: ["cafes", "nope"] })).toThrow()
  })

  it("a business matching any chosen type is a match", () => {
    const b: MatchInput = { displayName: "x", rawCategories: [], categoryKey: "bakeries", categoryFromQuery: false, governorateKey: "cairo", cityKey: null, districtKey: null, geoFromQuery: false }
    const q = { categoryKey: "gyms", categoryKeys: ["gyms", "bakeries"], governorateKey: "cairo", cityKey: null, districtKey: null, keywords: null }
    expect(assessMatch(b, q).parts.category).toBe(40)
    expect(assessMatch(b, { ...q, categoryKeys: null }).parts.category).toBe(5)
  })

  it("without keywords, Outscraper searches each type's own term", () => {
    expect(outscraperSearchTerms({ intent: "BUSINESS", categoryKey: "cafes", categoryKeys: ["cafes", "gyms"], keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: null, districtKey: null, requirePhone: false, requireWebsite: false })).toEqual(["cafe", "gym"])
  })

  it("links, drafts and labels carry all the types", () => {
    expect(parseCampaignPrefill({ category: "cafes", types: "cafes|gyms|nope", gov: "cairo" }).categoryKeys).toEqual(["cafes", "gyms"])
    expect(parseCampaignPrefill({ types: "gyms|cafes", gov: "cairo" }).categoryKey).toBe("gyms")
    expect(new URL(builderUrl({ offer: "x", categoryKey: "cafes", categoryKeys: ["cafes", "gyms"], keywords: null, governorateKey: "giza", cityKey: null }), "https://x").searchParams.get("types")).toBe("cafes|gyms")
    const d = makeDraft({ industry: null, offer: "x", categoryKey: "cafes", categoryKeys: ["cafes", "gyms", "BAD KEY"], keywords: null, governorateKey: "giza", cityKey: null, source: "start" })
    expect(d.categoryKeys).toEqual(["cafes", "gyms"])
    expect(targetLabelOf(["cafes", "gyms"], null)).toBe("كافيهات + جيمات")
    expect(targetLabelOf("cafes", null)).toBe("كافيهات")
  })

  it("the picker shows a chip per chosen type and the customer's own words", () => {
    const t = text(renderToStaticMarkup(<BusinessTypesPicker categoryKeys={["cafes", "gyms"]} customText="محلات تحف" onChange={() => {}} />))
    expect(t).toContain("كافيهات")
    expect(t).toContain("جيمات")
    expect(t).toContain("محلات تحف")
    expect(t).toContain("ضيف نوع نشاط تاني")
    const full = text(renderToStaticMarkup(<BusinessTypesPicker categoryKeys={["cafes", "gyms"]} customText="" max={2} onChange={() => {}} />))
    expect(full).toContain("وصلت للحد")
  })
})
