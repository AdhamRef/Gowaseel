import type { ProviderRoutingPolicy, SourceProvider } from "@prisma/client"
import { prisma } from "../db"
import { env } from "../env"
import { getConfig } from "../config/adminConfig"
import { aiAvailability } from "../ai/engine"
import { PUBLIC_BUSINESS_DATA_LABEL } from "./confidential"
import { DEFAULT_POLICY_KEY, checkEligibility, selectPrimary, type ProviderStats } from "../providers/routing"

/**
 * What public pages may claim RIGHT NOW, derived from the same rules that
 * create jobs (provider eligibility + routing order), AI availability and the
 * payment config. Marketing copy reads this instead of assuming features.
 * Read-only (never creates a default policy) and conservative: any failure
 * reports every capability as off.
 */
export interface PublicCapabilities {
  /** AI sales angles + openers can be generated for new campaigns. */
  ai: boolean
  /** Vodafone Cash checkout is enabled with a destination number and recipient. */
  checkout: boolean
  /** New campaigns are served by a real (non-demo) source. */
  realData: boolean
  /** The primary real source permits exporting delivered companies. */
  export: boolean
  /** A free, masked preview with real results is available after signup. */
  trial: boolean
  /** Companies in the free preview. */
  trialSize: number
  /** Attribution of each real source in the routing chain (for the trust section). */
  sources: string[]
}

export const NO_CAPABILITIES: PublicCapabilities = { ai: false, checkout: false, realData: false, export: false, trial: false, trialSize: 0, sources: [] }

export interface CapabilityInputs {
  policy: Pick<ProviderRoutingPolicy, "mode" | "primaryProviderKey" | "fallbackChain" | "killSwitch">
  providers: SourceProvider[]
  /** Unused since routing has no auto modes for discovery; kept for callers/tests. */
  stats?: Record<string, ProviderStats>
  trialPreviewLimit: number
  payments: { enabled: boolean; destinationNumber: string; recipientName: string }
  aiAvailable: boolean
}

/** Public description of a source: what kind of data, never which vendor. */
function attributionOf(p: SourceProvider) {
  return p.isDemo ? "بيانات تجريبية" : PUBLIC_BUSINESS_DATA_LABEL
}

/** Pure: mirrors buildProviderSnapshot's choice — the policy's named primary only (no fallbacks). */
export function deriveCapabilities(i: CapabilityInputs): PublicCapabilities {
  const eligible = i.providers.filter((p) => p.adapterKey !== "local_cache" && checkEligibility(p).eligible)
  const primary = selectPrimary(eligible, i.policy)
  const realData = !!primary && !primary.isDemo && !i.policy.killSwitch
  const chain = realData && primary ? [primary] : []
  return {
    ai: i.aiAvailable,
    checkout: i.payments.enabled && !!i.payments.destinationNumber && !!i.payments.recipientName,
    realData,
    export: realData && primary!.permittedUses.includes("EXPORT"),
    trial: realData && i.trialPreviewLimit > 0,
    trialSize: realData ? i.trialPreviewLimit : 0,
    sources: [...new Set(chain.map(attributionOf))],
  }
}

async function load(): Promise<PublicCapabilities> {
  const [policy, providers, search, payments, ai] = await Promise.all([
    prisma.providerRoutingPolicy.findUnique({ where: { key: DEFAULT_POLICY_KEY } }),
    prisma.sourceProvider.findMany({ orderBy: { priority: "asc" } }),
    getConfig("search"),
    getConfig("payments.vodafoneCash"),
    aiAvailability(),
  ])
  return deriveCapabilities({
    policy: policy ?? { mode: "MANUAL_PRIMARY", primaryProviderKey: env().SOURCE_PROVIDER, fallbackChain: [], killSwitch: false },
    providers,
    trialPreviewLimit: search.trialPreviewLimit,
    payments,
    aiAvailable: ai.available,
  })
}

const TTL_MS = 60_000
let memo: { at: number; value: PublicCapabilities } | null = null

export async function getPublicCapabilities(opts: { fresh?: boolean } = {}): Promise<PublicCapabilities> {
  if (!opts.fresh && memo && Date.now() - memo.at < TTL_MS) return memo.value
  try {
    const value = await load()
    memo = { at: Date.now(), value }
    return value
  } catch {
    return NO_CAPABILITIES
  }
}
