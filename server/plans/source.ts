import { prisma } from "../db"
import { getActivePolicy } from "../providers/routing"
import { getAdapter } from "../providers/registry"
import type { FilterKey, FilterSupport } from "../providers/types"

/**
 * The live data source's declared filter support (server-only). Plans compile
 * against this, so they never offer a criterion the source can't honour.
 * Unknown/missing source = no attribute filters (phone + ordering still work).
 */
export async function activeFilterSupport(): Promise<Partial<Record<FilterKey, FilterSupport>>> {
  try {
    const policy = await getActivePolicy()
    if (!policy.primaryProviderKey) return {}
    const row = await prisma.sourceProvider.findUnique({ where: { key: policy.primaryProviderKey }, select: { adapterKey: true } })
    return (row && getAdapter(row.adapterKey)?.capabilities.filterSupport) || {}
  } catch {
    return {}
  }
}
