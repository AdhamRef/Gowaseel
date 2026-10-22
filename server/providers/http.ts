import { ProviderError } from "./types"

/** Fetch with a hard timeout, mapping HTTP failures to typed ProviderErrors. */
export async function providerFetch(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit & { timeoutMs: number; parentSignal?: AbortSignal },
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error("timeout")), init.timeoutMs)
  const onParentAbort = () => controller.abort(new Error("cancelled"))
  init.parentSignal?.addEventListener("abort", onParentAbort)
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal, redirect: "error" })
    if (res.status === 401 || res.status === 403) throw new ProviderError(`auth failed (${res.status})`, "AUTH", false)
    if (res.status === 429) throw new ProviderError("rate limited", "RATE_LIMIT", true)
    if (res.status >= 500) throw new ProviderError(`upstream ${res.status}`, "UPSTREAM", true)
    if (!res.ok) throw new ProviderError(`request failed (${res.status})`, "UPSTREAM", false)
    try {
      return await res.json()
    } catch {
      throw new ProviderError("invalid JSON", "BAD_RESPONSE", false)
    }
  } catch (e) {
    if (e instanceof ProviderError) throw e
    if (controller.signal.aborted) throw new ProviderError("timeout", "TIMEOUT", true)
    throw new ProviderError(e instanceof Error ? e.message : "network error", "UPSTREAM", true)
  } finally {
    clearTimeout(timer)
    init.parentSignal?.removeEventListener("abort", onParentAbort)
  }
}

export function str(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim()
  if (typeof v === "number") return String(v)
  return null
}

export function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : v
  return typeof n === "number" && Number.isFinite(n) ? n : null
}

export function strList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(str).filter((x): x is string => !!x)
  const s = str(v)
  return s ? s.split(/[,;]\s*/).filter(Boolean) : []
}
