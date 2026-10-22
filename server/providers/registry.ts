import type { DiscoveryProvider } from "./types"
import { demoProvider } from "./adapters/demo"
import { localCacheProvider } from "./adapters/localCache"
import { outscraperProvider } from "./adapters/outscraper"
import { apifyProvider } from "./adapters/apify"
import { googlePlacesProvider } from "./adapters/googlePlaces"
import { osmOverpassProvider } from "./adapters/osmOverpass"
import { geoapifyProvider } from "./adapters/geoapify"
import { serpapiMapsProvider } from "./adapters/serpapiMaps"
import { yellowPagesProvider } from "./adapters/yellowPages"

/**
 * INSTALLED adapters. Admins can only enable/route among these. Adding a
 * new source means writing + testing an adapter (docs/PROVIDER_ADAPTER_CONTRACT.md).
 */
const ADAPTERS: Record<string, DiscoveryProvider> = {
  [localCacheProvider.capabilities.adapterKey]: localCacheProvider,
  [demoProvider.capabilities.adapterKey]: demoProvider,
  [outscraperProvider.capabilities.adapterKey]: outscraperProvider,
  [apifyProvider.capabilities.adapterKey]: apifyProvider,
  [googlePlacesProvider.capabilities.adapterKey]: googlePlacesProvider,
  [osmOverpassProvider.capabilities.adapterKey]: osmOverpassProvider,
  [geoapifyProvider.capabilities.adapterKey]: geoapifyProvider,
  [serpapiMapsProvider.capabilities.adapterKey]: serpapiMapsProvider,
  [yellowPagesProvider.capabilities.adapterKey]: yellowPagesProvider,
}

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
