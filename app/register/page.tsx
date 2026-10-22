import { redirect } from "next/navigation"
import { authRedirectTarget } from "@/lib/public/callback"

export default async function RegisterRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  redirect(authRedirectTarget("/auth/signup", sp.callbackUrl))
}
