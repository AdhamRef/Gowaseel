import type { ReactNode } from "react"
import { requireAdmin } from "@/lib/auth-utils"
import { AuthSessionProvider } from "@/components/providers/session-provider"
import { AppShell } from "@/components/app/app-shell"

// Role is re-checked server-side by every admin API; OPERATORs (support staff)
// get read-only views — ADMIN-only endpoints return 403 for them.
// Authenticated, per-user pages: never prerender at build time.
export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin()
  return (
    <AuthSessionProvider>
      <AppShell variant="admin" user={{ name: user.name, email: user.email, role: user.role }}>
        {children}
      </AppShell>
    </AuthSessionProvider>
  )
}
