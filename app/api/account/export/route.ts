import { NextResponse } from "next/server"
import { requireUser, route } from "@/server/http"
import { enforceRateLimit } from "@/server/ratelimit"
import { exportAccountData } from "@/server/account"

export const GET = route(async () => {
  const user = await requireUser()
  await enforceRateLimit(`account-export:${user.id}`, 5, 86400)
  const data = await exportAccountData(user.id)
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gowasel-my-data.json"`,
      "Cache-Control": "no-store",
    },
  })
})
