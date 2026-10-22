import type { Metadata } from "next"
import { requireOnboardingIncomplete } from "@/lib/auth-utils"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { OnboardingWizard } from "@/components/auth/onboarding-card"
import { safeCallbackPath } from "@/lib/public/callback"
import { prisma } from "@/lib/prisma"
import { cookies } from "next/headers"
import { TERMS_COOKIE } from "@/lib/client/campaign-draft"

export const metadata: Metadata = { title: "ابدأ" }
// Authenticated page: never prerender at build time.
export const dynamic = "force-dynamic"

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireOnboardingIncomplete()
  const sp = await searchParams
  const callbackUrl = safeCallbackPath(sp.callbackUrl, "")
  // Email sign-ups (accounts with a password) already gave consent on the sign-up form;
  // Google sign-ups ticked the same box before continuing with Google (gw_terms cookie).
  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } })
  const consented = (await cookies()).get(TERMS_COOKIE)?.value === "1"
  return (
    <AuthSessionProvider>
      <OnboardingWizard name={user.name ?? null} callbackUrl={callbackUrl && callbackUrl !== "/dashboard" ? callbackUrl : null} termsAccepted={!!dbUser?.passwordHash || consented} />
    </AuthSessionProvider>
  )
}
