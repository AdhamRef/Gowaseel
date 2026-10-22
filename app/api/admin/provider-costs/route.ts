import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { costSummary, recordInvoice } from "@/server/providers/admin"

export const GET = route(async (req) => {
  await requireAdminUser()
  const days = z.coerce.number().int().min(1).max(365).default(30).parse(req.nextUrl.searchParams.get("days") ?? undefined)
  return json(await costSummary(days))
})

/** Record an actual vendor invoice (kept distinct from formula estimates). */
export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  return json({ event: await recordInvoice(admin, await req.json().catch(() => ({}))) }, 201)
})
