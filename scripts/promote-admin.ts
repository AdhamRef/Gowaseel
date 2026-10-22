/**
 * Promote an existing user to ADMIN (audited).
 *   npm run admin:promote -- someone@example.com
 * There is intentionally no UI/API to self-promote.
 */
import { prisma } from "@/server/db"
import { writeAudit } from "@/server/audit"

async function main() {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw new Error("usage: npm run admin:promote -- <email>")
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) throw new Error(`no user with email ${email} — register first`)
  await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } })
  await writeAudit({ actorId: null, actorRole: "CLI", entity: "User", entityId: user.id, action: "ROLE_PROMOTED_ADMIN", meta: { via: "scripts/promote-admin.ts" } })
  console.log(`${email} is now ADMIN`)
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
