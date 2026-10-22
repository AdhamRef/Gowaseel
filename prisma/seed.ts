/**
 * `npm run db:seed` — idempotent, create-only catalog seed (providers,
 * routing policy, credit packages, course + sample lesson). Safe on an
 * existing database: never overwrites admin-edited values or user data.
 */
import { prisma } from "@/server/db"
import { seedCatalog } from "@/server/seed/catalog"

seedCatalog(prisma)
  .then((r) => {
    console.log("seed complete", r)
    return prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
