import type { ReactNode } from "react"
import { cookies } from "next/headers"
import { requireAdmin } from "@/lib/auth-utils"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { AppShell } from "@/components/app/app-shell"

// Role is re-checked server-side by every admin API; OPERATORs (support staff)
// get read-only views — ADMIN-only endpoints return 403 for them.
// Authenticated, per-user pages: never prerender at build time.
export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [user, jar] = await Promise.all([requireAdmin(), cookies()])
  // shadcn Sidebar persists its state in `sidebar_state`; expanded unless the admin collapsed it.
  const defaultOpen = jar.get("sidebar_state")?.value !== "false"
  // `nav` is left out: ADMIN_NAV holds icon components, which cannot cross from a server
  // layout to the client shell, and the shell already uses ADMIN_NAV for variant="admin".
  return (
    <AuthSessionProvider>
      <AppShell variant="admin" user={{ name: user.name, email: user.email, role: user.role }} defaultOpen={defaultOpen}>
        {children}
      </AppShell>
    </AuthSessionProvider>
  )
}
