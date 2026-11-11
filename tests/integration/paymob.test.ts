import { createHmac } from "crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_PAYMOB_CONFIG } from "@/server/config/defaults"
import { createCheckout } from "@/server/payments/orders"
import { approveGatewayPayment } from "@/server/payments/review"
import { HMAC_FIELDS, createPaymobSession, handlePaymobWebhook, hmacString, verifyPaymobHmac } from "@/server/payments/paymob"
import { catalogPackage } from "@/server/payments/plans"
import { createUser, key, resetDb, seed } from "./helpers"

const SECRET = "test-hmac-secret"
const ENV = { PAYMOB_SECRET_KEY: "sk_test", PAYMOB_PUBLIC_KEY: "pk_test", PAYMOB_HMAC_SECRET: SECRET, PAYMOB_INTEGRATION_IDS: "123,456" }

function txn(order: { reference: string; amountMinor: number }, over: Record<string, unknown> = {}) {
  return {
    id: Math.floor(Math.random() * 1e9), amount_cents: order.amountMinor, created_at: "2026-10-30T10:00:00.000000", currency: "EGP",
    error_occured: false, has_parent_transaction: false, integration_id: 123, is_3d_secure: true, is_auth: false, is_capture: false,
    is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: 987, merchant_order_id: order.reference }, owner: 55,
    pending: false, source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true,
    ...over,
  }
}
const sign = (obj: Record<string, unknown>) => createHmac("sha512", SECRET).update(hmacString(obj)).digest("hex")

describe("Paymob gateway", () => {
  const saved: Record<string, string | undefined> = {}
  let admin: { id: string; role: string }

  beforeEach(async () => {
    await resetDb()
    await seed()
    for (const [k, v] of Object.entries(ENV)) {
      saved[k] = process.env[k]
      process.env[k] = v
    }
    const a = await createUser({ role: "ADMIN" })
    admin = { id: a.id, role: "ADMIN" }
    await setConfig("payments.paymob", { ...DEFAULT_PAYMOB_CONFIG, enabled: true }, admin)
  })
  afterEach(() => {
    for (const k of Object.keys(ENV)) process.env[k] = saved[k]
  })

  it("signature uses the documented 20 fields in order (booleans as true/false)", () => {
    expect(HMAC_FIELDS).toHaveLength(20)
    const obj = txn({ reference: "GW-X", amountMinor: 39900 })
    expect(hmacString(obj).startsWith("399002026-10-30T10:00:00.000000EGPfalsefalse")).toBe(true)
    expect(verifyPaymobHmac(obj, sign(obj), SECRET)).toBe(true)
    expect(verifyPaymobHmac({ ...obj, amount_cents: 1 }, sign(obj), SECRET)).toBe(false)
    expect(verifyPaymobHmac(obj, "deadbeef", SECRET)).toBe(false)
  })

  it("is off without the admin flag or credentials", async () => {
    const u = await createUser()
    await setConfig("payments.paymob", { ...DEFAULT_PAYMOB_CONFIG, enabled: false }, admin)
    await expect(createCheckout(u.id, { kind: "CREDITS", packageKey: "basic", gateway: "PAYMOB" }, key())).rejects.toMatchObject({ code: "PAYMENT_GATEWAY_DISABLED" })
  })

  it("only a signed, matching, successful callback pays — once, no matter how often it arrives", async () => {
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic", gateway: "PAYMOB" }, key())
    expect(order.provider).toBe("PAYMOB")
    const obj = txn(order)

    await expect(handlePaymobWebhook({ type: "TRANSACTION", obj }, "0".repeat(128), approveGatewayPayment)).rejects.toMatchObject({ code: "INVALID_SIGNATURE" })
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("AWAITING_TRANSFER")

    const first = await handlePaymobWebhook({ type: "TRANSACTION", obj }, sign(obj), approveGatewayPayment)
    expect(first).toEqual({ result: "PAID", orderId: order.id })
    const again = await handlePaymobWebhook({ type: "TRANSACTION", obj }, sign(obj), approveGatewayPayment)
    expect(again.result).toBe("DUPLICATE")
    // Even a direct second settle can't credit twice.
    await approveGatewayPayment(order.id, { amountMinor: order.amountMinor, transactionId: String(obj.id), provider: "PAYMOB" })

    const paid = await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })
    expect(paid.status).toBe("APPROVED")
    const wallet = await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })
    expect(wallet.availableCredits).toBe(catalogPackage("basic")!.credits)
    expect(await prisma.paymentEvent.count()).toBe(1)
  })

  it("pending, failed or wrong-amount callbacks never pay", async () => {
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic", gateway: "PAYMOB" }, key())
    for (const over of [{ pending: true, success: false }, { success: false }, { amount_cents: 100 }, { currency: "USD" }]) {
      const obj = txn(order, over)
      const r = await handlePaymobWebhook({ type: "TRANSACTION", obj }, sign(obj), approveGatewayPayment)
      expect(r.result).toBe("NOT_PAID")
    }
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("AWAITING_TRANSFER")
    expect((await prisma.wallet.findUnique({ where: { userId: u.id } }))?.availableCredits ?? 0).toBe(0)
  })

  it("the hosted checkout session is created server-side with the secret key; the browser gets only a redirect URL", async () => {
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth", gateway: "PAYMOB" }, key())
    let sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> } | null = null
    const fetchImpl = (async (url: string, init: { headers: Record<string, string>; body: string }) => {
      sent = { url, headers: init.headers, body: JSON.parse(init.body) }
      return new Response(JSON.stringify({ id: "pi_1", client_secret: "cs_abc" }), { status: 201 })
    }) as unknown as typeof fetch
    const s = await createPaymobSession(order, { email: "a@b.co", name: "Test User", phone: null }, fetchImpl)
    expect(sent!.url).toBe("https://accept.paymob.com/v1/intention/")
    expect(sent!.headers.Authorization).toBe("Token sk_test")
    expect(sent!.body).toMatchObject({ amount: order.amountMinor, currency: "EGP", payment_methods: [123, 456], special_reference: order.reference })
    expect(s.redirectUrl).toBe("https://accept.paymob.com/unifiedcheckout/?publicKey=pk_test&clientSecret=cs_abc")
    expect(s.redirectUrl).not.toContain("sk_test")
  })
})
