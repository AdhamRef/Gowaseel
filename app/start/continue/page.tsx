import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { ONBOARDING } from "@/content/copy"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { ContinueView } from "@/components/funnel/continue-view"

export const metadata: Metadata = {
  title: ONBOARDING.continue.title,
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

export default async function StartContinuePage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect(`/auth/signup?callbackUrl=${encodeURIComponent("/start/continue")}`)
  return (
    <AuthSessionProvider>
      <ContinueView />
    </AuthSessionProvider>
  )
}
