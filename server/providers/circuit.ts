import { prisma } from "../db"

export const CIRCUIT_FAILURE_THRESHOLD = 3
export const CIRCUIT_OPEN_MS = 5 * 60_000

/** Shared (DB-backed) circuit breaker so all worker instances agree. */
export async function isCircuitOpen(providerKey: string, now = new Date()) {
  const p = await prisma.sourceProvider.findUnique({ where: { key: providerKey }, select: { circuitState: true, circuitOpenedUntil: true } })
  if (!p) return true
  if (p.circuitState !== "OPEN") return false
  if (p.circuitOpenedUntil && p.circuitOpenedUntil <= now) {
    // Cool-down elapsed: allow a trial call.
    await prisma.sourceProvider.updateMany({ where: { key: providerKey, circuitState: "OPEN" }, data: { circuitState: "HALF_OPEN" } })
    return false
  }
  return true
}

export async function recordProviderSuccess(providerKey: string, latencyMs: number) {
  await prisma.sourceProvider.updateMany({
    where: { key: providerKey },
    data: { circuitState: "CLOSED", consecutiveFailures: 0, circuitOpenedUntil: null, health: "HEALTHY", lastLatencyMs: latencyMs },
  })
}

export async function recordProviderFailure(providerKey: string, message: string) {
  const p = await prisma.sourceProvider.update({
    where: { key: providerKey },
    data: { consecutiveFailures: { increment: 1 }, health: "DEGRADED", lastHealthMessage: message.slice(0, 300) },
  })
  if (p.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD || p.circuitState === "HALF_OPEN") {
    await prisma.sourceProvider.update({
      where: { key: providerKey },
      data: { circuitState: "OPEN", circuitOpenedUntil: new Date(Date.now() + CIRCUIT_OPEN_MS), health: "DOWN" },
    })
  }
}
