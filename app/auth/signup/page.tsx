import type { Metadata } from "next"
import { AuthLayout } from "@/components/auth/auth-layout"
import { SignUpCard } from "@/components/auth/sign-up-card"
import { safeCallbackPath } from "@/lib/public/callback"

export const metadata: Metadata = { title: "حساب جديد" }

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  return (
    <AuthLayout>
      <SignUpCard googleEnabled={!!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)} callbackUrl={safeCallbackPath(sp.callbackUrl)} />
    </AuthLayout>
  )
}
