import { clientIp, json, requireUser, route } from "@/server/http"
import { enforceRateLimit } from "@/server/ratelimit"
import { applyCampaignDraft } from "@/server/campaigns/apply-draft"
import { TERMS_COOKIE } from "@/lib/client/campaign-draft"

/**
 * Apply the public-funnel campaign draft to the signed-in account (idempotent).
 * Terms accepted on the sign-up form before «التسجيل بحساب جوجل» travel in the
 * gw_terms cookie, so Google sign-ups aren't asked a second time.
 */
export const POST = route(async (req) => {
  const user = await requireUser()
  await enforceRateLimit(`apply-draft:${user.id}`, 30, 3600)
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const consented = req.cookies.get(TERMS_COOKIE)?.value === "1"
  return json(await applyCampaignDraft(user.id, consented && body && typeof body === "object" ? { ...body, acceptTerms: true } : body, { ip: clientIp(req) }))
})
