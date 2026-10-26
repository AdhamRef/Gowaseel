import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"

export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const status = z.enum(["OPEN", "RESOLVED"]).default("OPEN").parse(req.nextUrl.searchParams.get("status") ?? undefined)
  return json({ items: await prisma.contactMessage.findMany({ where: { status }, orderBy: [{ priority: "desc" }, { createdAt: "desc" }], take: 100 }) })
})

export const PATCH = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const b = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), status: z.enum(["OPEN", "RESOLVED"]) }).parse(await req.json().catch(() => ({})))
  return json({ item: await prisma.contactMessage.update({ where: { id: b.id }, data: { status: b.status } }) })
})
