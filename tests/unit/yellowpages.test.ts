import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  decodeEntities,
  listingPath,
  normalizeAr,
  parseCursor,
  parseListingPage,
  parsePhones,
  parseProfilePage,
  resetYellowPagesState,
  spellingVariants,
  toRawBusiness,
  yellowPagesProvider,
  ypSlug,
  YP_CATEGORIES,
  ypTerms,
} from "@/server/providers/adapters/yellowPages"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { CORE_CATEGORY_KEYS } from "../data/core-categories"
import type { ProviderContext, ProviderRuntimeConfig } from "@/server/providers/types"

/** Synthetic markup mirroring the site's listing structure (fictitious data). */
function listing(id: number, name: string, opts: { website?: string; phone?: boolean } = {}) {
  return `<company-result-${id}-1 class="row item-row" style="display:block;">
  <div class="col-xs-12 item-details"><div class="item-top-details"><div class="flex-grow-1"><div class="flex">
  <a class="item-title" href="//yellowpages.com.eg/ar/profile/x-${id}/${id}?position=1&key=k">${name}</a></div>
  <div class="address-div"><span class="address"><a class="address-text" href="#"> <span> , ${id} ش التجربة, مدينة نصر, القاهرة.</span> </a></span></div>
  <div class="cat-key-div"><span class="onlyOne"><strong> التصنيفات: </strong><span class="cat-key-font"><span class="category"> <a href="/ar/category/x">مطاعم</a> </span></span></span>
  <span class="search-keywords"><span class="category"><a>keyword-not-a-category</a></span></span></div>
  </div></div></div>
  <div class="col-xs-12 item-action-btns" data-company-id="${id}">
  ${opts.phone === false ? "" : `<span class="call-us-click" data-tooltip-phones="/ar/getPhones/${id}/false">التليفون</span>`}
  ${opts.website ? `<a class="website" target="_blank" href="${opts.website}"><i class="fa fa-globe"></i> الموقع </a>` : ""}
  </div></company-result-${id}-1>`
}
const AD = `<div class="row item-row search-ads" data-serviceCode="YSRB"><a class="item-title" href="{{link}}">{{company_name}}</a></div>`
function page(items: string[], maxPage = 3) {
  const pager = Array.from({ length: maxPage }, (_, i) => `<a href="/ar/category/x/p${i + 1}">${i + 1}</a>`).join("")
  return `<html><body>${items.join("\n")}${AD}<ul class="pagination">${pager}</ul></body></html>`
}

type Route = (path: string) => Response
function ctx(route: Route) {
  const seen: string[] = []
  const fetchImpl = (async (url: string | URL | Request) => {
    const u = new URL(String(url))
    seen.push(decodeURIComponent(u.pathname))
    return route(decodeURIComponent(u.pathname))
  }) as typeof fetch
  const c: ProviderContext = { config: { timeoutMs: 30000 } as ProviderRuntimeConfig, signal: new AbortController().signal, fetchImpl, getSecret: () => undefined }
  return { ctx: c, seen }
}
const html = (s: string, status = 200) => new Response(s, { status, headers: { "Content-Type": "text/html" } })
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "Content-Type": "application/json" } })
const ROBOTS = "User-agent: *\nDisallow: /admin/\nDisallow: /print_details\n"

const query = { intent: "BUSINESS" as const, categoryKey: "restaurants", keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city", requirePhone: false, requireWebsite: false }

beforeEach(() => {
  process.env.YELLOWPAGES_MIN_INTERVAL_MS = "0"
  resetYellowPagesState()
})

describe("Yellow Pages helpers", () => {
  it("maps the original categories exactly and every other type to a search", () => {
    for (const k of CORE_CATEGORY_KEYS) expect(YP_CATEGORIES[k]?.length, k).toBeGreaterThan(0)
    for (const c of CATEGORIES) expect(ypTerms({ categoryKey: c.key, keywords: null }).length, c.key).toBeGreaterThan(0)
    expect(ypTerms({ categoryKey: "bakeries", keywords: null })).toEqual([{ mode: "search", name: "مخبز" }])
    expect(ypTerms({ categoryKey: "bakeries", keywords: "فرن" })).toEqual([{ mode: "search", name: "فرن" }])
  })
  it("decodes entities and normalises Arabic spelling", () => {
    expect(decodeEntities("A &amp; B &#1605; &quot;x&quot;")).toBe('A & B م "x"')
    expect(normalizeAr("المعادى")).toBe(normalizeAr("المعادي"))
    expect(spellingVariants("المعادي")).toContain("المعادى")
  })
  it("builds site slugs and paths like the site's own search form", () => {
    expect(decodeURIComponent(ypSlug("مدينة نصر"))).toBe("مدينة-نصر")
    expect(decodeURIComponent(listingPath({ mode: "category", name: "مطاعم" }, { placeId: "3256", label: "مدينة نصر" }, 2))).toBe("/ar/category/مدينة-نصر-مطاعم/3256/p2")
    expect(decodeURIComponent(listingPath({ mode: "search", name: "مصنع" }, null, 1))).toBe("/ar/search/مصنع/p1")
  })
  it("parses cursors with sane defaults", () => {
    expect(parseCursor(null)).toEqual({ term: 0, page: 1, offset: 0 })
    expect(parseCursor("1.3.7")).toEqual({ term: 1, page: 3, offset: 7 })
  })
  it("flattens and dedupes phone arrays", () => {
    expect(parsePhones([["0103-0006-051", "19638"], [], ["0103-0006-051"]])).toEqual(["0103-0006-051", "19638"])
    expect(parsePhones([[], [], []])).toEqual([])
  })
})

describe("listing page parser", () => {
  it("extracts organic listings, skips ad templates, reads max page", () => {
    const { listings, maxPage } = parseListingPage(page([listing(11, "مطعم &amp; كافيه", { website: "https://a.example/" }), listing(12, "مطعم ب", { phone: false })], 84))
    expect(maxPage).toBe(84)
    expect(listings).toHaveLength(2)
    expect(listings[0]).toMatchObject({ companyId: "11", name: "مطعم & كافيه", website: "https://a.example/", hasPhone: true, categories: ["مطاعم"] })
    expect(listings[0].address).toBe("11 ش التجربة, مدينة نصر, القاهرة")
    expect(listings[0].profileUrl).toBe("https://yellowpages.com.eg/ar/profile/x-11/11")
    expect(listings[1]).toMatchObject({ companyId: "12", website: null, hasPhone: false })
  })
  it("never treats the site's own links as a business website", () => {
    const { listings } = parseListingPage(page([listing(13, "x", { website: "http://www.yellowmedia.com.eg/ar/advertise" })]))
    expect(listings[0].website).toBeNull()
  })
  it("maps to RawBusiness with a namespaced id", () => {
    const { listings } = parseListingPage(page([listing(14, "مطعم")]))
    expect(toRawBusiness(listings[0], ["0100"])).toMatchObject({ externalId: "yp:14", phones: ["0100"], emails: [] })
  })
})

describe("Yellow Pages adapter (mocked site)", () => {
  const route = (overrides: Partial<Record<string, Response>> = {}): Route => (path) => {
    if (overrides[path]) return overrides[path]!
    if (path === "/robots.txt") return html(ROBOTS)
    if (path.startsWith("/ar/suggestPlace/")) {
      const text = path.slice("/ar/suggestPlace/".length).replace(/-/g, " ")
      return text === "مدينة نصر" ? json([{ label: "مدينة نصر", type: "منطقة", conc_placeid_typeid: "3256" }]) : json([])
    }
    if (path.startsWith("/ar/category/")) return html(page(Array.from({ length: 20 }, (_, i) => listing(100 + i, `مطعم ${i}`)), 2))
    if (path.startsWith("/ar/getPhones/")) return json([["0100-000-0" + path.split("/")[3].slice(-2)], [], []])
    return html("", 404)
  }

  it("resolves the place, scrapes a page and fetches phones only for returned rows", async () => {
    const { ctx: c, seen } = ctx(route())
    const res = await yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 3, cursor: null, isDemoJob: false }, c)
    expect(res.items).toHaveLength(3)
    expect(res.items[0]).toMatchObject({ externalId: "yp:100", name: "مطعم 0", phones: ["0100-000-000"] })
    expect(seen.filter((p) => p.startsWith("/ar/getPhones/"))).toHaveLength(3)
    expect(seen).toContain("/ar/category/مدينة-نصر-مطاعم/3256/p1")
    expect(res.nextCursor).toBe("0.1.3")
    expect(res.usage.detailCalls).toBe(3)
  })

  it("continues mid-page, then moves to the next page", async () => {
    const { ctx: c } = ctx(route())
    const mid = await yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 17, cursor: "0.1.3", isDemoJob: false }, c)
    expect(mid.items[0].externalId).toBe("yp:103")
    expect(mid.nextCursor).toBe("0.2.0")
  })

  it("moves on to the next mapped category after the last page", async () => {
    const { ctx: c } = ctx(route())
    const q = { ...query, categoryKey: "schools" }
    const res = await yellowPagesProvider.search({ query: q, jobId: "j", userId: "u", limit: 20, cursor: "0.2.0", isDemoJob: false }, c)
    expect(res.nextCursor).toBe("1.1.0")
  })

  it("falls back to the city when the district isn't on the site, via spelling variants", async () => {
    const calls: string[] = []
    const { ctx: c } = ctx((path) => {
      calls.push(path)
      if (path.startsWith("/ar/suggestPlace/")) {
        const text = path.slice("/ar/suggestPlace/".length).replace(/-/g, " ")
        if (text === "القاهرة") return json([{ label: "القاهرة", type: "مدينة", conc_placeid_typeid: "213" }])
        return json([])
      }
      return route()(path)
    })
    const res = await yellowPagesProvider.search({ query: { ...query, districtKey: "maadi" }, jobId: "j", userId: "u", limit: 1, cursor: null, isDemoJob: false }, c)
    expect(res.items).toHaveLength(1)
    expect(calls.some((p) => p.includes("المعادى"))).toBe(true)
    expect(calls).toContain("/ar/category/القاهرة-مطاعم/213/p1")
  })

  it("respects robots.txt", async () => {
    const { ctx: c } = ctx(route({ "/robots.txt": html("User-agent: *\nDisallow: /ar/category/\n") }))
    await expect(yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 3, cursor: null, isDemoJob: false }, c)).rejects.toMatchObject({ kind: "CONFIG" })
  })

  it("stops on a block (403) instead of hammering the site", async () => {
    const { ctx: c } = ctx(() => html("blocked", 403))
    await expect(yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 3, cursor: null, isDemoJob: false }, c)).rejects.toMatchObject({ kind: "AUTH", retryable: false })
  })

  describe("profile details (opt-in)", () => {
    const PROFILE = `<html><body><a class="website" href="https://real-biz.example">الموقع</a>
      <a href="https://www.facebook.com/realbiz">fb</a><a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
      <a href="https://yellowpages.com.eg/ar/x">yp</a></body></html>`
    const withProfiles = () => route({ "/ar/profile/x-100/100": html(PROFILE), "/ar/profile/x-101/101": html(PROFILE) })
    afterEach(() => {
      delete process.env.YELLOWPAGES_PROFILE_DETAILS
      delete process.env.YELLOWPAGES_MAX_PROFILES_PER_PAGE
    })
    it("parses website and social links, ignoring share and site links", () => {
      expect(parseProfilePage(PROFILE)).toEqual({ website: "https://real-biz.example", socialLinks: ["https://www.facebook.com/realbiz"] })
    })
    it("is off by default", async () => {
      const { ctx: c, seen } = ctx(withProfiles())
      await yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 2, cursor: null, isDemoJob: false }, c)
      expect(seen.some((s) => s.startsWith("/ar/profile/"))).toBe(false)
    })
    it("when enabled, fetches only missing-website listings, capped per page, and caches", async () => {
      process.env.YELLOWPAGES_PROFILE_DETAILS = "1"
      process.env.YELLOWPAGES_MAX_PROFILES_PER_PAGE = "1"
      const { ctx: c, seen } = ctx(withProfiles())
      const res = await yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 2, cursor: null, isDemoJob: false }, c)
      expect(seen.filter((s) => s.startsWith("/ar/profile/"))).toEqual(["/ar/profile/x-100/100"])
      expect(res.items[0]).toMatchObject({ website: "https://real-biz.example", socialLinks: ["https://www.facebook.com/realbiz"] })
      expect(res.items[1].website).toBeNull()
      const again = ctx(withProfiles())
      await yellowPagesProvider.search({ query, jobId: "j", userId: "u", limit: 1, cursor: null, isDemoJob: false }, again.ctx)
      expect(again.seen.some((s) => s.startsWith("/ar/profile/"))).toBe(false)
    })
  })

  it("health check uses the cheap place lookup", async () => {
    const { ctx: c, seen } = ctx(() => json([{ label: "القاهرة", conc_placeid_typeid: "213" }]))
    expect((await yellowPagesProvider.healthCheck(c)).ok).toBe(true)
    expect(seen[0]).toContain("/ar/suggestPlace/")
  })
})
