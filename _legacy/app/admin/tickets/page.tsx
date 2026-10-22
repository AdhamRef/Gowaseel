import { AdminStats } from "@/components/admin/admin-stats"
import { AdminTicketsList } from "@/components/admin/admin-tickets-list"

// Legacy manual-service tickets console. Shell, session and role check come
// from app/admin/layout.tsx.
export default function AdminTicketsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">التذاكر (الخدمة اليدوية)</h1>
        <p className="mt-1 text-sm text-slate-600">طلبات الخدمة اليدوية القديمة ومتابعتها.</p>
      </div>
      <AdminStats />
      <AdminTicketsList />
    </div>
  )
}
