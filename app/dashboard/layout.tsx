import type { ReactNode } from "react"
import { cookies } from "next/headers"
import { requireOnboardingCompleted } from "@/lib/auth-utils"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { AppShell } from "@/components/app/app-shell"

// Authenticated, per-user pages: never prerender at build time.
export const dynamic = "force-dynamic"

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [user, jar] = await Promise.all([requireOnboardingCompleted(), cookies()])
  // shadcn Sidebar persists its state in `sidebar_state`; expanded unless the user collapsed it.
  const defaultOpen = jar.get("sidebar_state")?.value !== "false"
  return (
    <AuthSessionProvider>
      <AppShell variant="user" user={{ name: user.name, email: user.email, role: user.role }} defaultOpen={defaultOpen}>
        {children}
      </AppShell>
    </AuthSessionProvider>
  )
}
