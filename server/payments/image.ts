import { createHash } from "crypto"
import { imageSize } from "image-size"
import { AppError } from "../errors"

export type AllowedMime = "image/jpeg" | "image/png" | "image/webp"

/** Detect the real type from magic bytes; the client-declared MIME is ignored. */
export function sniffImageMime(buf: Buffer): AllowedMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg"
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png"
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp"
  return null
}

export interface ValidatedImage {
  mime: AllowedMime
  ext: "jpg" | "png" | "webp"
  bytes: number
  width: number
  height: number
  sha256: string
}

export function validatePaymentScreenshot(
  buf: Buffer,
  policy: { maxBytes: number; maxDimension: number; allowedMimeTypes: string[] },
): ValidatedImage {
  if (buf.length === 0) throw new AppError("INVALID_FILE", "الملف فاضي")
  if (buf.length > policy.maxBytes) throw new AppError("INVALID_FILE", `حجم الصورة أكبر من ${Math.round(policy.maxBytes / 1_000_000)} ميجا`)
  const mime = sniffImageMime(buf)
  if (!mime || !policy.allowedMimeTypes.includes(mime)) throw new AppError("INVALID_FILE", "لازم الصورة تكون JPG أو PNG أو WebP")
  let dims: { width?: number; height?: number }
  try {
    dims = imageSize(buf)
  } catch {
    throw new AppError("INVALID_FILE", "الصورة تالفة أو مش صورة حقيقية")
  }
  const width = dims.width ?? 0
  const height = dims.height ?? 0
  if (width < 50 || height < 50) throw new AppError("INVALID_FILE", "الصورة صغيرة جدًا")
  if (width > policy.maxDimension || height > policy.maxDimension) throw new AppError("INVALID_FILE", "أبعاد الصورة كبيرة جدًا")
  // Reject polyglots: SVG/HTML/script markers inside an "image".
  const head = buf.subarray(0, Math.min(buf.length, 4096)).toString("latin1").toLowerCase()
  if (/<script|<svg|<html|<\?php/.test(head)) throw new AppError("INVALID_FILE", "الملف فيه محتوى غير مسموح")
  return {
    mime,
    ext: mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp",
    bytes: buf.length,
    width,
    height,
    sha256: createHash("sha256").update(buf).digest("hex"),
  }
}
