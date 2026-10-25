/**
 * Live smoke test for the Outscraper adapter — no database involved.
 *
 *   node node_modules/tsx/dist/cli.mjs scripts/outscraper-smoke.ts [limit] [categoryKey] [governorateKey] [cityKey] [districtKey]
 *   e.g. … scripts/outscraper-smoke.ts 5 restaurants cairo cairo-city nasr-city
 *
 * Reads OUTSCRAPER_API_KEY from the environment (.env is loaded).
 * Each returned place counts toward the 500 free places/month — keep limit small.
 */
import "dotenv/config"
import { outscraperProvider, outscraperQueryText } from "../server/providers/adapters/outscraper"
import type { CanonicalQuery } from "../server/search/query"
import type { ProviderRuntimeConfig } from "../server/providers/types"

async function main() {
  const [limitArg, category = "restaurants", gov = "cairo", city = "cairo-city", district = "nasr-city"] = process.argv.slice(2)
  const limit = Math.max(1, Math.min(20, Number(limitArg) || 5))
  const query: CanonicalQuery = { intent: "BUSINESS", categoryKey: category, keywords: null, keywordsNormalized: null, governorateKey: gov, cityKey: city || null, districtKey: district || null, requirePhone: false, requireWebsite: false }
  const ctx = { config: { timeoutMs: 120_000 } as ProviderRuntimeConfig, signal: new AbortController().signal, fetchImpl: fetch, getSecret: (k: string) => process.env[k] }

  const health = await outscraperProvider.healthCheck(ctx)
  console.log(`health: ${health.ok ? "OK" : "FAILED"} — ${health.message} (${health.latencyMs}ms)`)
  if (!health.ok) process.exit(1)

  console.log(`searching: "${outscraperQueryText(query)}" (limit ${limit})`)
  const t0 = Date.now()
  const page = await outscraperProvider.search({ query, jobId: "smoke", userId: "smoke", limit, cursor: null, isDemoJob: false }, ctx)
  const withPhone = page.items.filter((i) => i.phones.length).length
  const withSite = page.items.filter((i) => i.website).length
  console.log(`got ${page.items.length} places in ${Date.now() - t0}ms · with phone ${withPhone} · with website ${withSite} · requests ${page.usage.requests}`)
  // Aggregates only — never print business names, phones or addresses to logs.
  const known = (k: "rating" | "reviewCount" | "businessStatus" | "verified") => page.items.filter((i) => i.attributes?.[k] != null).length
  const statuses = page.items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.attributes?.businessStatus ?? "unknown"]: (m[i.attributes?.businessStatus ?? "unknown"] ?? 0) + 1 }), {})
  console.log(`fields known · rating ${known("rating")} · reviews ${known("reviewCount")} · status ${known("businessStatus")} · verified ${known("verified")} · billed places ${page.usage.rawRecords}`)
  console.log(`statuses: ${JSON.stringify(statuses)}`)
}

main().catch((e) => {
  console.error("FAILED:", e instanceof Error ? `${e.name}: ${e.message}` : e)
  process.exit(1)
})
