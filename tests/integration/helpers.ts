import { randomBytes } from "crypto"
import type { Role } from "@prisma/client"
import { prisma } from "@/server/db"
import { seedCatalog } from "@/server/seed/catalog"
import { grantCredits } from "@/server/credits/wallet"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_VODAFONE_CASH_CONFIG } from "@/server/config/defaults"

/** Empty every collection but keep indexes (unique constraints). */
export async function resetDb() {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(process.env.DATABASE_URL ?? "")) throw new Error("resetDb refused: not a local test database")
  const res = (await prisma.$runCommandRaw({ listCollections: 1, nameOnly: true })) as { cursor: { firstBatch: { name: string }[] } }
  for (const c of res.cursor.firstBatch) {
    if (c.name.startsWith("system.")) continue
    await prisma.$runCommandRaw({ delete: c.name, deletes: [{ q: {}, limit: 0 }] })
  }
}

/**
 * Fixed test packages for payment mechanics, independent of the live catalog
 * in PACKAGE_SEEDS (which the owner changes over time).
 */
const TEST_PACKAGES = [
  { key: "starter", name: "Starter", priceMinor: 29900, credits: 50, aiInsights: 50, deepResearch: 0, exportAllowed: true, sortOrder: 11 },
  { key: "growth", name: "Growth", priceMinor: 59900, credits: 150, aiInsights: 150, deepResearch: 10, exportAllowed: true, sortOrder: 12 },
  { key: "pro", name: "Pro", priceMinor: 99900, credits: 300, aiInsights: 300, deepResearch: 30, exportAllowed: true, sortOrder: 13 },
]

export async function seed() {
  await seedCatalog(prisma)
  for (const p of TEST_PACKAGES) {
    if (!(await prisma.creditPackage.findUnique({ where: { key: p.key } }))) await prisma.creditPackage.create({ data: { ...p, currency: "EGP", enabled: true } })
  }
}

export async function createUser(opts: { role?: Role; credits?: number; email?: string } = {}) {
  const user = await prisma.user.create({
    data: {
      email: opts.email ?? `u-${randomBytes(4).toString("hex")}@test.local`,
      name: "Test User",
      role: opts.role ?? "CLIENT",
      hasCompletedOnboarding: true,
      accountStatus: "ACTIVE",
    },
  })
  if (opts.credits) {
    await grantCredits({ userId: user.id, amount: opts.credits, type: "PURCHASE", idempotencyKey: `seed:${user.id}` })
  }
  return user
}

export const ADMIN_ACTOR = (id: string) => ({ id, role: "ADMIN" })

export async function enableVodafoneCash(adminId: string) {
  await setConfig(
    "payments.vodafoneCash",
    { ...DEFAULT_VODAFONE_CASH_CONFIG, enabled: true, destinationNumber: "01000000000", recipientName: "Test Recipient" },
    { id: adminId, role: "ADMIN" },
  )
}

export function key() {
  return `k_${randomBytes(8).toString("hex")}`
}

export { makePng } from "../fixtures"
