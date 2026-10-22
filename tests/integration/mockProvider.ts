import { prisma } from "@/server/db"
import { registerAdapterForTests } from "@/server/providers/registry"
import { ProviderError, type DiscoveryProvider, type ProviderSearchInput, type RawBusiness } from "@/server/providers/types"

/** Mocked vendor adapter for CI — no live paid API is ever called. */
export interface MockBehavior {
  pages: RawBusiness[][]
  failWith?: ProviderError
  onCall?: (input: ProviderSearchInput, callNo: number) => Promise<void> | void
  calls: number
}

export const behaviors: Record<string, MockBehavior> = {}

export function mockAdapter(adapterKey: string): DiscoveryProvider {
  behaviors[adapterKey] = { pages: [], calls: 0 }
  return {
    capabilities: {
      adapterKey, pricing: { model: "PAID", summary: "test mock" }, displayName: `Mock ${adapterKey}`, isDemo: false, regions: ["EG"], categories: ["*"], intents: ["INDIVIDUAL", "BUSINESS"],
      fields: ["name", "phone", "website"], maxPageSize: 100, supportsPaging: true, requiresCredentials: false, credentialEnvVars: [],
      rightsSummary: "test", defaultRights: { contentUses: ["DISPLAY", "EXPORT", "REUSE"], identifierUses: ["DISPLAY", "CACHE"], contentRetentionDays: 30, displayRestricted: false },
    },
    async search(input) {
      const b = behaviors[adapterKey]
      b.calls++
      await b.onCall?.(input, b.calls)
      if (b.failWith) throw b.failWith
      const idx = input.cursor ? Number(input.cursor) : 0
      const items = (b.pages[idx] ?? []).slice(0, input.limit)
      return {
        items,
        nextCursor: idx + 1 < b.pages.length ? String(idx + 1) : null,
        usage: { requests: 1, queries: 1, runs: 1, rawRecords: items.length, detailCalls: 0, enrichmentCalls: 0 },
      }
    },
    async healthCheck() {
      return { ok: true, message: "mock", latencyMs: 0 }
    },
  }
}

export async function installMockProvider(key: string, overrides: Record<string, unknown> = {}) {
  registerAdapterForTests(mockAdapter(key))
  await prisma.sourceProvider.create({
    data: {
      key, adapterKey: key, name: `Mock ${key}`, enabled: true, priority: 10, permittedUses: ["DISPLAY", "EXPORT", "REUSE"], rightsStatus: "APPROVED",
      supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ["EG"], currency: "USD",
      costModel: { perRawRecord: 0.002, perRun: 0.01 }, fxRateToEgp: 50, maxRecordsPerRequest: 50, rateLimitPerMinute: 0, timeoutMs: 5000, retryCount: 1,
      dailySpendCapEgp: 1000, monthlySpendCapEgp: 10000, maxSpendPerJobEgp: 100, fallbackEligible: true,
      ...overrides,
    },
  })
}

export async function usePrimary(primary: string, fallback: string[] = [], extra: Record<string, unknown> = {}) {
  await prisma.providerRoutingPolicy.update({ where: { key: "default" }, data: { mode: "MANUAL_PRIMARY", primaryProviderKey: primary, fallbackChain: fallback, ...extra } })
}

let counter = 0
/** A qualified, unique Cairo business. Each call yields a distinct place. */
export function biz(o: Partial<RawBusiness> = {}): RawBusiness {
  counter++
  const n = String(counter).padStart(4, "0")
  return {
    externalId: `ext-${counter}-${Math.random().toString(36).slice(2, 8)}`,
    name: `Business ${n} ${Math.random().toString(36).slice(2, 6)}`,
    categories: ["restaurant"],
    address: "مدينة نصر، القاهرة",
    lat: 30 + counter * 0.01,
    lng: 31 + counter * 0.01,
    phones: [`010${String(10000000 + counter).slice(-8)}`],
    website: null,
    emails: [],
    socialLinks: [],
    ...o,
  }
}
