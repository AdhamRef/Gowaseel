/**
 * Funnel analytics vocabulary (spec §15) — pure, shared by the browser
 * tracker and the server. Events carry ids, enum-like names and short labels
 * only: never names, emails, phone numbers or result rows.
 */
export const FUNNEL_EVENTS = [
  "landing_page_view",
  "primary_cta_click",
  "onboarding_started",
  "onboarding_step_completed",
  "campaign_configured",
  "preview_viewed",
  "registration_completed",
  "package_viewed",
  "package_selected",
  "payment_started",
  "payment_proof_submitted",
  "payment_approved",
  "first_campaign_completed",
  "first_export_completed",
  "repeat_purchase_completed",
  // AI audience-plan onboarding.
  "business_details_completed",
  "location_selected",
  "targeting_objective_selected",
  "ai_configuration_started",
  "ai_configuration_completed",
  "ai_configuration_failed",
  "strategy_viewed",
  "campaign_generation_started",
  // Landing page (Dec 2026 CRO pass): which purchase question a visitor opened.
  "faq_opened",
  // Phase 1 (server): a customer moved a delivered lead (CONTACTED, INTERESTED…) — the activation signal.
  "lead_status_changed",
  // Phase 1 (server): the customer allowed WhatsApp messages about payment and campaign readiness.
  "whatsapp_opted_in",
] as const
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number]

/**
 * Events the browser may send. Everything about accounts, money and campaigns
 * is recorded on the server from the real records (never trusted from a client).
 */
export const CLIENT_EVENTS: ReadonlySet<FunnelEvent> = new Set<FunnelEvent>([
  "landing_page_view",
  "primary_cta_click",
  "onboarding_started",
  "onboarding_step_completed",
  "campaign_configured",
  "preview_viewed",
  "package_viewed",
  "package_selected",
  "business_details_completed",
  "location_selected",
  "targeting_objective_selected",
  "ai_configuration_started",
  "ai_configuration_completed",
  "ai_configuration_failed",
  "strategy_viewed",
  "faq_opened",
])

/**
 * Phase 1: client events that are NECESSARY to measure the purchase funnel.
 * Without analytics consent they are still accepted, but stored with NO
 * identifiers at all (no anonymous id, session id, user id or UTM, and the
 * browser sets no cookie): anonymous aggregate counts only. With consent they
 * are stored as usual. The Meta Pixel stays marketing-consent-gated.
 */
export const ESSENTIAL_CLIENT_EVENTS: ReadonlySet<FunnelEvent> = new Set<FunnelEvent>([
  "landing_page_view",
  "primary_cta_click",
  "onboarding_started",
  "location_selected",
  "business_details_completed",
  "campaign_configured",
  "strategy_viewed",
  "package_viewed",
  "package_selected",
])

export const SERVER_EVENTS: ReadonlySet<FunnelEvent> = new Set(FUNNEL_EVENTS.filter((e) => !CLIENT_EVENTS.has(e)))

export function isFunnelEvent(name: unknown): name is FunnelEvent {
  return typeof name === "string" && (FUNNEL_EVENTS as readonly string[]).includes(name)
}

/** Cookie names (first-party). */
export const CONSENT_COOKIE = "gw_consent"
export const ANON_COOKIE = "gw_aid"
export const EXP_COOKIE = "gw_exp"

export interface Consent {
  /** First-party product analytics (this file's events from the browser). */
  analytics: boolean
  /** Meta Pixel + Conversions API. */
  marketing: boolean
}

export function parseConsent(raw: string | null | undefined): Consent | null {
  if (!raw) return null
  const m = /^a([01])m([01])$/.exec(decodeURIComponent(raw).trim())
  return m ? { analytics: m[1] === "1", marketing: m[2] === "1" } : null
}

export function serializeConsent(c: Consent) {
  return `a${c.analytics ? 1 : 0}m${c.marketing ? 1 : 0}`
}

/** Prop keys allowed on any event. Anything else is dropped. */
const ALLOWED_KEYS = new Set([
  "step", "stepName", "industry", "category", "governorate", "count", "mode", "placement", "label",
  "packageKey", "packageKeys", "recommended", "orderId", "amountMinor", "currency", "jobId", "delivered",
  "format", "rows", "method", "previous", "submission",
  // Plan funnel: the priority chosen and whether the plan came from AI, cache or the deterministic fallback.
  "objective", "planSource",
  // Phase 1: lead status moves, review latency.
  "status", "first", "minutesFromProof",
])

const SAFE_STRING = /^[\p{L}\p{N} _\-:./]{1,80}$/u
/** Looks like contact data → never stored. */
const PII_LIKE = /@|\d{7,}|\+\d/

function cleanString(v: string): string | null {
  const s = v.trim().slice(0, 80)
  if (!s || PII_LIKE.test(s) || !SAFE_STRING.test(s)) return null
  return s
}

const ID_KEYS = new Set(["orderId", "jobId"])
const OBJECT_ID = /^[a-f0-9]{24}$/

export type EventProps = Record<string, string | number | boolean | string[]>

/** Keep only allow-listed, short, non-personal values. */
export function sanitizeProps(raw: unknown): EventProps {
  const out: EventProps = {}
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_KEYS.has(k)) continue
    if (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e9) out[k] = Math.round(v * 100) / 100
    else if (typeof v === "boolean") out[k] = v
    else if (typeof v === "string") {
      // Record ids (Mongo ObjectIds) can contain 7+ digits in a row — they are not phone numbers.
      const s = ID_KEYS.has(k) && OBJECT_ID.test(v) ? v : cleanString(v)
      if (s) out[k] = s
    } else if (Array.isArray(v)) {
      const list = v.filter((x): x is string => typeof x === "string").map(cleanString).filter((x): x is string => !!x).slice(0, 10)
      if (list.length) out[k] = list
    }
  }
  return out
}

/** Campaign attribution stored on events: the FIRST touch source keeps one actor in one bucket. */
export interface EventUtm {
  source: string | null
  medium: string | null
  campaign: string | null
}

export function utmFromAttribution(a: { first?: { params?: Record<string, string | undefined>; referrer?: string | null } } | null | undefined): EventUtm | null {
  if (!a?.first) return null
  const p = a.first.params ?? {}
  const source = p.utm_source ?? (p.fbclid ? "facebook" : p.gclid ? "google" : a.first.referrer ?? null)
  return { source: source ? source.slice(0, 60) : "direct", medium: p.utm_medium?.slice(0, 60) ?? null, campaign: p.utm_campaign?.slice(0, 80) ?? null }
}

/** Shared Meta event ids — the browser Pixel and the server CAPI use the same id (deduplication). */
export const purchaseEventId = (orderId: string) => `purchase_${orderId}`
export const checkoutEventId = (orderId: string) => `checkout_${orderId}`
/** Meta CompleteRegistration: the browser Pixel and the server CAPI share this id (deduplication). */
export const registrationEventId = (userId: string) => `registration_${userId}`
