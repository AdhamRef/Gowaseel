import { z } from "zod"
import { json, requireUser, route } from "@/server/http"
import { PROSPECT_STATUSES, editInsightMessages, setProspectStatus } from "@/server/search/results"

/** Update a lead's prospecting status and/or the customer's edit of its messages. */
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const body = z.object({
    prospectStatus: z.enum(PROSPECT_STATUSES).optional(),
    messages: z.unknown().optional(),
  }).parse(await req.json().catch(() => ({})))
  const out: Record<string, unknown> = {}
  if (body.prospectStatus) Object.assign(out, await setProspectStatus(user.id, id, body.prospectStatus))
  if (body.messages !== undefined) out.insight = await editInsightMessages(user.id, id, body.messages)
  return json(out)
})
