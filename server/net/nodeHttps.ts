import https from "node:https"
import zlib from "node:zlib"

/**
 * Minimal fetch-compatible GET over node:https.
 *
 * Why: some Cloudflare-fronted sites (e.g. yellowpages.com.eg) reject Node's
 * built-in fetch (undici) by client fingerprint even with identical headers,
 * while a plain HTTPS request is served normally. Supports gzip/deflate/br,
 * a hard timeout, AbortSignal and same-host redirects (max 3). GET only.
 */
export async function nodeHttpsFetch(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
  let url = new URL(typeof input === "string" || input instanceof URL ? input : input.url)
  const headers: Record<string, string> = { "Accept-Encoding": "gzip, deflate, br" }
  new Headers(init.headers ?? {}).forEach((v, k) => (headers[k] = v))
  const signal = init.signal ?? undefined
  const originHost = url.host

  for (let hop = 0; hop <= 3; hop++) {
    if (url.protocol !== "https:") throw new TypeError("nodeHttpsFetch: https only")
    const res = await new Promise<{ status: number; headers: Record<string, string>; body: Buffer }>((resolve, reject) => {
      const req = https.request({ host: url.hostname, port: url.port || 443, path: url.pathname + url.search, method: "GET", headers, timeout: 30_000 }, (r) => {
        const chunks: Buffer[] = []
        r.on("data", (d: Buffer) => chunks.push(d))
        r.on("end", () => {
          const raw = Buffer.concat(chunks)
          const enc = String(r.headers["content-encoding"] ?? "").toLowerCase()
          let body: Buffer = raw as Buffer
          try {
            if (enc.includes("br")) body = zlib.brotliDecompressSync(raw)
            else if (enc.includes("gzip")) body = zlib.gunzipSync(raw)
            else if (enc.includes("deflate")) body = zlib.inflateSync(raw)
          } catch {
            body = raw
          }
          const h: Record<string, string> = {}
          for (const [k, v] of Object.entries(r.headers)) if (v !== undefined) h[k] = Array.isArray(v) ? v.join(", ") : String(v)
          delete h["content-encoding"]
          delete h["content-length"]
          resolve({ status: r.statusCode ?? 0, headers: h, body })
        })
        r.on("error", reject)
      })
      req.on("timeout", () => req.destroy(new Error("timeout")))
      req.on("error", reject)
      const onAbort = () => req.destroy(new Error("aborted"))
      if (signal) {
        if (signal.aborted) return req.destroy(new Error("aborted"))
        signal.addEventListener("abort", onAbort, { once: true })
      }
      req.end()
    })
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      const next = new URL(res.headers.location, url)
      if (next.host !== originHost) throw new TypeError("nodeHttpsFetch: cross-host redirect refused")
      url = next
      continue
    }
    return new Response(res.status === 204 || res.status === 304 ? null : new Uint8Array(res.body), { status: res.status, headers: res.headers })
  }
  throw new TypeError("nodeHttpsFetch: too many redirects")
}
