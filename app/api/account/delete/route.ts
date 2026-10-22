import { z } from "zod"
import { json, parseJson, requireUser, route } from "@/server/http"
import { deleteAccount } from "@/server/account"

const schema = z.object({ confirmEmail: z.string().email() })

export const POST = route(async (req) => {
  const user = await requireUser()
  const { confirmEmail } = await parseJson(req, schema)
  await deleteAccount(user.id, confirmEmail)
  return json({ ok: true })
})
