import { createHash } from "crypto"
import { logger } from "../logger"
import { purchaseEventId, registrationEventId, type FunnelEvent } from "./events"

export { checkoutEventId, purchaseEventId, registrationEventId } from "./events"

/**
 * First-party funnel event → Meta standard event. Browser-side mappings live in
 * lib/client/track.ts (PIXEL_EVENTS); these are sent server-side (CAPI) with an
 * event id shared with the browser Pixel.
 */
export const META_EVENT_MAP: Partial<Record<FunnelEvent, string>> = {
  registration_completed: "CompleteRegistration",
  payment_started: "InitiateCheckout",
  payment_approved: "Purchase",
}

/**
 * Meta Conversions API (decision D5). Configured only when META_PIXEL_ID and
 * META_CAPI_TOKEN are set; sent only when the customer gave MARKETING consent
 * (snapshotted on the order at checkout). Purchase is sent from the admin
 * approval path ONLY — never on proof upload. The browser Pixel uses the same
 * `event_id` for deduplication. Only a SHA-256 of the email leaves the server.
 */
export const META_GRAPH_VERSION = "v21.0"

export function metaPixelId() {
  return process.env.META_PIXEL_ID?.trim() || null
}

export function metaCapiConfigured() {
  return !!(metaPixelId() && process.env.META_CAPI_TOKEN?.trim())
}


export function hashEmail(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex")
}

export interface OrderConsentSnapshot {
  consent?: { analytics?: boolean; marketing?: boolean } | null
  fbp?: string | null
  fbc?: string | null
}

export function buildPurchasePayload(i: {
  orderId: string
  email: string | null
  valueMinor: number
  currency: string
  approvedAt: Date
  fbp?: string | null
  fbc?: string | null
  sourceUrl: string
}) {
  const user_data: Record<string, unknown> = {}
  if (i.email) user_data.em = [hashEmail(i.email)]
  if (i.fbp) user_data.fbp = i.fbp
  if (i.fbc) user_data.fbc = i.fbc
  return {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(i.approvedAt.getTime() / 1000),
        event_id: purchaseEventId(i.orderId),
        action_source: "website",
        event_source_url: i.sourceUrl,
        user_data,
        custom_data: { currency: i.currency, value: i.valueMinor / 100 },
      },
    ],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  }
}

/** Phase 1: CompleteRegistration payload (no value; hashed email only). */
export function buildRegistrationPayload(i: { userId: string; email: string | null; at: Date; fbp?: string | null; fbc?: string | null; sourceUrl: string }) {
  const user_data: Record<string, unknown> = {}
  if (i.email) user_data.em = [hashEmail(i.email)]
  if (i.fbp) user_data.fbp = i.fbp
  if (i.fbc) user_data.fbc = i.fbc
  return {
    data: [
      {
        event_name: META_EVENT_MAP.registration_completed!,
        event_time: Math.floor(i.at.getTime() / 1000),
        event_id: registrationEventId(i.userId),
        action_source: "website",
        event_source_url: i.sourceUrl,
        user_data,
      },
    ],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  }
}

async function postCapi(body: unknown, fetchImpl: typeof fetch, logCtx: Record<string, unknown>): Promise<boolean> {
  try {
    const res = await fetchImpl(`https://graph.facebook.com/${META_GRAPH_VERSION}/${metaPixelId()}/events?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN!.trim())}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok) logger.warn({ status: res.status, ...logCtx }, "meta capi rejected")
    return true
  } catch (err) {
    logger.warn({ err, ...logCtx }, "meta capi failed")
    return false
  }
}

/** Phase 1: CompleteRegistration → Meta CAPI, only with MARKETING consent at signup. Never throws. */
export async function sendMetaCompleteRegistration(
  u: { userId: string; email: string | null; at?: Date; consent: OrderConsentSnapshot },
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!metaCapiConfigured() || u.consent.consent?.marketing !== true) return false
  const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
  const body = buildRegistrationPayload({ userId: u.userId, email: u.email, at: u.at ?? new Date(), fbp: u.consent.fbp, fbc: u.consent.fbc, sourceUrl: `${appUrl}/start/continue` })
  return postCapi(body, fetchImpl, { userId: u.userId, event: "CompleteRegistration" })
}

/** Purchase → Meta CAPI. Returns whether a request was sent. Never throws. */
export async function sendMetaPurchase(
  order: { id: string; amountMinor: number; currency: string; approvedAt: Date | null; attribution: unknown },
  email: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const snap = (order.attribution ?? {}) as OrderConsentSnapshot
  if (!metaCapiConfigured() || snap.consent?.marketing !== true) return false
  const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
  const body = buildPurchasePayload({
    orderId: order.id,
    email,
    valueMinor: order.amountMinor,
    currency: order.currency,
    approvedAt: order.approvedAt ?? new Date(),
    fbp: snap.fbp,
    fbc: snap.fbc,
    sourceUrl: `${appUrl}/dashboard/billing/${order.id}`,
  })
  try {
    const res = await fetchImpl(`https://graph.facebook.com/${META_GRAPH_VERSION}/${metaPixelId()}/events?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN!.trim())}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok) logger.warn({ status: res.status, orderId: order.id }, "meta capi rejected")
    return true
  } catch (err) {
    logger.warn({ err, orderId: order.id }, "meta capi failed")
    return false
  }
}
