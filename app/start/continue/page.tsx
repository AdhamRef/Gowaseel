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

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

export default async function StartContinuePage({ searchParams }: { searchParams: Promise<SP> }) {
  const [session, sp] = await Promise.all([getServerSession(authOptions), searchParams])
  const plan = one(sp.plan)
  const planId = plan && /^[a-f0-9]{24}$/.test(plan) ? plan : null
  const pkg = one(sp.package)
  const packageKey = pkg && /^[a-z0-9-]{2,40}$/.test(pkg) ? pkg : null
  if (!session?.user) {
    const back = planId ? `/start/continue?plan=${planId}${packageKey ? `&package=${packageKey}` : ""}` : "/start/continue"
    redirect(`/auth/signup?callbackUrl=${encodeURIComponent(back)}`)
  }
  return (
    <AuthSessionProvider>
      <ContinueView planId={planId} packageKey={packageKey} />
    </AuthSessionProvider>
  )
}
