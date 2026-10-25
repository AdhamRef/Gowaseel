/**
 * Data migration: make Outscraper the only source for NEW business discovery.
 *
 *   node node_modules/tsx/dist/cli.mjs scripts/providers-outscraper-only.ts            # dry run (default)
 *   node node_modules/tsx/dist/cli.mjs scripts/providers-outscraper-only.ts --apply    # write
 *
 * What it changes (versioned + audited, like an admin change):
 *   - routing policy "default": primary = outscraper, mode MANUAL_PRIMARY, no fallbacks;
 *   - retired providers (Yellow Pages, Google Places, Apify, SerpApi, Geoapify, OSM): disabled + noted.
 * What it NEVER touches: businesses, evidence, campaigns/results, orders, credits, exports.
 * It does NOT enable Outscraper: that needs OUTSCRAPER_API_KEY, a rights review and
 * (beyond the free tier) a verified price + spend caps — see docs/OUTSCRAPER_MIGRATION.md.
 * Code already enforces the policy (retired adapters are uninstalled); this aligns the stored config.
 */
import "dotenv/config"
import type { Prisma } from "@prisma/client"
import { prisma } from "../server/db"
import { writeAudit } from "../server/audit"
import { DEFAULT_POLICY_KEY } from "../server/providers/routing"
import { RETIRED_ADAPTER_KEYS } from "../server/providers/sources"
import { PROVIDER_SEEDS } from "../server/seed/catalog"

const apply = process.argv.includes("--apply")
const REASON = "Outscraper-only discovery policy (migration script)"

async function main() {
  console.log(apply ? "APPLY mode — writing changes" : "DRY RUN — nothing is written (pass --apply to write)")

  // 1) Outscraper row must exist (seeded disabled).
  const os = await prisma.sourceProvider.findUnique({ where: { key: "outscraper" } })
  if (!os) {
    const seed = PROVIDER_SEEDS.find((p) => p.key === "outscraper")
    if (!seed) throw new Error("outscraper seed missing")
    console.log("- outscraper provider row missing → create (disabled)")
    if (apply) await prisma.sourceProvider.create({ data: seed as Prisma.SourceProviderCreateInput })
  } else {
    console.log(`- outscraper: enabled=${os.enabled} rights=${os.rightsStatus} uses=${os.permittedUses.join("/")} key set=${!!process.env.OUTSCRAPER_API_KEY}`)
  }

  // 2) Routing policy: primary outscraper, no fallbacks.
  const policy = await prisma.providerRoutingPolicy.findUnique({ where: { key: DEFAULT_POLICY_KEY } })
  if (!policy) {
    console.log("- no routing policy → create (primary outscraper, no fallbacks)")
    if (apply) await prisma.providerRoutingPolicy.create({ data: { key: DEFAULT_POLICY_KEY, mode: "MANUAL_PRIMARY", primaryProviderKey: "outscraper", fallbackChain: [], useCacheFirst: true } })
  } else if (policy.primaryProviderKey !== "outscraper" || policy.fallbackChain.length || policy.mode !== "MANUAL_PRIMARY") {
    console.log(`- routing policy: primary ${policy.primaryProviderKey} → outscraper; fallbacks [${policy.fallbackChain.join(", ")}] → []; mode ${policy.mode} → MANUAL_PRIMARY`)
    if (apply) {
      const version = policy.version + 1
      const updated = await prisma.providerRoutingPolicy.update({
        where: { key: DEFAULT_POLICY_KEY },
        data: { primaryProviderKey: "outscraper", fallbackChain: [], mode: "MANUAL_PRIMARY", version },
      })
      const { id: _id, createdAt: _c, updatedAt: _u, ...snap } = updated
      await prisma.routingPolicyVersion.create({ data: { policyKey: DEFAULT_POLICY_KEY, version, snapshot: snap as unknown as Prisma.InputJsonValue, reason: REASON } })
      await writeAudit({ entity: "ProviderRoutingPolicy", entityId: DEFAULT_POLICY_KEY, action: "POLICY_UPDATED", meta: { version, reason: REASON, from: { primary: policy.primaryProviderKey, fallbacks: policy.fallbackChain } } })
    }
  } else {
    console.log("- routing policy already Outscraper-only")
  }

  // 3) Retired providers: disabled (rows kept for history).
  for (const key of RETIRED_ADAPTER_KEYS) {
    const p = await prisma.sourceProvider.findFirst({ where: { adapterKey: key } })
    if (!p) continue
    const note = `RETIRED ${new Date().toISOString().slice(0, 10)}: Outscraper is the only discovery source.`
    if (!p.enabled && p.rightsNotes?.startsWith("RETIRED")) {
      console.log(`- ${p.key}: already retired`)
      continue
    }
    console.log(`- ${p.key}: enabled ${p.enabled} → false (rights ${p.rightsStatus} kept for history)`)
    if (apply) {
      await prisma.sourceProvider.update({ where: { key: p.key }, data: { enabled: false, rightsNotes: `${note} ${p.rightsNotes ?? ""}`.trim().slice(0, 2000), configVersion: p.configVersion + 1 } })
      await writeAudit({ entity: "SourceProvider", entityId: p.key, action: "PROVIDER_RETIRED", meta: { reason: REASON } })
    }
  }

  // 4) History is preserved: report (counts only, no business data).
  const bySource = await prisma.business.groupBy({ by: ["primarySource"], _count: true })
  const purchased = await prisma.searchResult.count({ where: { visibility: "UNLOCKED" } })
  console.log(`- businesses kept by source: ${bySource.map((b) => `${b.primarySource}=${b._count}`).join(", ") || "none"}`)
  console.log(`- unlocked (purchased) results kept: ${purchased}`)
  console.log(apply ? "done." : "dry run complete.")
}

main()
  .catch((e) => {
    console.error("FAILED:", e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
