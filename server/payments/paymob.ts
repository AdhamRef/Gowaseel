import { createHmac, timingSafeEqual } from "crypto"
import type { PaymentOrder } from "@prisma/client"
import { prisma, isUniqueViolation } from "../db"
import { AppError } from "../errors"
import { logger } from "../logger"
import { getConfig } from "../config/adminConfig"
import { appUrl } from "../env"

/**
 * Paymob (card / wallet) — OFF unless the admin flag "payments.paymob.enabled"
 * is on AND all credentials are in env. Secrets never leave the server.
 *
 * Contract (developers.paymob.com, checked Oct 2026):
 *  - POST {base}/v1/intention/  · Authorization: "Token <SECRET_KEY>" · amount in cents
 *    · payment_methods = integration ids · special_reference comes back as merchant_order_id
 *    → client_secret; customer goes to {base}/unifiedcheckout/?publicKey=…&clientSecret=…
 *  - Transaction processed callback (POST JSON {obj}, ?hmac=…): HMAC-SHA512 (hex) with the
 *    HMAC secret over 20 fields concatenated in the documented order (see HMAC_FIELDS).
 * A payment counts only from a signature-verified callback with matching amount,
 * currency and success flags — never from the redirect or its query string.
 * UNVERIFIED until sandbox credentials exist: billing_data minimum fields and
 * any server-side transaction re-query (not implemented).
 */

export interface PaymobEnv {
  secretKey: string
  publicKey: string
  hmacSecret: string
  integrationIds: number[]
}

export function paymobEnv(): PaymobEnv | null {
  const secretKey = process.env.PAYMOB_SECRET_KEY?.trim()
  const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim()
  const hmacSecret = process.env.PAYMOB_HMAC_SECRET?.trim()
  const integrationIds = (process.env.PAYMOB_INTEGRATION_IDS ?? "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0)
  if (!secretKey || !publicKey || !hmacSecret || !integrationIds.length) return null
  return { secretKey, publicKey, hmacSecret, integrationIds }
}

export async function paymobReady(): Promise<boolean> {
  if (!paymobEnv()) return false
  return (await getConfig("payments.paymob")).enabled
}

// ------------------------------ Checkout session ------------------------------

export async function createPaymobSession(order: PaymentOrder, buyer: { email: string; name: string | null; phone: string | null }, fetchImpl: typeof fetch = fetch) {
  const env = paymobEnv()
  const cfg = await getConfig("payments.paymob")
  if (!env || !cfg.enabled) throw new AppError("PAYMENT_GATEWAY_DISABLED", "الدفع بالكارت مش متاح دلوقتي.")
  if (order.provider !== "PAYMOB" || order.status !== "AWAITING_TRANSFER") throw new AppError("INVALID_TRANSITION", "الطلب ده مش متاح للدفع بالكارت")
  if (order.expiresAt < new Date()) throw new AppError("ORDER_EXPIRED", "الطلب انتهت صلاحيته. اعمل طلب جديد.")
  const base = cfg.apiBaseUrl.replace(/\/$/, "")
  const [first, ...rest] = (buyer.name?.trim() || "Customer").split(/\s+/)
  const item = (order.itemSnapshot as { name?: string } | null)?.name ?? "GomeXo"
  const res = await fetchImpl(`${base}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${env.secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: order.amountMinor,
      currency: order.currency,
      payment_methods: env.integrationIds,
      items: [{ name: item.slice(0, 50), amount: order.amountMinor, quantity: 1 }],
      billing_data: {
        first_name: first, last_name: rest.join(" ") || first, email: buyer.email, phone_number: buyer.phone || "NA",
        apartment: "NA", floor: "NA", street: "NA", building: "NA", city: "NA", state: "NA", country: "EG",
      },
      special_reference: order.reference,
      notification_url: `${appUrl()}/api/payments/paymob/webhook`,
      redirection_url: `${appUrl()}/dashboard/billing/${order.id}?paid=card`,
      extras: { orderId: order.id },
    }),
  })
  if (!res.ok) {
    logger.warn({ status: res.status, orderId: order.id }, "paymob intention failed")
    throw new AppError("PAYMENT_GATEWAY_DISABLED", "مقدرناش نفتح صفحة الدفع دلوقتي. جرّب تاني أو ادفع بفودافون كاش.")
  }
  const body = (await res.json().catch(() => null)) as { client_secret?: string; id?: string } | null
  if (!body?.client_secret) throw new AppError("PAYMENT_GATEWAY_DISABLED", "مقدرناش نفتح صفحة الدفع دلوقتي.")
  return { redirectUrl: `${base}/unifiedcheckout/?publicKey=${encodeURIComponent(env.publicKey)}&clientSecret=${encodeURIComponent(body.client_secret)}`, intentionId: body.id ?? null }
}

// ------------------------------ Webhook ------------------------------

/** Documented order for the TRANSACTION processed callback (POST body `obj`). */
export const HMAC_FIELDS = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id", "is_3d_secure", "is_auth",
  "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id", "owner", "pending", "source_data.pan", "source_data.sub_type",
  "source_data.type", "success",
] as const

function pick(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj)
}

export function hmacString(obj: Record<string, unknown>): string {
  return HMAC_FIELDS.map((f) => {
    const v = pick(obj, f)
    return v === null || v === undefined ? "" : String(v)
  }).join("")
}

export function verifyPaymobHmac(obj: Record<string, unknown>, received: string | null, secret: string): boolean {
  if (!received || !/^[a-f0-9]{128}$/i.test(received)) return false
  const expected = createHmac("sha512", secret).update(hmacString(obj)).digest("hex")
  const a = Buffer.from(expected, "hex")
  const b = Buffer.from(received.toLowerCase(), "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}

export type WebhookOutcome =
  | { result: "PAID"; orderId: string }
  | { result: "DUPLICATE" | "IGNORED" | "NOT_PAID"; reason: string }

/**
 * Process one transaction callback. Signature first; then exactly-once via
 * PaymentEvent.providerEventId (unique); then the amount/currency/flag checks;
 * settlement itself is the shared conditional status move (approveGatewayPayment).
 */
export async function handlePaymobWebhook(
  payload: unknown,
  hmac: string | null,
  settle: (orderId: string, info: { amountMinor: number; transactionId: string; provider: string }) => Promise<unknown>,
): Promise<WebhookOutcome> {
  const env = paymobEnv()
  if (!env || !(await getConfig("payments.paymob")).enabled) throw new AppError("PAYMENT_GATEWAY_DISABLED", "disabled")
  const body = (payload ?? {}) as { type?: string; obj?: Record<string, unknown> }
  const obj = body.obj
  if (!obj || typeof obj !== "object") throw new AppError("VALIDATION_FAILED", "bad payload")
  if (!verifyPaymobHmac(obj, hmac, env.hmacSecret)) throw new AppError("INVALID_SIGNATURE", "invalid signature")
  if (body.type && body.type !== "TRANSACTION") return { result: "IGNORED", reason: `type ${body.type}` }

  const txId = String(obj.id ?? "")
  const merchantRef = String(pick(obj, "order.merchant_order_id") ?? "")
  const order = merchantRef ? await prisma.paymentOrder.findUnique({ where: { reference: merchantRef } }) : null
  const flags = {
    success: obj.success === true, pending: obj.pending === true, refunded: obj.is_refunded === true, voided: obj.is_voided === true, error: obj.error_occured === true,
  }
  const outcome = flags.success && !flags.pending && !flags.refunded && !flags.voided && !flags.error ? "SUCCESS" : flags.pending ? "PENDING" : "FAILED"
  const digest = createHmac("sha256", "paymob-event").update(JSON.stringify(obj)).digest("hex").slice(0, 32)

  const eventId = `paymob:${txId}:${outcome}`
  try {
    await prisma.paymentEvent.create({
      data: { provider: "PAYMOB", providerEventId: eventId, orderId: order?.id ?? null, type: body.type ?? "TRANSACTION", payloadDigest: digest, result: outcome },
    })
  } catch (e) {
    if (isUniqueViolation(e)) return { result: "DUPLICATE", reason: "already processed" }
    throw e
  }

  if (!order || order.provider !== "PAYMOB") return { result: "IGNORED", reason: "unknown order" }
  if (outcome !== "SUCCESS") return { result: "NOT_PAID", reason: outcome }
  if (Number(obj.amount_cents) !== order.amountMinor || String(obj.currency) !== order.currency) {
    logger.error({ orderId: order.id }, "paymob amount/currency mismatch — not fulfilled")
    return { result: "NOT_PAID", reason: "AMOUNT_MISMATCH" }
  }
  try {
    await settle(order.id, { amountMinor: order.amountMinor, transactionId: txId, provider: "PAYMOB" })
  } catch (e) {
    // Let the gateway's retry reach us again instead of being treated as a duplicate.
    await prisma.paymentEvent.delete({ where: { providerEventId: eventId } }).catch(() => {})
    throw e
  }
  return { result: "PAID", orderId: order.id }
}
