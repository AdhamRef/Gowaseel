import { redirect } from "next/navigation"
import { authRedirectTarget } from "@/lib/public/callback"

export default async function LoginRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  redirect(authRedirectTarget("/auth/signin", sp.callbackUrl))
}
