import { withAuth, type NextRequestWithAuth } from "next-auth/middleware"
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"
import { EXP_MAX_AGE_DAYS, assignVariants, parseVariants, serializeVariants } from "@/lib/experiments"

const EXP_COOKIE = "gw_exp"

/**
 * Edge gate for signed-in areas. Unauthenticated visitors are sent to
 * /auth/signin. New users who haven't finished onboarding go to the campaign
 * funnel: /start/continue when they hold a draft (gw_draft cookie), else
 * /start. The /onboarding journey picker is kept for individuals only.
 * Roles are NOT trusted here — every page/API re-checks them server-side.
 */
const authGate = withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const path = req.nextUrl.pathname
    if (!token?.email) return NextResponse.next()

    if (!token.hasCompletedOnboarding && path.startsWith("/dashboard")) {
      const dest = req.cookies.get("gw_draft")?.value === "1" ? "/start/continue" : "/start"
      return NextResponse.redirect(new URL(dest, req.url))
    }
    if (token.hasCompletedOnboarding && path.startsWith("/onboarding")) {
      return NextResponse.redirect(new URL("/dashboard", req.url))
    }
    return NextResponse.next()
  },
  {
    callbacks: { authorized: ({ token }) => !!token },
  },
)

/**
 * A/B assignment (decision D8) on marketing pages: a first-party cookie with
 * one arm per experiment, set on the request too so the very first render
 * already shows the assigned variant.
 */
function assignExperiments(req: NextRequest) {
  const { variants, changed } = assignVariants(parseVariants(req.cookies.get(EXP_COOKIE)?.value))
  if (!changed) return NextResponse.next()
  const value = serializeVariants(variants)
  req.cookies.set(EXP_COOKIE, value)
  const res = NextResponse.next({ request: { headers: req.headers } })
  res.cookies.set(EXP_COOKIE, value, { path: "/", maxAge: EXP_MAX_AGE_DAYS * 86400, sameSite: "lax", secure: req.nextUrl.protocol === "https:" })
  return res
}

const PROTECTED = ["/dashboard", "/admin", "/onboarding"]

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  const path = req.nextUrl.pathname
  if (PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) return authGate(req as NextRequestWithAuth, event)
  return assignExperiments(req)
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*", "/", "/for/:path*", "/start/:path*", "/pricing"],
}
