import { z } from "zod"
import { prisma } from "./db"
import { AppError } from "./errors"
import { writeAudit } from "./audit"
import { trackServer } from "./analytics/ingest"
import { normalizeEgyptMobile } from "@/lib/whatsapp"
import { AUTH } from "@/content/copy/auth"

/**
 * Phase 1 — optional WhatsApp number. Stored on User.phone as E.164 (+20…).
 * `whatsappOptIn` is the explicit permission to use it ONLY for payment
 * reminders and "your campaign is ready" messages (sent by a person via a
 * wa.me link — no automated sending exists).
 */

export interface WhatsappChoice {
  phone: string | null
  whatsappOptIn: boolean
}

/**
 * Validate the optional signup/account fields. An empty number with no opt-in
 * is fine; a number must be an Egyptian mobile; opting in needs a number.
 */
export function parseWhatsappChoice(rawPhone: string | null | undefined, rawOptIn: boolean | null | undefined): WhatsappChoice {
  const raw = rawPhone?.trim() || null
  const optIn = rawOptIn === true
  if (!raw) {
    if (optIn) throw new AppError("VALIDATION_FAILED", AUTH.whatsappRequired, { field: "phone" })
    return { phone: null, whatsappOptIn: false }
  }
  const phone = normalizeEgyptMobile(raw)
  if (!phone) throw new AppError("VALIDATION_FAILED", AUTH.whatsappInvalid, { field: "phone" })
  return { phone, whatsappOptIn: optIn }
}

export const whatsappPrefSchema = z.object({
  phone: z.string().trim().max(24).nullable().optional(),
  whatsappOptIn: z.boolean(),
})

/** Account settings (and Google sign-ups, which skip the signup form): set or clear the WhatsApp number. */
export async function setWhatsappPreference(userId: string, raw: unknown) {
  const input = whatsappPrefSchema.parse(raw)
  const choice = parseWhatsappChoice(input.phone, input.whatsappOptIn)
  const before = await prisma.user.findUnique({ where: { id: userId }, select: { whatsappOptIn: true } })
  await prisma.user.update({
    where: { id: userId },
    data: { phone: choice.phone, whatsappOptIn: choice.whatsappOptIn, whatsappOptInAt: choice.whatsappOptIn ? new Date() : null },
  })
  await writeAudit({ actorId: userId, entity: "User", entityId: userId, action: "WHATSAPP_PREFERENCE_UPDATED", meta: { optIn: choice.whatsappOptIn, hasNumber: !!choice.phone } })
  if (choice.whatsappOptIn && !before?.whatsappOptIn) {
    await trackServer("whatsapp_opted_in", { userId, dedupeKey: `whatsapp_opted_in:${userId}`, props: { placement: "account" } })
  }
  return choice
}
