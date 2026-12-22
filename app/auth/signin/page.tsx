import type { Metadata } from "next"
import { AuthLayout } from "@/components/auth/auth-layout"
import { SignInCard } from "@/components/auth/sign-in-card"
import { safeCallbackPath } from "@/lib/public/callback"

export const metadata: Metadata = { title: "تسجيل الدخول" }

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "الإيميل ده متسجل بطريقة دخول تانية. ادخل بالإيميل وكلمة السر.",
  AccessDenied: "الدخول اترفض. لو محتاج مساعدة، كلّمنا من صفحة التواصل.",
  CredentialsSignin: "الإيميل أو كلمة السر مش مظبوطين.",
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const error = typeof sp.error === "string" ? ERRORS[sp.error] ?? "حصلت مشكلة في الدخول. جرّب تاني." : null
  const registered = sp.registered === "1" ? "اتعمل حسابك. ادخل بالإيميل وكلمة السر." : null
  const callbackUrl = safeCallbackPath(sp.callbackUrl)
  return (
    <AuthLayout trust={false} callbackUrl={callbackUrl}>
      <SignInCard googleEnabled={!!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)} callbackUrl={callbackUrl} notice={error ?? registered} />
    </AuthLayout>
  )
}
