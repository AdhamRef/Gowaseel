import type { NextRequest, NextResponse } from "next/server"
import { clientIp, getSessionUser } from "../http"
import { ANON_PLAN_COOKIE, hashAnonToken, newAnonToken, type PlanViewer } from "./service"

/**
 * Resolve who is asking for a plan. Signed-in users own plans by userId;
 * anonymous visitors by an httpOnly random token (only its hash is stored).
 * `issue` creates the token for a first-time visitor (attach it with `withAnonCookie`).
 */
export async function planViewer(req: NextRequest, opts: { issue?: boolean } = {}): Promise<{ viewer: PlanViewer; newToken: string | null }> {
  const user = await getSessionUser()
  const ip = clientIp(req)
  const token = req.cookies.get(ANON_PLAN_COOKIE)?.value ?? null
  if (user) return { viewer: { userId: user.id, anonHash: token ? hashAnonToken(token) : null, ip }, newToken: null }
  if (token && /^[A-Za-z0-9_-]{20,64}$/.test(token)) return { viewer: { userId: null, anonHash: hashAnonToken(token), ip }, newToken: null }
  if (!opts.issue) return { viewer: { userId: null, anonHash: null, ip }, newToken: null }
  const fresh = newAnonToken()
  return { viewer: { userId: null, anonHash: hashAnonToken(fresh), ip }, newToken: fresh }
}

export function withAnonCookie(res: NextResponse, token: string | null) {
  if (token) {
    res.cookies.set(ANON_PLAN_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 })
  }
  return res
}
