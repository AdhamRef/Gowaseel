import { z } from "zod"
import { json, parseJson, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { writeAudit } from "@/server/audit"

const schema = z.object({ intent: z.enum(["INDIVIDUAL", "BUSINESS"]), acceptTerms: z.literal(true) })

/** Pick the main journey (individual / business). Completes onboarding. */
export const POST = route(async (req) => {
  const user = await requireUser()
  const { intent } = await parseJson(req, schema)
  await prisma.user.update({ where: { id: user.id }, data: { primaryIntent: intent, hasCompletedOnboarding: true } })
  await writeAudit({ actorId: user.id, entity: "User", entityId: user.id, action: "ONBOARDING_COMPLETED", meta: { intent } })
  return json({ ok: true, intent })
})
