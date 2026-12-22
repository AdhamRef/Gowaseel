import type { Metadata } from "next"
import { AuthLayout } from "@/components/auth/auth-layout"
import { SignUpCard } from "@/components/auth/sign-up-card"
import { safeCallbackPath } from "@/lib/public/callback"
import { getPublicCapabilities } from "@/server/public/capabilities"

export const metadata: Metadata = { title: "حساب جديد" }

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, caps] = await Promise.all([searchParams, getPublicCapabilities()])
  const callbackUrl = safeCallbackPath(sp.callbackUrl)
  return (
    <AuthLayout trial={caps.trial} callbackUrl={callbackUrl}>
      <SignUpCard googleEnabled={!!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)} callbackUrl={callbackUrl} trialSize={caps.trial ? caps.trialSize : 0} />
    </AuthLayout>
  )
}
