import dns from "dns"
import http from "http"
import https from "https"
import net from "net"
import type { LookupFunction } from "net"

/**
 * SSRF-safe HTTP GET for enrichment of public business websites.
 *  - http/https only, default ports only
 *  - every resolved address is checked AT CONNECT TIME (custom lookup), so
 *    DNS rebinding cannot swap in a private IP after validation
 *  - blocks loopback, private, link-local, CGNAT, multicast, cloud metadata
 *  - redirects are followed manually and each hop is re-validated
 *  - response size and time are bounded
 */

export class SafeFetchError extends Error {
  constructor(
    message: string,
    readonly code: "BLOCKED" | "TIMEOUT" | "TOO_LARGE" | "HTTP" | "NETWORK",
    /** Underlying system error code (e.g. ENOTFOUND) for NETWORK failures. */
    readonly sysCode?: string,
  ) {
    super(message)
    this.name = "SafeFetchError"
  }
}

export function isBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true // link-local + metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    if (a === 192 && b === 0) return true
    if (a === 198 && (b === 18 || b === 19)) return true
    if (a >= 224) return true // multicast/reserved/broadcast
    return false
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase()
    if (v === "::" || v === "::1") return true
    if (v.startsWith("fc") || v.startsWith("fd")) return true // ULA
    if (/^fe[89ab]/.test(v)) return true // link-local
    if (v.startsWith("ff")) return true // multicast
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isBlockedIp(mapped[1])
    if (v.startsWith("fd00:ec2::254")) return true
    return false
  }
  return true
}

const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4)
    const list = (addresses as unknown as dns.LookupAddress[]) ?? []
    const bad = list.find((a) => isBlockedIp(a.address))
    if (!list.length || bad) {
      return callback(new SafeFetchError(`blocked address for ${hostname}`, "BLOCKED") as NodeJS.ErrnoException, "", 4)
    }
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list)
    callback(null, list[0].address, list[0].family)
  })
}

export function validateUrl(raw: string): URL {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw new SafeFetchError("invalid url", "BLOCKED")
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new SafeFetchError("protocol not allowed", "BLOCKED")
  if (u.username || u.password) throw new SafeFetchError("credentials in url", "BLOCKED")
  if (u.port && u.port !== "80" && u.port !== "443") throw new SafeFetchError("port not allowed", "BLOCKED")
  const host = u.hostname.replace(/^\[|\]$/g, "")
  if (net.isIP(host) && isBlockedIp(host)) throw new SafeFetchError("ip not allowed", "BLOCKED")
  if (/^(localhost|metadata\.google\.internal)$/i.test(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new SafeFetchError("host not allowed", "BLOCKED")
  }
  return u
}

export interface SafeResponse {
  url: string
  status: number
  contentType: string
  body: string
}

function getOnce(u: URL, timeoutMs: number, maxBytes: number): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === "https:" ? https : http
    const req = mod.request(
      u,
      {
        method: "GET",
        lookup: safeLookup,
        timeout: timeoutMs,
        headers: { "User-Agent": "GowaselBot/1.0 (+business-contact-discovery; respects robots.txt)", Accept: "text/html,text/plain;q=0.9" },
      },
      (res) => {
        let size = 0
        const chunks: Buffer[] = []
        res.on("data", (c: Buffer) => {
          size += c.length
          if (size > maxBytes) {
            req.destroy(new SafeFetchError("response too large", "TOO_LARGE"))
            return
          }
          chunks.push(c)
        })
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }))
        res.on("error", reject)
      },
    )
    req.on("timeout", () => req.destroy(new SafeFetchError("timeout", "TIMEOUT")))
    req.on("error", (e) => reject(e instanceof SafeFetchError ? e : new SafeFetchError(e.message, "NETWORK", (e as NodeJS.ErrnoException).code)))
    req.end()
  })
}

export async function safeGet(raw: string, opts: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number } = {}): Promise<SafeResponse> {
  const timeoutMs = opts.timeoutMs ?? 5000
  const maxBytes = opts.maxBytes ?? 512_000
  let current = validateUrl(raw)
  for (let hop = 0; hop <= (opts.maxRedirects ?? 3); hop++) {
    const res = await getOnce(current, timeoutMs, maxBytes)
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      current = validateUrl(new URL(res.headers.location, current).toString())
      continue
    }
    return { url: current.toString(), status: res.status, contentType: String(res.headers["content-type"] ?? ""), body: res.body }
  }
  throw new SafeFetchError("too many redirects", "HTTP")
}
