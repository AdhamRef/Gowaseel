/**
 * Data migration: switch the live catalog to the Oct 2026 plans
 * (الأساسية 399 / النمو 799 / التوسع 1499).
 *
 *   node node_modules/tsx/dist/cli.mjs scripts/pricing-oct-2026.ts            # dry run (default)
 *   node node_modules/tsx/dist/cli.mjs scripts/pricing-oct-2026.ts --apply    # write
 *
 * Run `prisma db push` first (the plan-perk fields are new).
 *
 * What it changes (audited like an admin edit in /admin/packages):
 *   - creates the three plans from PACKAGE_SEEDS (or updates them if they already exist);
 *   - DISABLES every other package (never deletes: orders keep their package and snapshot).
 * What it NEVER touches: orders, wallets, ledger, entitlements, campaigns.
 * Open orders keep the price and quantities snapshotted when they were created.
 */
import "dotenv/config"
import { prisma } from "../server/db"
import { writeAudit } from "../server/audit"
import { PACKAGE_SEEDS } from "../server/seed/catalog"

const apply = process.argv.includes("--apply")
const egp = (minor: number) => (minor / 100).toLocaleString("en-US")

async function main() {
  console.log(apply ? "APPLY mode — writing changes" : "DRY RUN — nothing is written (pass --apply to write)")
  const keep = new Set(PACKAGE_SEEDS.map((p) => p.key))

  for (const seed of PACKAGE_SEEDS) {
    const before = await prisma.creditPackage.findUnique({ where: { key: seed.key } })
    const data = { ...seed, currency: "EGP", enabled: true }
    console.log(`- ${before ? "update" : "create"} ${seed.key}: ${egp(seed.priceMinor)} EGP · ${seed.credits} leads · library ${seed.libraryAccess}`)
    if (!apply) continue
    const p = before ? await prisma.creditPackage.update({ where: { id: before.id }, data }) : await prisma.creditPackage.create({ data })
    await writeAudit({
      actorRole: "SYSTEM", entity: "CreditPackage", entityId: p.id, action: before ? "PACKAGE_UPDATED" : "PACKAGE_CREATED",
      meta: { script: "pricing-oct-2026", before: before ? { priceMinor: before.priceMinor, credits: before.credits, enabled: before.enabled } : null, after: data },
    })
  }

  const others = await prisma.creditPackage.findMany({ where: { enabled: true, key: { notIn: [...keep] } } })
  for (const p of others) {
    console.log(`- disable ${p.key} (${p.name}, ${egp(p.priceMinor)} EGP)`)
    if (!apply) continue
    await prisma.creditPackage.update({ where: { id: p.id }, data: { enabled: false } })
    await writeAudit({ actorRole: "SYSTEM", entity: "CreditPackage", entityId: p.id, action: "PACKAGE_UPDATED", meta: { script: "pricing-oct-2026", patch: { enabled: false } } })
  }

  const open = await prisma.paymentOrder.count({ where: { kind: "CREDITS", status: { in: ["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO"] } } })
  console.log(`Open package orders (keep their old price and quantities): ${open}`)
  console.log(apply ? "Done." : "Dry run complete — re-run with --apply to write.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
