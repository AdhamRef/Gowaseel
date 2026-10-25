import type { DiscoveryProvider } from "./types"
import { demoProvider } from "./adapters/demo"
import { localCacheProvider } from "./adapters/localCache"
import { outscraperProvider } from "./adapters/outscraper"

/**
 * INSTALLED adapters. New business discovery uses Outscraper only; the cache
 * re-serves permitted records and `demo` exists for local/E2E environments.
 * Adding a source means writing + testing an adapter (docs/PROVIDER_ADAPTER_CONTRACT.md).
 */
const ADAPTERS: Record<string, DiscoveryProvider> = {
  [localCacheProvider.capabilities.adapterKey]: localCacheProvider,
  [demoProvider.capabilities.adapterKey]: demoProvider,
  [outscraperProvider.capabilities.adapterKey]: outscraperProvider,
}

export { CACHE_REUSABLE_SOURCES, RETIRED_ADAPTER_KEYS, isRetiredAdapter } from "./sources"

/** Test hook: register a mock adapter (never used in app code). */
export function registerAdapterForTests(p: DiscoveryProvider) {
  ADAPTERS[p.capabilities.adapterKey] = p
}

export function getAdapter(adapterKey: string): DiscoveryProvider | null {
  return ADAPTERS[adapterKey] ?? null
}

export function listAdapters(): DiscoveryProvider[] {
  return Object.values(ADAPTERS)
}

export function credentialsReady(p: DiscoveryProvider, getSecret = (k: string) => process.env[k]): boolean {
  return p.capabilities.credentialEnvVars.every((k) => !!getSecret(k))
}

/** Masked credential readiness for the admin console (never the value). */
export function credentialStatus(p: DiscoveryProvider) {
  return p.capabilities.credentialEnvVars.map((envVar) => {
    const v = process.env[envVar]
    return { envVar, present: !!v, masked: v ? `${"•".repeat(6)}${v.slice(-4)}` : null }
  })
}
