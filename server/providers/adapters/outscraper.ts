import { geoQueryText } from "../../taxonomy/geo"
import { getCategory } from "../../taxonomy/categories"
import type { CanonicalQuery } from "../../search/query"
import { num, providerFetch, str, strList } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderContext, type ProviderPage, type RawBusiness } from "../types"

/**
 * Outscraper — Google Maps search.
 *
 * Protocol (matches Outscraper's official SDK, outscraper-python):
 *   POST {host}/google-maps-search   header X-API-KEY, JSON body
 *   { query: [..], organizationsPerQueryLimit, skipPlaces (multiple of 20),
 *     language, region, dropDuplicates, fields, async }
 * Hosts are tried in order on network/TLS failures:
 *   api.app.outscraper.com → api.app.outscraper.cloud → api.outscraper.net
 * A sync response carries `data` (one array of places per query). If the
 * server decides to run the task asynchronously it returns
 * { id, status: "Pending" }; we poll GET {host}/requests/{id} every 5 s
 * until the status changes (bounded by the provider timeout).
 * Errors arrive as { error: true, errorMessage }.
 *
 * Pricing: first 500 places/month free, then ≈$3 per 1,000 (verify).
 * Rights: Google-Maps-derived content — display-only until reviewed.
 */

const ENV_KEY = "OUTSCRAPER_API_KEY"
const HOSTS = ["https://api.app.outscraper.com", "https://api.app.outscraper.cloud", "https://api.outscraper.net"]
const PAGE_STEP = 20
const MAX_PAGE = 100
/** Outscraper's SDK polls every 5 s; OUTSCRAPER_POLL_MS exists for tests only. */
const pollMs = () => Number(process.env.OUTSCRAPER_POLL_MS) || 5000
/** Only the fields we map — smaller, faster responses. */
const FIELDS = ["name", "full_address", "phone", "site", "category", "type", "subtypes", "latitude", "longitude", "place_id", "google_id", "business_status"].join(",")

export function outscraperHosts(): string[] {
  const override = (process.env.OUTSCRAPER_BASE_URL || "").split(",").map((u) => u.trim().replace(/\/$/, "")).filter(Boolean)
  return override.length ? override : HOSTS
}

export function mapOutscraperItem(it: Record<string, unknown>): RawBusiness | null {
  const name = str(it.name)
  if (!name) return null
  const phones = [str(it.phone), ...strList(it.phones)].filter((x): x is string => !!x)
  const emails = [str(it.email_1), str(it.email_2), str(it.email_3)].filter((x): x is string => !!x)
  const socials = [str(it.facebook), str(it.instagram), str(it.linkedin), str(it.twitter)].filter((x): x is string => !!x)
  const status = str(it.business_status)
  return {
    externalId: str(it.place_id) ?? str(it.google_id),
    name,
    categories: [str(it.category), str(it.type), ...strList(it.subtypes)].filter((x): x is string => !!x),
    address: str(it.full_address) ?? str(it.address),
    lat: num(it.latitude),
    lng: num(it.longitude),
    phones: [...new Set(phones)],
    website: str(it.site) ?? str(it.website),
    emails,
    socialLinks: socials,
    permanentlyClosed: status === "CLOSED_PERMANENTLY",
  }
}

export function parseOutscraperResponse(body: unknown): Record<string, unknown>[] {
  const data = (body as { data?: unknown })?.data
  if (!Array.isArray(data)) throw new ProviderError("missing data array", "BAD_RESPONSE", false)
  // data is an array (one entry per query) of arrays of places.
  return data.flatMap((d) => (Array.isArray(d) ? d : [d])).filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
}

/** Search text: keywords (or the category's English term) + English location. */
export function outscraperQueryText(q: CanonicalQuery): string {
  const cat = getCategory(q.categoryKey)
  const term = [q.keywords, cat?.providerTerms.en].filter(Boolean)[0] ?? "business"
  return `${term}, ${geoQueryText(q, "en")}`
}

/**
 * Page size for this call. Outscraper wants skipPlaces in multiples of 20,
 * so full pages are rounded down to a multiple of 20. A smaller request
 * (e.g. the free quota only has 13 places left) is sent as-is and ends
 * paging, so the next skip never has to be a non-multiple of 20.
 */
export function outscraperPageSize(limit: number): { size: number; canContinue: boolean } {
  const capped = Math.max(1, Math.min(MAX_PAGE, Math.floor(limit)))
  if (capped < PAGE_STEP) return { size: capped, canContinue: false }
  return { size: Math.floor(capped / PAGE_STEP) * PAGE_STEP, canContinue: true }
}

type OutscraperBody = { id?: string; status?: string; data?: unknown; error?: unknown; errorMessage?: string }

function throwIfError(body: OutscraperBody) {
  if (!body?.error) return
  const msg = String(body.errorMessage || "request failed").slice(0, 160)
  const auth = /api key|token|unauthori[sz]ed|credit|balance|payment|billing|blocked/i.test(msg)
  throw new ProviderError(`outscraper: ${msg}`, auth ? "AUTH" : "UPSTREAM", !auth)
}

/** Call one endpoint, falling back to the next host only on network-level failures. */
async function call(ctx: ProviderContext, path: string, init: { method: "GET" | "POST"; body?: string; timeoutMs: number }, key: string): Promise<OutscraperBody> {
  let lastError: unknown = null
  for (const host of outscraperHosts()) {
    try {
      return (await providerFetch(ctx.fetchImpl, `${host}${path}`, {
        method: init.method,
        headers: { "X-API-KEY": key, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), client: "Gowasel" },
        body: init.body,
        timeoutMs: init.timeoutMs,
        parentSignal: ctx.signal,
      })) as OutscraperBody
    } catch (e) {
      lastError = e
      // HTTP-level answers (auth, 4xx, 5xx, bad JSON) come from Outscraper itself: don't hop hosts.
      const networkLevel = e instanceof ProviderError && e.kind === "UPSTREAM" && !/^(upstream \d+|request failed \(\d+\))/.test(e.message)
      if (ctx.signal.aborted || !networkLevel) throw e
    }
  }
  throw lastError instanceof ProviderError ? lastError : new ProviderError("all Outscraper hosts failed", "UPSTREAM", true)
}

export const outscraperProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "outscraper",
    pricing: {
      model: "FREE_TIER",
      // Vendor: first 500 places/month free, then ~$3 per 1,000 (verify on the pricing page).
      freeQuota: { unit: "records", perMonth: 480 },
      summary: "Free: first 500 Google Maps places per month. Then about $3 per 1,000 places.",
      pricingUrl: "https://outscraper.com/pricing/",
    },
    displayName: "Outscraper — Google Maps search",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "coordinates", "place_id"],
    maxPageSize: MAX_PAGE,
    supportsPaging: true,
    requiresCredentials: true,
    credentialEnvVars: [ENV_KEY],
    docsUrl: "https://app.outscraper.com/api-docs",
    rightsSummary:
      "Vendor-scraped Google Maps content. Commercial storage/export/resale rights are NOT established by the vendor's availability. Review Outscraper ToS and Google terms before enabling export/reuse.",
    defaultRights: {
      // Conservative until an admin records a rights review.
      contentUses: ["DISPLAY"],
      identifierUses: ["DISPLAY", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
      attribution: "Google Maps (via Outscraper)",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) throw new ProviderError(`${ENV_KEY} not configured`, "CONFIG", false)
    const skip = input.cursor ? Number(input.cursor) || 0 : 0
    const { size, canContinue } = outscraperPageSize(input.limit)
    const deadline = Date.now() + ctx.config.timeoutMs
    const payload = {
      query: [outscraperQueryText(input.query)],
      language: "ar",
      region: "EG",
      organizationsPerQueryLimit: size,
      skipPlaces: skip,
      dropDuplicates: true,
      async: false,
      fields: FIELDS,
    }
    let body = await call(ctx, "/google-maps-search", { method: "POST", body: JSON.stringify(payload), timeoutMs: ctx.config.timeoutMs }, key)
    throwIfError(body)

    // Long tasks may be turned async by Outscraper: poll until done.
    let polls = 0
    while (body?.status === "Pending" && body.id) {
      if (Date.now() + pollMs() > deadline) throw new ProviderError("outscraper task still pending at timeout", "TIMEOUT", true)
      await new Promise((r) => setTimeout(r, pollMs()))
      if (ctx.signal.aborted) throw new ProviderError("cancelled", "TIMEOUT", false)
      polls++
      body = await call(ctx, `/requests/${encodeURIComponent(body.id)}`, { method: "GET", timeoutMs: Math.max(5000, deadline - Date.now()) }, key)
      throwIfError(body)
    }

    const rawItems = parseOutscraperResponse(body)
    const items = rawItems.map(mapOutscraperItem).filter((x): x is RawBusiness => !!x)
    return {
      items,
      nextCursor: canContinue && rawItems.length >= size ? String(skip + size) : null,
      usage: { requests: 1 + polls, queries: 1, runs: 1, rawRecords: rawItems.length, detailCalls: 0, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) return { ok: false, message: `${ENV_KEY} missing`, latencyMs: 0 }
    const started = Date.now()
    try {
      // Request history is free to read and proves the key works.
      await call(ctx, "/requests?type=finished", { method: "GET", timeoutMs: 15_000 }, key)
      return { ok: true, message: "API key valid", latencyMs: Date.now() - started }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "health check failed", latencyMs: Date.now() - started }
    }
  },
}
