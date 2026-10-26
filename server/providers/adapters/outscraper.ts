import { geoQueryText } from "../../taxonomy/geo"
import { getCategory } from "../../taxonomy/categories"
import type { CanonicalQuery } from "../../search/query"
import { num, str, strList } from "../http"
import { ProviderError, type BusinessStatus, type DiscoveryProvider, type ProviderContext, type ProviderPage, type RawBusiness } from "../types"

/**
 * Outscraper — Google Maps search (the only source for new business discovery).
 *
 * Protocol (official OpenAPI spec at app.outscraper.cloud/api-docs + the
 * official outscraper-python SDK, checked 2026-10-25):
 *   POST {host}/google-maps-search   header X-API-KEY, JSON body
 *   { query: [..], organizationsPerQueryLimit, skipPlaces (multiple of 20),
 *     language, region, dropDuplicates, fields, async }
 *   async=true (the API default) → 202 { id, status: "Pending" }; results via
 *   GET {host}/requests/{id} → status Pending | Success | Failure (204 on
 *   failure). Results stay available for 4 hours.
 * Hosts are tried in order on network failures only:
 *   api.app.outscraper.com → api.app.outscraper.cloud → api.outscraper.net
 *
 * Billing (outscraper.com/pricing): per RETURNED place — first 500 places per
 * 30 days free, then $3 / 1,000 up to 100k, $1 / 1,000 after. A search that
 * finds nothing still consumes one place. The task id is kept in the job memo
 * so a worker retry or crash RESUMES the same task instead of paying again.
 *
 * Search phrases: the customer's keywords are searched one after another —
 * a phrase pages until a short page, then the next phrase starts. Later
 * phrases are only fetched while the campaign still needs places, but each
 * request bills at least one place, and repeats across phrases are billed
 * before they are de-duplicated.
 *
 * Filters: the API's server-side \`filters\` parameter only works when language
 * is omitted or "en"; Gomexo searches in Arabic, so every lead filter is
 * applied LOCALLY after retrieval (declared below — extra places may be billed).
 *
 * Rights: Google-Maps-derived content — display-only until an admin records a rights review.
 */

export const OUTSCRAPER_ENV_KEY = "OUTSCRAPER_API_KEY"
const ENV_KEY = OUTSCRAPER_ENV_KEY
const HOSTS = ["https://api.app.outscraper.com", "https://api.app.outscraper.cloud", "https://api.outscraper.net"]
const PAGE_STEP = 20
const MAX_PAGE = 100
/** Results expire 4 h after completion; resubmit a stored task id only if it's younger than this. */
const RESUME_MAX_AGE_MS = 3.5 * 3600_000
/** Outscraper's SDK polls every 5 s; OUTSCRAPER_POLL_MS exists for tests only. */
const pollMs = () => Number(process.env.OUTSCRAPER_POLL_MS) || 5000
/** Only the fields we map — smaller, faster responses. */
const FIELDS = [
  "name", "full_address", "phone", "site", "category", "type", "subtypes", "latitude", "longitude",
  "place_id", "google_id", "business_status", "rating", "reviews", "verified",
].join(",")

export function outscraperHosts(): string[] {
  const override = (process.env.OUTSCRAPER_BASE_URL || "").split(",").map((u) => u.trim().replace(/\/$/, "")).filter(Boolean)
  return override.length ? override : HOSTS
}

/** Status strings as returned (case varies across Outscraper pages) → our enum; unknown → null. */
export function mapBusinessStatus(v: unknown): BusinessStatus | null {
  const s = str(v)?.toUpperCase().replace(/[\s-]+/g, "_")
  return s === "OPERATIONAL" || s === "CLOSED_TEMPORARILY" || s === "CLOSED_PERMANENTLY" ? s : null
}

function bool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v
  if (v === "true" || v === 1) return true
  if (v === "false" || v === 0) return false
  return null
}

/** `subtypes` is a comma-separated string in the API (an array in some exports). */
function subtypeList(v: unknown): string[] {
  if (typeof v === "string") return v.split(",").map((s) => s.trim()).filter(Boolean)
  return strList(v)
}

export function mapOutscraperItem(it: Record<string, unknown>): RawBusiness | null {
  const name = str(it.name)
  if (!name) return null
  const phones = [str(it.phone), ...strList(it.phones)].filter((x): x is string => !!x)
  const status = mapBusinessStatus(it.business_status)
  const rating = num(it.rating)
  const reviewCount = num(it.reviews)
  return {
    externalId: str(it.place_id) ?? str(it.google_id),
    name,
    categories: [...new Set([str(it.category), str(it.type), ...subtypeList(it.subtypes)].filter((x): x is string => !!x))],
    address: str(it.full_address) ?? str(it.address),
    lat: num(it.latitude),
    lng: num(it.longitude),
    phones: [...new Set(phones)],
    website: str(it.site) ?? str(it.website),
    // Emails/social links need paid enrichments we don't request.
    emails: [],
    socialLinks: [],
    permanentlyClosed: status === "CLOSED_PERMANENTLY",
    attributes: {
      rating: rating !== null && rating >= 0 && rating <= 5 ? rating : null,
      reviewCount: reviewCount !== null && reviewCount >= 0 ? Math.floor(reviewCount) : null,
      businessStatus: status,
      verified: bool(it.verified),
    },
  }
}

export function parseOutscraperResponse(body: unknown): Record<string, unknown>[] {
  const data = (body as { data?: unknown })?.data
  if (!Array.isArray(data)) throw new ProviderError("missing data array", "BAD_RESPONSE", false)
  // data is an array (one entry per query) of arrays of places.
  return data.flatMap((d) => (Array.isArray(d) ? d : [d])).filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
}

/**
 * Search phrases in the order they are tried: the customer's keywords when
 * given, else their free text, else the category's English term.
 */
export function outscraperSearchTerms(q: CanonicalQuery): string[] {
  if (q.searchTerms?.length) return q.searchTerms
  if (!q.keywords && q.categoryKeys && q.categoryKeys.length > 1) return q.categoryKeys.map((k) => getCategory(k)?.providerTerms.en).filter((t): t is string => !!t)
  const cat = getCategory(q.categoryKey)
  return [[q.keywords, cat?.providerTerms.en].filter(Boolean)[0] ?? "business"]
}

/** Search text: one phrase + English location. */
export function outscraperQueryText(q: CanonicalQuery, term = outscraperSearchTerms(q)[0]): string {
  return `${term}, ${geoQueryText(q, "en")}`
}

/**
 * Cursor = "<skip>" for the first phrase (the format used before phrases
 * existed) or "<phrase index>:<skip>" for the following ones.
 */
export function parseOutscraperCursor(cursor: string | null | undefined): { term: number; skip: number } {
  if (!cursor) return { term: 0, skip: 0 }
  const [a, b] = cursor.includes(":") ? cursor.split(":") : ["0", cursor]
  const term = Math.max(0, Math.floor(Number(a)) || 0)
  const skip = Math.max(0, Math.floor(Number(b)) || 0)
  return { term, skip }
}

const cursorOf = (term: number, skip: number) => (term === 0 ? String(skip) : `${term}:${skip}`)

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

export type OutscraperBody = { id?: string; status?: string; data?: unknown; error?: unknown; errorMessage?: string }

function throwIfError(body: OutscraperBody) {
  if (!body?.error) return
  const msg = String(body.errorMessage || "request failed").slice(0, 160)
  const auth = /api key|token|unauthori[sz]ed|credit|balance|payment|billing|blocked|invoice/i.test(msg)
  throw new ProviderError(`outscraper: ${msg}`, auth ? "AUTH" : "UPSTREAM", !auth)
}

/** One HTTP call with Outscraper's documented status codes mapped to safe, typed errors. */
async function outscraperFetch(ctx: ProviderContext, url: string, init: { method: "GET" | "POST"; body?: string; timeoutMs: number }, key: string): Promise<OutscraperBody> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init.timeoutMs)
  const onParentAbort = () => controller.abort()
  ctx.signal.addEventListener("abort", onParentAbort)
  try {
    let res: Response
    try {
      res = await ctx.fetchImpl(url, {
        method: init.method,
        headers: { "X-API-KEY": key, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), client: "Gomexo" },
        body: init.body,
        signal: controller.signal,
        redirect: "error",
      })
    } catch (e) {
      if (controller.signal.aborted) throw new ProviderError(ctx.signal.aborted ? "cancelled" : "timeout", "TIMEOUT", !ctx.signal.aborted)
      // Network-level failure: the caller may try the next host.
      throw new ProviderError(e instanceof Error ? e.message : "network error", "UPSTREAM", true)
    }
    if (res.status === 204) return { status: "Failure" }
    if (res.status === 401 || res.status === 403) throw new ProviderError("outscraper: wrong or missing API key", "AUTH", false)
    if (res.status === 402) throw new ProviderError("outscraper: payment required (past-due invoice or no payment method)", "AUTH", false)
    if (res.status === 422) throw new ProviderError("outscraper: invalid request parameters (422)", "CONFIG", false)
    if (res.status === 429) throw new ProviderError("outscraper: rate limited (429)", "RATE_LIMIT", true)
    if (res.status >= 500) throw new ProviderError(`upstream ${res.status}`, "UPSTREAM", true)
    if (!res.ok) throw new ProviderError(`request failed (${res.status})`, "UPSTREAM", false)
    try {
      return (await res.json()) as OutscraperBody
    } catch {
      throw new ProviderError("invalid JSON", "BAD_RESPONSE", false)
    }
  } finally {
    clearTimeout(timer)
    ctx.signal.removeEventListener("abort", onParentAbort)
  }
}

/** Call one endpoint, falling back to the next host only on network-level failures. */
export async function call(ctx: ProviderContext, path: string, init: { method: "GET" | "POST"; body?: string; timeoutMs: number }, key: string): Promise<OutscraperBody> {
  let lastError: unknown = null
  for (const host of outscraperHosts()) {
    try {
      return await outscraperFetch(ctx, `${host}${path}`, init, key)
    } catch (e) {
      lastError = e
      // HTTP-level answers (auth, 4xx, 5xx, bad JSON) come from Outscraper itself: don't hop hosts.
      const networkLevel = e instanceof ProviderError && e.kind === "UPSTREAM" && !/^(upstream \d+|request failed \(\d+\))/.test(e.message)
      if (ctx.signal.aborted || !networkLevel) throw e
    }
  }
  throw lastError instanceof ProviderError ? lastError : new ProviderError("all Outscraper hosts failed", "UPSTREAM", true)
}

interface StoredTask {
  id: string
  at: number
}

function readTask(raw: string | null): StoredTask | null {
  if (!raw) return null
  try {
    const t = JSON.parse(raw) as StoredTask
    return t?.id && Date.now() - t.at < RESUME_MAX_AGE_MS ? t : null
  } catch {
    return null
  }
}

/**
 * Submit an async task (or resume the one stored under `memoKey` by an
 * earlier attempt of this job), then poll /requests/{id} until it finishes.
 * A stored id is reused so a retry never pays for the same task twice; a
 * vendor-side failure clears it so the next attempt submits afresh.
 */
export async function runOutscraperTask(
  ctx: ProviderContext,
  key: string,
  memoKey: string,
  submit: () => Promise<OutscraperBody>,
): Promise<{ body: OutscraperBody; requests: number }> {
  const deadline = Date.now() + ctx.config.timeoutMs
  let requests = 0
  let task = readTask((await ctx.memo?.get(memoKey)) ?? null)
  let body: OutscraperBody
  if (task) {
    body = { id: task.id, status: "Pending" }
  } else {
    body = await submit()
    requests++
    throwIfError(body)
    if (body.id && body.status === "Pending") {
      task = { id: body.id, at: Date.now() }
      await ctx.memo?.set(memoKey, JSON.stringify(task))
    }
  }

  while (body?.status === "Pending" && body.id) {
    if (Date.now() + pollMs() > deadline) throw new ProviderError("outscraper task still pending at timeout (will resume)", "TIMEOUT", true)
    // A resumed task is checked at once; a fresh one gets the SDK's poll interval.
    if (requests > 0) await new Promise((r) => setTimeout(r, pollMs()))
    if (ctx.signal.aborted) throw new ProviderError("cancelled", "TIMEOUT", false)
    body = await call(ctx, `/requests/${encodeURIComponent(body.id)}`, { method: "GET", timeoutMs: Math.max(5000, deadline - Date.now()) }, key)
    requests++
    throwIfError(body)
  }
  if (body?.status === "Failure") {
    // The vendor task failed: forget it so a retry submits a fresh one.
    await ctx.memo?.set(memoKey, "")
    throw new ProviderError("outscraper task failed", "UPSTREAM", true)
  }
  return { body, requests }
}

export const outscraperProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "outscraper",
    pricing: {
      model: "FREE_TIER",
      // Vendor: first 500 places per 30 days free (kept slightly below), then per returned place.
      freeQuota: { unit: "records", perMonth: 480 },
      summary: "Billed per returned Google Maps place: first 500 places per 30 days free, then $3 per 1,000 (up to 100k), then $1 per 1,000. An empty search still counts as one place.",
      pricingUrl: "https://outscraper.com/pricing/",
    },
    displayName: "Outscraper — Google Maps search",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "coordinates", "place_id", "rating", "reviews", "business_status", "verified"],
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
    filterSupport: {
      // Arabic searches can't use the API's server-side filters (English-only) → local post-filters.
      minRating: "LOCAL",
      minReviews: "LOCAL",
      statuses: "LOCAL",
      verified: "LOCAL",
      excludeTerms: "LOCAL",
      includeTerms: "LOCAL",
      // Email enrichment exists as a paid add-on but its merged fields aren't documented: not offered.
      emailEnrichment: "UNSUPPORTED",
      // No source "business updated" timestamp exists in the Maps search response.
      sourceUpdatedRange: "UNSUPPORTED",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) throw new ProviderError(`${ENV_KEY} not configured`, "CONFIG", false)
    const terms = outscraperSearchTerms(input.query)
    const { term, skip } = parseOutscraperCursor(input.cursor)
    const { size, canContinue } = outscraperPageSize(input.limit)
    if (term >= terms.length) return { items: [], nextCursor: null, usage: { requests: 0, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } }
    // Phrase 0 keeps the pre-phrase memo key so a job in flight still resumes its task.
    const memoKey = term === 0 ? `outscraper:${skip}:${size}` : `outscraper:${term}:${skip}:${size}`
    const payload = {
      query: [outscraperQueryText(input.query, terms[term])],
      language: "ar",
      region: "EG",
      organizationsPerQueryLimit: size,
      skipPlaces: skip,
      dropDuplicates: true,
      async: true,
      fields: FIELDS,
    }
    // Resume a task submitted by an earlier attempt of this job (never pay twice for one page).
    const { body, requests } = await runOutscraperTask(ctx, key, memoKey, () =>
      call(ctx, "/google-maps-search", { method: "POST", body: JSON.stringify(payload), timeoutMs: ctx.config.timeoutMs }, key),
    )

    const rawItems = parseOutscraperResponse(body)
    const items = rawItems.map(mapOutscraperItem).filter((x): x is RawBusiness => !!x)
    // A full page continues this phrase; otherwise move on to the next phrase (if any).
    const nextCursor = canContinue && rawItems.length >= size ? cursorOf(term, skip + size) : term + 1 < terms.length ? cursorOf(term + 1, 0) : null
    return {
      items,
      nextCursor,
      // Billing counts returned places; an empty search still consumes one place.
      usage: { requests, queries: 1, runs: 1, rawRecords: Math.max(1, rawItems.length), detailCalls: 0, enrichmentCalls: 0 },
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
