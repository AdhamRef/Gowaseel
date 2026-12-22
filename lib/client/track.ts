/**
 * Browser funnel tracker (Phase 6). First-party events go to /api/events
 * ONLY with analytics consent; Meta Pixel events fire ONLY with marketing
 * consent and a configured pixel. Props are sanitized here and again on the
 * server — no names, emails, phone numbers or result rows.
 */
import { ANON_COOKIE, CONSENT_COOKIE, ESSENTIAL_CLIENT_EVENTS, parseConsent, registrationEventId, sanitizeProps, serializeConsent, type Consent, type EventProps, type FunnelEvent } from "@/server/analytics/events"

export const CONSENT_EVENT = "gw:consent"
export const CONSENT_MAX_AGE_DAYS = 180
const SESSION_KEY = "gw:sid"
const ONCE_PREFIX = "gw:once:"

/** Meta Pixel mapping (standard events). Purchase is fired only on an approved order page. */
export const PIXEL_EVENTS: Partial<Record<FunnelEvent, string>> = {
  campaign_configured: "Lead",
}
// registration_completed → CompleteRegistration is fired by trackRegistrationPixel (browser) and
// sendMetaCompleteRegistration (server CAPI) with one shared event id — see server/analytics/meta.ts.

function cookie(name: string): string | undefined {
  try {
    return document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1)
  } catch {
    return undefined
  }
}

function setCookie(name: string, value: string, days: number) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `${name}=${value}; Path=/; Max-Age=${days * 86400}; SameSite=Lax${secure}`
  } catch {
    /* ignore */
  }
}

const randomId = () => {
  const b = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
}

export function getConsent(): Consent | null {
  return typeof document === "undefined" ? null : parseConsent(cookie(CONSENT_COOKIE))
}

/** Save the visitor's choice; the anonymous id exists only while analytics is allowed. */
export function setConsent(c: Consent) {
  setCookie(CONSENT_COOKIE, serializeConsent(c), CONSENT_MAX_AGE_DAYS)
  if (!c.analytics) setCookie(ANON_COOKIE, "", 0)
  try {
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }))
  } catch {
    /* ignore */
  }
}

function anonymousId(): string {
  let id = cookie(ANON_COOKIE)
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = randomId()
    setCookie(ANON_COOKIE, id, 365)
  }
  return id
}

function sessionId(): string | null {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = randomId()
      window.sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return null
  }
}

/** Pure: the request body for one event (exported for tests). */
export function buildPayload(name: FunnelEvent, props: unknown, ids: { anonymousId: string; sessionId: string | null }, path: string) {
  return { anonymousId: ids.anonymousId, sessionId: ids.sessionId, events: [{ name, path: path.slice(0, 200), props: sanitizeProps(props) as EventProps }] }
}

/** Pure: an essential event without analytics consent — no anonymous id, no session id (exported for tests). */
export function buildEssentialPayload(name: FunnelEvent, props: unknown, path: string) {
  return { events: [{ name, path: path.slice(0, 200), props: sanitizeProps(props) as EventProps }] }
}

/** Pure: whether a once-key was already used this session (exported for tests). */
export function claimOnce(storage: Pick<Storage, "getItem" | "setItem"> | null, key: string): boolean {
  if (!storage) return true
  try {
    if (storage.getItem(ONCE_PREFIX + key)) return false
    storage.setItem(ONCE_PREFIX + key, "1")
    return true
  } catch {
    return true
  }
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
  }
}

/** Meta Pixel call — no-op without marketing consent or a loaded pixel. */
export function pixel(event: string, params?: Record<string, unknown>, eventId?: string) {
  const c = getConsent()
  if (!c?.marketing || typeof window === "undefined" || typeof window.fbq !== "function") return false
  window.fbq("track", event, params ?? {}, eventId ? { eventID: eventId } : undefined)
  return true
}

/**
 * Record one funnel event. `once` makes it fire exactly once per session for
 * that key (e.g. a page view per path, a step per draft). Returns whether a
 * first-party event was sent.
 */
export function track(name: FunnelEvent, props?: Record<string, unknown>, opts: { once?: string } = {}): boolean {
  if (typeof window === "undefined") return false
  const c = getConsent()
  const mapped = PIXEL_EVENTS[name]
  if (!c?.analytics) {
    if (mapped && (!opts.once || claimOnce(sessionStorageSafe(), `px:${opts.once}`))) pixel(mapped, sanitizeProps(props))
    // Phase 1: necessary funnel steps are still counted — anonymously, with no id and no cookie.
    if (!ESSENTIAL_CLIENT_EVENTS.has(name) || (opts.once && !claimOnce(sessionStorageSafe(), `ess:${opts.once}`))) return false
    send(JSON.stringify(buildEssentialPayload(name, props, window.location.pathname)))
    return true
  }
  if (opts.once && !claimOnce(sessionStorageSafe(), opts.once)) return false
  send(JSON.stringify(buildPayload(name, props, { anonymousId: anonymousId(), sessionId: sessionId() }, window.location.pathname)))
  if (mapped) pixel(mapped, sanitizeProps(props))
  return true
}

function send(body: string) {
  try {
    const ok = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }))
    if (!ok) void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true, credentials: "same-origin" }).catch(() => {})
  } catch {
    /* analytics never breaks the page */
  }
}

/**
 * Phase 1: Meta `CompleteRegistration` from the browser, once per account
 * (call on the first page after signup, e.g. /start/continue). Marketing
 * consent only; shares its event id with the server CAPI event (deduplication).
 */
export function trackRegistrationPixel(userId: string): boolean {
  if (!userId || typeof window === "undefined" || !getConsent()?.marketing || typeof window.fbq !== "function") return false
  if (!claimOnce(localStorageSafe(), `reg:${userId}`)) return false
  return pixel("CompleteRegistration", {}, registrationEventId(userId))
}

function localStorageSafe(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function sessionStorageSafe(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}
