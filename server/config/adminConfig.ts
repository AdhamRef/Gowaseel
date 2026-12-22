import type { Prisma } from "@prisma/client"
import { prisma, withTransaction } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { CONFIG_REGISTRY, type AiConfig, type AudienceConfig, type ConfigKey, type PaymobConfig, type SearchConfig, type SupportConfig, type VodafoneCashConfig } from "./defaults"

type ConfigValue<K extends ConfigKey> = K extends "search"
  ? SearchConfig
  : K extends "payments.vodafoneCash"
    ? VodafoneCashConfig
    : K extends "ai"
      ? AiConfig
      : K extends "audience"
        ? AudienceConfig
        : K extends "payments.paymob"
          ? PaymobConfig
          : K extends "support"
            ? SupportConfig
            : never

/** Read a config value merged over defaults (missing keys fall back). */
export async function getConfig<K extends ConfigKey>(key: K): Promise<ConfigValue<K>> {
  const reg = CONFIG_REGISTRY[key]
  const row = await prisma.adminConfig.findUnique({ where: { key } })
  const merged = { ...reg.defaults, ...((row?.value as object | null) ?? {}) }
  const parsed = reg.schema.safeParse(merged)
  // A corrupted stored value must not break checkout/search: fall back.
  return (parsed.success ? parsed.data : reg.defaults) as ConfigValue<K>
}

/** Save a config value with version history and audit log. */
export async function setConfig<K extends ConfigKey>(
  key: K,
  value: unknown,
  actor: { id: string; role: string },
  reason?: string,
) {
  const reg = CONFIG_REGISTRY[key]
  const parsed = reg.schema.safeParse(value)
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", "قيم الإعدادات غير صحيحة", { issues: parsed.error.flatten() })
  }
  const data = parsed.data as unknown as Prisma.InputJsonValue
  return withTransaction(async (tx) => {
    const existing = await tx.adminConfig.findUnique({ where: { key } })
    const version = (existing?.version ?? 0) + 1
    const row = existing
      ? await tx.adminConfig.update({ where: { key }, data: { value: data, version, updatedById: actor.id } })
      : await tx.adminConfig.create({ data: { key, value: data, version, updatedById: actor.id } })
    await tx.adminConfigVersion.create({ data: { key, version, value: data, changedById: actor.id, reason } })
    await writeAudit(
      { actorId: actor.id, actorRole: actor.role, entity: "AdminConfig", entityId: key, action: "CONFIG_UPDATED", meta: { version, reason: reason ?? null } },
      tx,
    )
    return row
  })
}

export async function listConfigVersions(key: ConfigKey, take = 20) {
  return prisma.adminConfigVersion.findMany({ where: { key }, orderBy: { version: "desc" }, take })
}
