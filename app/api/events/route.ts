import { z } from "zod"
import { getSessionUser, json, route } from "@/server/http"
import { CLIENT_EVENTS, ESSENTIAL_CLIENT_EVENTS, isFunnelEvent } from "@/server/analytics/events"
import { recordEvent, requestContext, stitchIdentity, validAnonId } from "@/server/analytics/ingest"

const schema = z.object({
  /** Required with analytics consent; omitted for essential events sent without consent. */
  anonymousId: z.string().max(64).optional().nullable(),
  sessionId: z.string().max(64).optional().nullable(),
  events: z
    .array(z.object({ name: z.string().max(40), path: z.string().max(200).optional().nullable(), props: z.unknown().optional() }))
    .min(1)
    .max(20),
})

/**
 * Browser funnel events (first-party). Only the allow-listed client events,
 * props sanitized server-side (no PII). Server events (registration, payments,
 * first campaign/export) can't be posted here.
 *  - With analytics consent: every client event, with the anonymous id.
 *  - Without it (Phase 1): only ESSENTIAL_CLIENT_EVENTS, stored with no
 *    identifier of any kind (no anonymous/session/user id, no UTM) — counts only.
 */
export const POST = route(
  async (req) => {
    const ctx = requestContext((n) => req.cookies.get(n)?.value)
    const parsed = schema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ accepted: 0, reason: "invalid" }, 400)
    const { sessionId, events } = parsed.data

    if (!ctx.consent.analytics) {
      let accepted = 0
      for (const e of events) {
        if (!isFunnelEvent(e.name) || !ESSENTIAL_CLIENT_EVENTS.has(e.name)) continue
        await recordEvent({ name: e.name, source: "client", userId: null, anonymousId: null, sessionId: null, path: e.path ?? null, props: e.props, utm: null, variants: null })
        accepted++
      }
      return json({ accepted, reason: accepted ? "essential_only" : "no_consent" }, 202)
    }

    const anonymousId = parsed.data.anonymousId
    if (!validAnonId(anonymousId)) return json({ accepted: 0, reason: "invalid" }, 400)
    const user = await getSessionUser().catch(() => null)
    const attribution = ctx.attribution as { utm?: never; variants?: never }
    let accepted = 0
    for (const e of events) {
      if (!isFunnelEvent(e.name) || !CLIENT_EVENTS.has(e.name)) continue
      await recordEvent({
        name: e.name, source: "client", userId: user?.id ?? null, anonymousId, sessionId: sessionId ?? null,
        path: e.path ?? null, props: e.props, utm: attribution.utm ?? null, variants: attribution.variants ?? null,
      })
      accepted++
    }
    if (user && accepted) await stitchIdentity(user.id, anonymousId)
    return json({ accepted }, 202)
  },
  { rateLimit: { limit: 120, windowSeconds: 60, key: "events" } },
)
