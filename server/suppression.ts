import { z } from "zod"
import { prisma } from "./db"
import { normalizeEgyptPhone } from "./normalize/phone"
import { normalizeDomain, normalizeEmail } from "./normalize/url"
import { AppError } from "./errors"
import { writeAudit } from "./audit"

export const suppressionKinds = ["PHONE", "DOMAIN", "EMAIL", "BUSINESS_UID"] as const
export type SuppressionKind = (typeof suppressionKinds)[number]

export function normalizeSuppressionValue(kind: SuppressionKind, raw: string): string {
  const v =
    kind === "PHONE" ? normalizeEgyptPhone(raw)?.e164
      : kind === "DOMAIN" ? normalizeDomain(raw)
        : kind === "EMAIL" ? normalizeEmail(raw)
          : z.string().uuid().safeParse(raw.trim()).success ? raw.trim() : null
  if (!v) throw new AppError("VALIDATION_FAILED", "القيمة غير صحيحة")
  return v
}

export interface SuppressionProbe {
  uid?: string | null
  phones: string[]
  domain: string | null
  emails: string[]
}

/** Returns the set of suppressed probe indices (batched single query). */
export async function findSuppressed(probes: SuppressionProbe[]): Promise<Set<number>> {
  const pairs: { kind: string; value: string }[] = []
  for (const p of probes) {
    if (p.uid) pairs.push({ kind: "BUSINESS_UID", value: p.uid })
    for (const ph of p.phones) pairs.push({ kind: "PHONE", value: ph })
    if (p.domain) pairs.push({ kind: "DOMAIN", value: p.domain })
    for (const e of p.emails) pairs.push({ kind: "EMAIL", value: e })
  }
  const out = new Set<number>()
  if (pairs.length === 0) return out
  const rows = await prisma.suppressionEntry.findMany({
    where: { OR: pairs.map((x) => ({ kind: x.kind, value: x.value })) },
    select: { kind: true, value: true },
  })
  if (rows.length === 0) return out
  const hit = new Set(rows.map((r) => `${r.kind}:${r.value}`))
  probes.forEach((p, i) => {
    const keys = [
      p.uid ? `BUSINESS_UID:${p.uid}` : null,
      ...p.phones.map((x) => `PHONE:${x}`),
      p.domain ? `DOMAIN:${p.domain}` : null,
      ...p.emails.map((x) => `EMAIL:${x}`),
    ].filter(Boolean) as string[]
    if (keys.some((k) => hit.has(k))) out.add(i)
  })
  return out
}

/**
 * Add an opt-out/suppression entry and suppress matching businesses so they
 * are never delivered again. Existing delivered results are hidden.
 */
export async function addSuppression(args: {
  kind: SuppressionKind
  value: string
  reason?: string
  source: "OPT_OUT_REQUEST" | "ADMIN"
  requesterContact?: string
  actor?: { id: string; role: string }
}) {
  const value = normalizeSuppressionValue(args.kind, args.value)
  const entry = await prisma.suppressionEntry.upsert({
    where: { kind_value: { kind: args.kind, value } },
    create: { kind: args.kind, value, reason: args.reason, source: args.source, requesterContact: args.requesterContact, createdById: args.actor?.id },
    update: {},
  })
  const where =
    args.kind === "PHONE" ? { phones: { has: value } }
      : args.kind === "DOMAIN" ? { domain: value }
        : args.kind === "EMAIL" ? { emails: { has: value } }
          : { uid: value }
  const res = await prisma.business.updateMany({ where, data: { status: "SUPPRESSED" } })
  await writeAudit({
    actorId: args.actor?.id, actorRole: args.actor?.role, entity: "SuppressionEntry", entityId: entry.id,
    action: "SUPPRESSION_ADDED", meta: { kind: args.kind, source: args.source, businessesSuppressed: res.count },
  })
  return { entry, businessesSuppressed: res.count }
}
