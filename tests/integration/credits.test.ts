import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { adminAdjustCredits, applyCreditChange, captureCredits, grantCredits, reconcileWallet, releaseCredits, reserveCredits } from "@/server/credits/wallet"
import { AppError } from "@/server/errors"
import { createUser, resetDb } from "./helpers"

beforeEach(resetDb)

describe("credit wallet + ledger", () => {
  it("reserve → capture → release reconciles and stays non-negative", async () => {
    const u = await createUser({ credits: 100 })
    const jobId = "a".repeat(24)
    await reserveCredits({ userId: u.id, amount: 40, jobId })
    let w = await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })
    expect([w.availableCredits, w.reservedCredits]).toEqual([60, 40])
    await captureCredits({ userId: u.id, amount: 25, jobId })
    await releaseCredits({ userId: u.id, amount: 15, jobId })
    w = await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })
    expect([w.availableCredits, w.reservedCredits]).toEqual([75, 0])
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
  })

  it("replays with the same idempotency key are no-ops", async () => {
    const u = await createUser()
    const r1 = await grantCredits({ userId: u.id, amount: 50, type: "PURCHASE", idempotencyKey: "order:1" })
    const r2 = await grantCredits({ userId: u.id, amount: 50, type: "PURCHASE", idempotencyKey: "order:1" })
    expect(r1.applied).toBe(true)
    expect(r2.applied).toBe(false)
    expect((await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })).availableCredits).toBe(50)
    expect(await prisma.creditTransaction.count({ where: { userId: u.id } })).toBe(1)
  })

  it("concurrent replays of one key apply exactly once", async () => {
    const u = await createUser()
    await Promise.allSettled(Array.from({ length: 8 }, () => grantCredits({ userId: u.id, amount: 10, type: "PURCHASE", idempotencyKey: "race:1" })))
    expect((await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })).availableCredits).toBe(10)
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
  })

  it("concurrent reservations can never overdraw", async () => {
    const u = await createUser({ credits: 10 })
    const res = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => reserveCredits({ userId: u.id, amount: 4, jobId: String(i).padStart(24, "b") })))
    const ok = res.filter((r) => r.status === "fulfilled").length
    expect(ok).toBe(2)
    const w = await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })
    expect(w.availableCredits).toBe(2)
    expect(w.reservedCredits).toBe(8)
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
  })

  it("rejects insufficient balance and admin adjustments without reason", async () => {
    const u = await createUser({ credits: 5 })
    await expect(applyCreditChange({ userId: u.id, type: "UNLOCK", availableDelta: -6, idempotencyKey: "x1" })).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
    await expect(adminAdjustCredits({ userId: u.id, amount: 5, reason: " ", adminId: u.id, idempotencyKey: "adj1" })).rejects.toBeInstanceOf(AppError)
    await expect(adminAdjustCredits({ userId: u.id, amount: -10, reason: "reversal", adminId: u.id, idempotencyKey: "adj2" })).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
    await adminAdjustCredits({ userId: u.id, amount: -5, reason: "reversal of duplicate order", adminId: u.id, idempotencyKey: "adj3" })
    expect((await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })).availableCredits).toBe(0)
  })
})
