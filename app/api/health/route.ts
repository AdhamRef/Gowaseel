import { NextResponse } from "next/server"
import { prisma } from "@/server/db"
import { queueHealth } from "@/server/queue"

export const dynamic = "force-dynamic"

/** Web health check for load balancers. No secrets or PII. */
export async function GET() {
  try {
    await prisma.$runCommandRaw({ ping: 1 })
    const queue = await queueHealth()
    return NextResponse.json({ ok: true, db: "ok", queue: { driver: queue.driver, ok: queue.ok } }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ ok: false, db: "error" }, { status: 503 })
  }
}
