import type { ReactNode } from "react"
import { requireOnboardingCompleted } from "@/lib/auth-utils"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { AppShell } from "@/components/app/app-shell"

// Authenticated, per-user pages: never prerender at build time.
export const dynamic = "force-dynamic"

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireOnboardingCompleted()
  return (
    <AuthSessionProvider>
      <AppShell variant="user" user={{ name: user.name, email: user.email, role: user.role }}>
        {children}
      </AppShell>
    </AuthSessionProvider>
  )
}
