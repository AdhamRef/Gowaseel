import { SafeFetchError, safeGet, validateUrl, type SafeResponse } from "../net/safeFetch"
import { isPathAllowedByRobots } from "../discovery/enrich"

/**
 * Website reachability (optional, admin flag `websiteCheckEnabled`).
 *
 * A URL being present is not reachability, and reachability is not proof the
 * business operates (domains get parked). Only two outcomes are treated as
 * definitive — the URL itself is invalid, or its domain does not resolve —
 * and even those only mean "this website isn't a usable channel"; they never
 * mark the business closed. Timeouts, bot protection (401/403/429), robots
 * restrictions and server errors are INCONCLUSIVE.
 *
 * All network access goes through safeGet: http(s) only, default ports,
 * private/loopback/link-local/metadata addresses blocked at connect time,
 * every redirect hop re-validated, bounded time and size.
 */

export type WebsiteStatus = "REACHABLE" | "INCONCLUSIVE" | "DOMAIN_NOT_FOUND" | "INVALID_URL" | "BLOCKED_UNSAFE"

export interface WebsiteCheck {
  status: WebsiteStatus
  /** Short machine-readable detail (TIMEOUT, HTTP_403, ROBOTS_DISALLOWED, ...). */
  detail: string
  checkedAt: string
}

/** The website is not a usable contact channel (but says nothing about the business). */
export const WEBSITE_UNUSABLE: ReadonlySet<WebsiteStatus> = new Set(["DOMAIN_NOT_FOUND", "INVALID_URL", "BLOCKED_UNSAFE"])

type Getter = (url: string, opts: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number }) => Promise<SafeResponse>

export function classifyHttpStatus(status: number): Pick<WebsiteCheck, "status" | "detail"> {
  if (status >= 200 && status < 400) return { status: "REACHABLE", detail: `HTTP_${status}` }
  if (status === 401 || status === 403 || status === 429) return { status: "INCONCLUSIVE", detail: `BOT_PROTECTION_OR_AUTH_${status}` }
  if (status >= 500) return { status: "INCONCLUSIVE", detail: `SERVER_ERROR_${status}` }
  // 404/410 etc.: the host answered; the homepage path is just missing.
  return { status: "INCONCLUSIVE", detail: `HTTP_${status}` }
}

export function classifyFetchError(e: unknown): Pick<WebsiteCheck, "status" | "detail"> {
  if (e instanceof SafeFetchError) {
    if (e.code === "BLOCKED") return { status: "BLOCKED_UNSAFE", detail: "UNSAFE_TARGET" }
    if (e.code === "TIMEOUT") return { status: "INCONCLUSIVE", detail: "TIMEOUT" }
    // The server answered with more than we read: it is reachable.
    if (e.code === "TOO_LARGE") return { status: "REACHABLE", detail: "RESPONSE_TRUNCATED" }
    if (e.code === "NETWORK" && e.sysCode === "ENOTFOUND") return { status: "DOMAIN_NOT_FOUND", detail: "DNS_ENOTFOUND" }
    if (e.code === "NETWORK") return { status: "INCONCLUSIVE", detail: e.sysCode ? `NETWORK_${e.sysCode}` : "NETWORK" }
    return { status: "INCONCLUSIVE", detail: e.code }
  }
  return { status: "INCONCLUSIVE", detail: "UNKNOWN_ERROR" }
}

export async function checkWebsite(url: string, opts: { get?: Getter; timeoutMs?: number; now?: Date } = {}): Promise<WebsiteCheck> {
  const checkedAt = (opts.now ?? new Date()).toISOString()
  const get = opts.get ?? safeGet
  const timeoutMs = opts.timeoutMs ?? 5000
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { status: "INVALID_URL", detail: "UNPARSEABLE", checkedAt }
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return { status: "INVALID_URL", detail: "NOT_HTTP", checkedAt }
  try {
    validateUrl(url)
  } catch {
    return { status: "BLOCKED_UNSAFE", detail: "UNSAFE_TARGET", checkedAt }
  }
  try {
    const robots = await get(`${parsed.origin}/robots.txt`, { timeoutMs, maxBytes: 64_000 }).catch(() => null)
    if (robots && robots.status === 200 && !isPathAllowedByRobots(robots.body, "/")) return { status: "INCONCLUSIVE", detail: "ROBOTS_DISALLOWED", checkedAt }
    const page = await get(parsed.origin, { timeoutMs, maxBytes: 64_000, maxRedirects: 3 })
    return { ...classifyHttpStatus(page.status), checkedAt }
  } catch (e) {
    return { ...classifyFetchError(e), checkedAt }
  }
}
