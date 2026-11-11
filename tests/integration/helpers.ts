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

export async function seed() {
  await seedCatalog(prisma)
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
