"use client"

/**
 * Browser API client. Every API error has the shape
 * { error: { code, message, details? } } — `message` is safe Arabic text.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export function newIdempotencyKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return `k_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; idempotencyKey?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers["Content-Type"] = "application/json"
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey
  const res = await fetch(path, {
    method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
    headers,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    signal: opts.signal,
    credentials: "same-origin",
    cache: "no-store",
  })
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: Record<string, unknown> } | string } | null)?.error
    if (typeof err === "string") throw new ApiError(err, "ERROR", res.status)
    throw new ApiError(err?.message ?? "حصل خطأ غير متوقع. جرّب تاني.", err?.code ?? "INTERNAL", res.status, err?.details)
  }
  return data as T
}

function safeJson(t: string) {
  try {
    return JSON.parse(t)
  } catch {
    return null
  }
}

/** SWR fetcher. */
export const fetcher = <T,>(url: string) => api<T>(url)
