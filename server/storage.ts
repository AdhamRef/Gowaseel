import { createHmac, randomBytes, timingSafeEqual } from "crypto"
import { mkdir, readFile, rm, writeFile } from "fs/promises"
import path from "path"
import { appUrl, authSecret, env } from "./env"
import { AppError } from "./errors"
import { logger } from "./logger"

/**
 * Private object storage for payment screenshots and exports.
 *  - "s3": any S3-compatible bucket (AWS S3, Cloudflare R2, MinIO). Bucket
 *    must be PRIVATE; access only via short-lived presigned URLs.
 *  - "local": files under STORAGE_LOCAL_DIR (outside /public), served only
 *    through /api/files with an HMAC-signed, expiring token. Dev/single-host.
 * Keys are randomized server-side; user input never becomes a path.
 */

const KEY_RE = /^[a-z0-9][a-z0-9/_.-]{5,200}$/

export function randomKey(prefix: string, ext: string) {
  const d = new Date()
  return `${prefix}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(16).toString("hex")}.${ext}`
}

function assertKey(key: string) {
  if (!KEY_RE.test(key) || key.includes("..")) throw new AppError("VALIDATION_FAILED", "invalid storage key")
}

function driver(): "s3" | "local" {
  const e = env()
  if (e.STORAGE_DRIVER) return e.STORAGE_DRIVER
  return e.S3_BUCKET ? "s3" : "local"
}

async function s3() {
  const e = env()
  const { S3Client } = await import("@aws-sdk/client-s3")
  return new S3Client({
    region: e.S3_REGION || "auto",
    endpoint: e.S3_ENDPOINT || undefined,
    forcePathStyle: !!e.S3_ENDPOINT,
    credentials: e.S3_ACCESS_KEY_ID && e.S3_SECRET_ACCESS_KEY ? { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY } : undefined,
  })
}

function localPath(key: string) {
  // path.resolve resolves a relative dir against the working directory. Not naming process.cwd()
  // keeps the build tracer from copying the whole project into every storage-using function.
  const root = path.resolve(env().STORAGE_LOCAL_DIR)
  const p = path.resolve(root, key)
  if (!p.startsWith(root + path.sep)) throw new AppError("VALIDATION_FAILED", "invalid storage key")
  return p
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  assertKey(key)
  if (driver() === "s3") {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3")
    const client = await s3()
    await client.send(new PutObjectCommand({ Bucket: env().S3_BUCKET!, Key: key, Body: body, ContentType: contentType, ServerSideEncryption: env().S3_ENDPOINT ? undefined : "AES256" }))
    return
  }
  if (env().NODE_ENV === "production") logger.warn("STORAGE_DRIVER=local in production: files are only as durable as this host's disk")
  const p = localPath(key)
  await mkdir(path.dirname(p), { recursive: true })
  await writeFile(p, body)
}

export async function getObject(key: string): Promise<Buffer> {
  assertKey(key)
  if (driver() === "s3") {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3")
    const client = await s3()
    const res = await client.send(new GetObjectCommand({ Bucket: env().S3_BUCKET!, Key: key }))
    const bytes = await res.Body!.transformToByteArray()
    return Buffer.from(bytes)
  }
  return readFile(localPath(key))
}

export async function deleteObject(key: string) {
  assertKey(key)
  if (driver() === "s3") {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3")
    const client = await s3()
    await client.send(new DeleteObjectCommand({ Bucket: env().S3_BUCKET!, Key: key }))
    return
  }
  await rm(localPath(key), { force: true })
}

function sign(payload: string) {
  return createHmac("sha256", env().STORAGE_SIGNING_SECRET || authSecret()).update(payload).digest("base64url")
}

/**
 * Short-lived download URL. Callers MUST check authorization before calling.
 */
export async function signedUrl(key: string, opts: { ttlSeconds: number; filename?: string; contentType?: string; inline?: boolean }) {
  assertKey(key)
  const ttl = Math.max(30, Math.min(opts.ttlSeconds, 3600))
  if (driver() === "s3") {
    const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([import("@aws-sdk/client-s3"), import("@aws-sdk/s3-request-presigner")])
    const client = await s3()
    const disposition = opts.filename ? `${opts.inline ? "inline" : "attachment"}; filename="${opts.filename.replace(/[^\w.-]/g, "_")}"` : undefined
    return getSignedUrl(client, new GetObjectCommand({ Bucket: env().S3_BUCKET!, Key: key, ResponseContentDisposition: disposition, ResponseContentType: opts.contentType }), { expiresIn: ttl })
  }
  const exp = Math.floor(Date.now() / 1000) + ttl
  const fn = opts.filename ?? ""
  const ct = opts.contentType ?? "application/octet-stream"
  const inline = opts.inline ? "1" : "0"
  const sig = sign(`${key}|${exp}|${fn}|${ct}|${inline}`)
  const qs = new URLSearchParams({ k: key, e: String(exp), f: fn, c: ct, i: inline, s: sig })
  return `${appUrl()}/api/files?${qs}`
}

export function verifyLocalToken(params: URLSearchParams) {
  const key = params.get("k") ?? ""
  const exp = Number(params.get("e"))
  const fn = params.get("f") ?? ""
  const ct = params.get("c") ?? "application/octet-stream"
  const inline = params.get("i") === "1" ? "1" : "0"
  const sig = params.get("s") ?? ""
  if (!key || !exp || exp < Date.now() / 1000) return null
  const expected = Buffer.from(sign(`${key}|${exp}|${fn}|${ct}|${inline}`))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  return { key, filename: fn, contentType: ct, inline: inline === "1" }
}

export function storageDriver() {
  return driver()
}
